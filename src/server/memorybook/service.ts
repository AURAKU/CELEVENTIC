import { createHash, randomBytes } from "node:crypto";
import type { Prisma, UserRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { DEFAULT_LIMIT, MAX_LIMIT, MEMORY_BOOK_MEDIA_LIMIT, MEMORY_BOOK_REVISION_LIMIT, listWindow, paginatedResult, type PaginatedResult } from "@/lib/pagination";
import { resolveEventAccess } from "@/lib/workspace/event-access";
import { EventPermissionKey } from "@/lib/workspace/permission-keys";
import {
  MEMORY_BOOK_SCHEMA_VERSION,
  type MemoryBookAccessDecision,
  type MemoryBookAccessPurpose,
  type MemoryBookContributionStatus,
  type MemoryBookDocument,
  type MemoryBookDraftHistory,
  type MemoryBookExportProfile,
  type MemoryBookFormat,
  type MemoryBookMediaKind,
  type MemoryBookPublishedSnapshot,
  type MemoryBookSnapshotContribution,
  type MemoryBookSnapshotMedia,
  type MemoryBookViewer,
  MemoryBookError,
  isMemoryBookFormat,
} from "./contract";
import { addChapter, addPage, duplicatePage, parseDocument, readHistory, readPublishedSnapshot, reorderDocument, resolveDimensions, starterDocument, starterPageTypes, normalizeReadingExperience } from "./document";
import { MemoryBookExportError } from "@/server/memorybook-export/errors";
import { renderQueuedExport } from "@/server/memorybook/stored-export";
import { snapshotFromPublishedDocument } from "@/server/memorybook-export/published-document";
import { memoryBookExports } from "@/server/memorybook-export/store";
import { assertFuneralEventType } from "./eligibility";
import { createHistory, currentDocument, pushHistory, redoHistory, undoHistory } from "./history";
import {
  assertPageAllowance,
  assertStorageAllowance,
  evaluateMemoryBookAccess,
  initialAccessPolicy,
  mergeEntitlements,
  publicAccessView,
  readAccessPolicy,
  readPackageMemoryEntitlements,
  upgradedPublicationPassword,
  writeAccessPolicy,
} from "./policy";

const ROLES = new Set<UserRole>([
  "SUPER_ADMIN",
  "ADMIN",
  "ORGANIZER",
  "VENDOR",
  "VENUE_OWNER",
  "AGENCY",
  "STAFF",
  "GUEST",
]);

const ADMITTED = new Set(["ADMITTED", "PARTIALLY_ADMITTED"]);

type BookRow = {
  id: string;
  eventId: string;
  publicId: string;
  title: string;
  format: MemoryBookFormat;
  widthMm: number;
  heightMm: number;
  readingExperience: string;
  designTokensJson: unknown;
  accessPolicyJson: unknown;
  publishedRevisionId: string | null;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  createdById: string;
};

export type MemoryBookView = {
  id: string;
  publicId: string;
  eventId: string;
  status: BookRow["status"];
  view: "draft" | "published";
  publishedRevisionId: string | null;
  revisionNumber: number | null;
  title: string;
  format: MemoryBookFormat;
  widthMm: number;
  heightMm: number;
  readingExperience: string;
  access: ReturnType<typeof publicAccessView>;
  designTokens: Record<string, unknown>;
  document: MemoryBookDocument;
  media: MemoryBookSnapshotMedia[];
  contributions: Array<MemoryBookSnapshotContribution & { status: string }>;
  history: { cursor: number; length: number } | null;
};

export type MemoryBookListItem = {
  publicId: string;
  title: string;
  status: BookRow["status"];
  updatedAt: string;
};

export type MemoryBookRevisionListItem = {
  id: string;
  number: number;
  publishedAt: string | null;
  createdAt: string;
};

export type CreateMemoryBookInput = {
  eventId: string;
  actorId: string;
  actorRole?: string | null;
  title: string;
  format?: MemoryBookFormat;
  widthMm?: number;
  heightMm?: number;
  readingExperience?: string;
  designTokens?: unknown;
  accessPolicy?: unknown;
  entitlements?: unknown;
};

function asRole(value: string | null | undefined): UserRole | null {
  if (!value || !ROLES.has(value as UserRole)) return null;
  return value as UserRole;
}

function exportMirrorMode(policy: ReturnType<typeof readAccessPolicy>): "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION" {
  if (policy.mode === "PUBLIC") return "PUBLIC";
  if (policy.mode === "PASSWORD") return "PASSWORD";
  if (policy.mode === "ADMISSION") return "ADMISSION";
  return "FAMILY";
}

/** Carry the publication password verifier onto the export mirror (same scrypt encoding). */
function exportMirrorAccess(policy: ReturnType<typeof readAccessPolicy>): {
  mode: "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION";
  secretHash?: string;
} {
  const mode = exportMirrorMode(policy);
  const secretHash =
    typeof policy.passwordHash === "string" && policy.passwordHash.startsWith("scrypt$")
      ? policy.passwordHash
      : undefined;
  return secretHash ? { mode, secretHash } : { mode };
}

function registerExportMirror(input: {
  bookId: string;
  eventId: string;
  eventType: string | null;
  organizerId: string;
  revisionId: string;
  snapshot: MemoryBookPublishedSnapshot;
  access: { mode: "PUBLIC" | "FAMILY" | "PASSWORD" | "ADMISSION"; secretHash?: string };
}) {
  const pdf = snapshotFromPublishedDocument(input.snapshot, { revisionId: input.revisionId });
  memoryBookExports.publish(
    {
      id: input.bookId,
      eventId: input.eventId,
      eventType: input.eventType ?? "",
      organizerId: input.organizerId,
      title: input.snapshot.document.title,
      publicId: input.snapshot.publicId,
      publishedRevisionId: input.revisionId,
      accessPolicyJson: input.access,
      format: input.snapshot.document.format,
      widthMm: input.snapshot.document.widthMm,
      heightMm: input.snapshot.document.heightMm,
    },
    pdf
  );
}

function jsonValue(value: unknown): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue;
}

function newPublicId(): string {
  return `mb_${randomBytes(12).toString("hex")}`;
}

function isUniqueConflict(error: unknown): boolean {
  return Boolean(error && typeof error === "object" && "code" in error && (error as { code?: string }).code === "P2002");
}

function forbidden(): MemoryBookError {
  return new MemoryBookError("You do not have permission to edit this memory book", { status: 403, code: "FORBIDDEN" });
}

async function viewerFacts(eventId: string, viewer: MemoryBookViewer) {
  const facts = {
    isEditor: false,
    isFamily: false,
    isAdmitted: false,
    isAuthenticated: Boolean(viewer.userId),
  };
  if (!viewer.userId) return facts;
  const event = await prisma.event.findUnique({ where: { id: eventId }, select: { organizerId: true } });
  if (event?.organizerId === viewer.userId) facts.isEditor = true;
  const role = asRole(viewer.role);
  if (!facts.isEditor && role) {
    const access = await resolveEventAccess(eventId, viewer.userId, role);
    if (
      access?.isOwner ||
      access?.permissions.has(EventPermissionKey.EDIT_EVENT) ||
      access?.permissions.has(EventPermissionKey.MANAGE_MEMORY_VAULT)
    ) {
      facts.isEditor = true;
    }
    if (access?.collaboratorRole === "FAMILY_MEMBER") facts.isFamily = true;
  }
  const family = await prisma.funeralFamilyMember.findFirst({
    where: { eventId, userId: viewer.userId },
    select: { id: true },
  });
  if (family) facts.isFamily = true;
  facts.isAdmitted = await hasAdmission(eventId, viewer.userId);
  return facts;
}

async function hasAdmission(eventId: string, userId: string): Promise<boolean> {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
  const email = user?.email?.trim().toLowerCase() || null;
  const guests = await prisma.guest.findMany({
    where: {
      eventId,
      OR: email ? [{ userId }, { email }] : [{ userId }],
    },
    select: {
      invitation: {
        select: {
          admissionState: true,
          guestPasses: { select: { status: true } },
        },
      },
    },
  });
  return guests.some((guest) => {
    const state = guest.invitation?.admissionState;
    if (state && ADMITTED.has(state)) return true;
    return guest.invitation?.guestPasses.some((pass) => ADMITTED.has(pass.status)) ?? false;
  });
}

async function assertCanEdit(event: { id: string; organizerId: string }, viewer: MemoryBookViewer) {
  if (!viewer.userId) throw forbidden();
  if (event.organizerId === viewer.userId) return;
  const facts = await viewerFacts(event.id, viewer);
  if (!facts.isEditor) throw forbidden();
}

function documentFromRows(
  book: BookRow,
  chapters: Array<{ id: string; title: string; sortOrder: number }>,
  pages: Array<{
    id: string;
    chapterId: string | null;
    sortOrder: number;
    pageType: MemoryBookDocument["pages"][number]["pageType"];
    layoutJson: unknown;
    blocksJson: unknown;
  }>
): MemoryBookDocument {
  return parseDocument({
    title: book.title,
    format: book.format,
    widthMm: book.widthMm,
    heightMm: book.heightMm,
    readingExperience: book.readingExperience,
    designTokens: book.designTokensJson,
    chapters,
    pages,
  });
}

async function loadBook(publicId: string): Promise<BookRow> {
  const book = await prisma.memoryBook.findUnique({ where: { publicId } });
  if (!book) throw new MemoryBookError("Memory book not found", { status: 404, code: "NOT_FOUND" });
  return book as BookRow;
}

async function loadDraft(bookId: string) {
  const draft = await prisma.memoryBookRevision.findFirst({
    where: { bookId, immutable: false },
    orderBy: { number: "asc" },
  });
  if (!draft || draft.immutable) {
    throw new MemoryBookError("Draft revision is missing", { status: 500, code: "DRAFT_MISSING" });
  }
  return draft;
}

async function applyDocument(tx: Prisma.TransactionClient, bookId: string, document: MemoryBookDocument) {
  await tx.memoryBook.update({
    where: { id: bookId },
    data: {
      title: document.title,
      format: document.format,
      widthMm: document.widthMm,
      heightMm: document.heightMm,
      readingExperience: document.readingExperience,
      designTokensJson: jsonValue(document.designTokens),
    },
  });
  for (const chapter of document.chapters) {
    const existing = await tx.memoryBookChapter.findUnique({ where: { id: chapter.id }, select: { bookId: true } });
    if (existing && existing.bookId !== bookId) {
      throw new MemoryBookError("Chapter does not belong to this memory book", { status: 403, code: "FORBIDDEN" });
    }
    if (existing) {
      await tx.memoryBookChapter.update({
        where: { id: chapter.id },
        data: { title: chapter.title, sortOrder: chapter.sortOrder },
      });
    } else {
      await tx.memoryBookChapter.create({
        data: { id: chapter.id, bookId, title: chapter.title, sortOrder: chapter.sortOrder },
      });
    }
  }
  for (const page of document.pages) {
    const existing = await tx.memoryBookPage.findUnique({ where: { id: page.id }, select: { bookId: true } });
    if (existing && existing.bookId !== bookId) {
      throw new MemoryBookError("Page does not belong to this memory book", { status: 403, code: "FORBIDDEN" });
    }
    const data = {
      chapterId: page.chapterId,
      sortOrder: page.sortOrder,
      pageType: page.pageType,
      layoutJson: jsonValue(page.layoutJson),
      blocksJson: jsonValue(page.blocksJson),
    };
    if (existing) await tx.memoryBookPage.update({ where: { id: page.id }, data });
    else await tx.memoryBookPage.create({ data: { id: page.id, bookId, ...data } });
  }
  await tx.memoryBookPage.deleteMany({ where: { bookId, id: { notIn: document.pages.map((page) => page.id) } } });
  if (document.chapters.length === 0) {
    await tx.memoryBookChapter.deleteMany({ where: { bookId } });
  } else {
    await tx.memoryBookChapter.deleteMany({
      where: { bookId, id: { notIn: document.chapters.map((chapter) => chapter.id) } },
    });
  }
}

async function saveDraftHistory(tx: Prisma.TransactionClient, draftId: string, history: MemoryBookDraftHistory) {
  const updated = await tx.memoryBookRevision.updateMany({
    where: { id: draftId, immutable: false },
    data: { snapshotJson: jsonValue(history) },
  });
  if (updated.count !== 1) {
    throw new MemoryBookError("Published revision is immutable", { status: 409, code: "IMMUTABLE_REVISION" });
  }
}

function toMedia(row: {
  id: string;
  kind: MemoryBookMediaKind;
  storageKey: string;
  posterKey: string | null;
  caption: string;
  transcript: string | null;
  attribution: string;
}): MemoryBookSnapshotMedia {
  return {
    id: row.id,
    kind: row.kind,
    storageKey: row.storageKey,
    posterKey: row.posterKey,
    caption: row.caption,
    transcript: row.transcript,
    attribution: row.attribution,
  };
}

export const memoryBookService = {
  async create(input: CreateMemoryBookInput): Promise<MemoryBookView> {
    const event = await prisma.event.findUnique({
      where: { id: input.eventId },
      include: { package: { select: { features: true } } },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    assertFuneralEventType(event.eventType);
    const viewer = { userId: input.actorId, role: input.actorRole };
    await assertCanEdit(event, viewer);

    const format = input.format ?? "PORTRAIT";
    if (!isMemoryBookFormat(format)) {
      throw new MemoryBookError("Format must be PORTRAIT or LANDSCAPE", { status: 422, code: "DOCUMENT_INVALID" });
    }
    const title = input.title.trim();
    if (!title) throw new MemoryBookError("Title is required", { status: 422, code: "TITLE_REQUIRED" });
    const readingExperience = normalizeReadingExperience(input.readingExperience);
    const size = resolveDimensions(format, input.widthMm, input.heightMm);
    const policyEntitlements = readPackageMemoryEntitlements({
      memoryBook: (input.accessPolicy && typeof input.accessPolicy === "object" && !Array.isArray(input.accessPolicy)
        ? (input.accessPolicy as Record<string, unknown>).entitlements
        : null),
    });
    const entitlements = mergeEntitlements(
      readPackageMemoryEntitlements(event.package?.features),
      policyEntitlements,
      readPackageMemoryEntitlements({ memoryBook: input.entitlements })
    );
    const policy = initialAccessPolicy(input.accessPolicy, entitlements);
    const pageTypes = starterPageTypes(policy.entitlements.pageAllowance);
    assertPageAllowance(pageTypes.length, policy);
    const document = starterDocument({
      title,
      format,
      widthMm: size.widthMm,
      heightMm: size.heightMm,
      readingExperience,
      designTokens: (input.designTokens && typeof input.designTokens === "object" && !Array.isArray(input.designTokens)
        ? input.designTokens
        : {}) as Record<string, unknown>,
      pageTypes,
    });
    const history = createHistory(document, "create", new Date().toISOString());

    let createdId = "";
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const publicId = newPublicId();
      try {
        const created = await prisma.$transaction(async (tx) => {
          const book = await tx.memoryBook.create({
            data: {
              eventId: event.id,
              publicId,
              title: document.title,
              format: document.format,
              widthMm: document.widthMm,
              heightMm: document.heightMm,
              readingExperience: document.readingExperience,
              designTokensJson: jsonValue(document.designTokens),
              accessPolicyJson: jsonValue(policy),
              status: "DRAFT",
              createdById: input.actorId,
            },
          });
          await applyDocument(tx, book.id, document);
          await tx.memoryBookRevision.create({
            data: {
              bookId: book.id,
              number: 0,
              snapshotJson: jsonValue(history),
              publishedAt: null,
              immutable: false,
            },
          });
          return book;
        });
        createdId = created.publicId;
        break;
      } catch (error) {
        if (!isUniqueConflict(error) || attempt === 2) throw error;
      }
    }
    return memoryBookService.getForViewer(createdId, viewer, { view: "draft" });
  },

  async listForEvent(
    eventId: string,
    viewer: MemoryBookViewer,
    page?: number,
    limit?: number
  ): Promise<PaginatedResult<MemoryBookListItem>> {
    const event = await prisma.event.findUnique({
      where: { id: eventId },
      select: { id: true, organizerId: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    await assertCanEdit(event, viewer);
    const safeLimit = Math.min(MAX_LIMIT, Math.max(1, Math.floor(limit ?? DEFAULT_LIMIT) || DEFAULT_LIMIT));
    const total = await prisma.memoryBook.count({ where: { eventId } });
    const window = listWindow(page ?? 1, safeLimit, total);
    const rows = await prisma.memoryBook.findMany({
      where: { eventId },
      select: { publicId: true, title: true, status: true, updatedAt: true },
      orderBy: [{ updatedAt: "desc" }, { publicId: "desc" }],
      skip: window.skip,
      take: window.limit,
    });
    return paginatedResult(
      rows.map((row) => ({
        publicId: row.publicId,
        title: row.title,
        status: row.status,
        updatedAt: row.updatedAt.toISOString(),
      })),
      total,
      window.page,
      window.limit
    );
  },

  async checkAccess(
    publicId: string,
    viewer: MemoryBookViewer,
    purpose: MemoryBookAccessPurpose = "json"
  ): Promise<MemoryBookAccessDecision> {
    const book = await loadBook(publicId);
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { startDate: true, endDate: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    const [facts, firstPublished] = await Promise.all([
      viewerFacts(book.eventId, viewer),
      prisma.memoryBookRevision.findFirst({
        where: { bookId: book.id, immutable: true, publishedAt: { not: null } },
        orderBy: { number: "asc" },
        select: { publishedAt: true },
      }),
    ]);
    const policy = readAccessPolicy(book.accessPolicyJson);
    const decision = evaluateMemoryBookAccess({
      policy,
      status: book.status,
      publishedAt: firstPublished?.publishedAt ?? null,
      eventStartsAt: event.startDate,
      eventEndsAt: event.endDate,
      viewer: facts,
      password: viewer.password,
      now: viewer.now,
      purpose,
    });
    if (
      decision.allowed &&
      viewer.password &&
      policy.passwordHash &&
      !policy.passwordHash.startsWith("scrypt$")
    ) {
      const upgraded = upgradedPublicationPassword(policy, viewer.password);
      if (upgraded) {
        try {
          await prisma.memoryBook.update({
            where: { id: book.id },
            data: { accessPolicyJson: jsonValue(upgraded) },
          });
        } catch {
          // The guest is already allowed. Leave the legacy hash if the rewrite fails.
        }
      }
    }
    return decision;
  },

  async eventIdForBook(publicId: string): Promise<string> {
    const book = await loadBook(publicId);
    return book.eventId;
  },

  async listMedia(
    publicId: string,
    viewer: MemoryBookViewer,
    page?: number,
    limit?: number
  ): Promise<PaginatedResult<MemoryBookSnapshotMedia>> {
    const book = await loadBook(publicId);
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { id: true, organizerId: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    await assertCanEdit(event, viewer);
    const safeLimit = Math.min(
      MAX_LIMIT,
      Math.max(1, Math.floor(limit ?? MEMORY_BOOK_MEDIA_LIMIT) || MEMORY_BOOK_MEDIA_LIMIT)
    );
    const total = await prisma.memoryBookMedia.count({ where: { bookId: book.id } });
    const window = listWindow(page ?? 1, safeLimit, total);
    const rows = await prisma.memoryBookMedia.findMany({
      where: { bookId: book.id },
      select: {
        id: true,
        kind: true,
        storageKey: true,
        posterKey: true,
        caption: true,
        transcript: true,
        attribution: true,
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: window.skip,
      take: window.limit,
    });
    return paginatedResult(rows.map(toMedia), total, window.page, window.limit);
  },

  async getForViewer(
    publicId: string,
    viewer: MemoryBookViewer,
    options?: { view?: "draft" | "published"; purpose?: MemoryBookAccessPurpose }
  ): Promise<MemoryBookView> {
    const purpose = options?.purpose ?? "json";
    const decision = await memoryBookService.checkAccess(publicId, viewer, purpose);
    if (!decision.allowed) {
      throw new MemoryBookError(decision.reason, {
        status: decision.code === "PASSWORD" ? 401 : 403,
        code: decision.code,
        requiresRegistration: decision.requiresRegistration,
        requiresAdmission: decision.requiresAdmission,
      });
    }
    const book = await loadBook(publicId);
    const facts = await viewerFacts(book.eventId, viewer);
    const wantDraft = facts.isEditor && options?.view !== "published";
    if (!wantDraft) return publishedView(book);
    return draftView(book);
  },

  async saveDocument(publicId: string, viewer: MemoryBookViewer, operation: unknown): Promise<MemoryBookView> {
    const book = await loadBook(publicId);
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { id: true, organizerId: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    await assertCanEdit(event, viewer);
    const action = asRecordOperation(operation);
    if (action.type === "registerMedia") {
      await registerMedia(book, action);
      return draftView(await loadBook(publicId));
    }
    if (action.type === "submitContribution") {
      await submitContribution(book, action);
      return draftView(await loadBook(publicId));
    }
    if (action.type === "reviewContribution") {
      await reviewContribution(book.id, action);
      return draftView(await loadBook(publicId));
    }
    if (action.type === "accessPolicy") {
      const policy = writeAccessPolicy(book.accessPolicyJson, action.accessPolicy);
      await prisma.memoryBook.update({
        where: { id: book.id },
        data: { accessPolicyJson: jsonValue(policy) },
      });
      if (memoryBookExports.getPublished(publicId)) {
        memoryBookExports.updateAccess(publicId, exportMirrorAccess(policy));
      }
      return draftView(await loadBook(publicId));
    }

    const draft = await loadDraft(book.id);
    const history = readHistory(draft.snapshotJson);
    const chapters = await prisma.memoryBookChapter.findMany({
      where: { bookId: book.id },
      orderBy: { sortOrder: "asc" },
    });
    const pages = await prisma.memoryBookPage.findMany({
      where: { bookId: book.id },
      orderBy: { sortOrder: "asc" },
    });
    const live = documentFromRows(book, chapters, pages);
    let nextDocument = live;
    let nextHistory = history;
    const at = new Date().toISOString();
    if (action.type === "autosave") {
      nextDocument = parseDocument(action.document, live);
      nextHistory = pushHistory(history, "autosave", nextDocument, at);
    } else if (action.type === "createChapter") {
      nextDocument = addChapter(live, action.title);
      nextHistory = pushHistory(history, "createChapter", nextDocument, at);
    } else if (action.type === "createPage") {
      nextDocument = addPage(live, action);
      nextHistory = pushHistory(history, "createPage", nextDocument, at);
    } else if (action.type === "reorder") {
      nextDocument = reorderDocument(live, action.chapterIds, action.pageIds);
      nextHistory = pushHistory(history, "reorder", nextDocument, at);
    } else if (action.type === "duplicate") {
      nextDocument = duplicatePage(live, action.pageId);
      nextHistory = pushHistory(history, "duplicate", nextDocument, at);
    } else if (action.type === "undo") {
      nextHistory = undoHistory(history);
      nextDocument = currentDocument(nextHistory);
    } else if (action.type === "redo") {
      nextHistory = redoHistory(history);
      nextDocument = currentDocument(nextHistory);
    }
    assertPageAllowance(nextDocument.pages.length, readAccessPolicy(book.accessPolicyJson));
    await prisma.$transaction(async (tx) => {
      await applyDocument(tx, book.id, nextDocument);
      await saveDraftHistory(tx, draft.id, nextHistory);
    });
    return draftView(await loadBook(publicId));
  },

  async publish(publicId: string, viewer: MemoryBookViewer): Promise<MemoryBookView> {
    const book = await loadBook(publicId);
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { id: true, organizerId: true, eventType: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    await assertCanEdit(event, viewer);
    await prisma.$transaction(async (tx) => {
      const current = await tx.memoryBook.findUniqueOrThrow({ where: { id: book.id } });
      const chapters = await tx.memoryBookChapter.findMany({ where: { bookId: book.id }, orderBy: { sortOrder: "asc" } });
      const pages = await tx.memoryBookPage.findMany({ where: { bookId: book.id }, orderBy: { sortOrder: "asc" } });
      const document = documentFromRows(current as BookRow, chapters, pages);
      const media = await tx.memoryBookMedia.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "asc" } });
      const contributions = await tx.memoryBookContribution.findMany({
        where: { bookId: book.id, status: "APPROVED" },
        orderBy: { createdAt: "asc" },
      });
      const latest = await tx.memoryBookRevision.aggregate({
        where: { bookId: book.id, immutable: true },
        _max: { number: true },
      });
      const revisionNumber = (latest._max.number ?? 0) + 1;
      const publishedAt = new Date();
      const snapshot: MemoryBookPublishedSnapshot = {
        kind: "PUBLISHED",
        schemaVersion: MEMORY_BOOK_SCHEMA_VERSION,
        publicId: current.publicId,
        revisionNumber,
        publishedAt: publishedAt.toISOString(),
        document,
        media: media.map(toMedia),
        contributions: contributions.map((row) => ({
          id: row.id,
          contributorId: row.contributorId,
          kind: row.kind,
          payload: row.payloadJson,
        })),
      };
      const revision = await tx.memoryBookRevision.create({
        data: {
          bookId: book.id,
          number: revisionNumber,
          snapshotJson: jsonValue(snapshot),
          publishedAt,
          immutable: true,
        },
      });
      await tx.memoryBook.update({
        where: { id: book.id },
        data: { publishedRevisionId: revision.id, status: "PUBLISHED" },
      });
      registerExportMirror({
        bookId: book.id,
        eventId: event.id,
        eventType: event.eventType,
        organizerId: event.organizerId,
        revisionId: revision.id,
        snapshot,
        access: exportMirrorAccess(readAccessPolicy(current.accessPolicyJson)),
      });
    });
    return memoryBookService.getForViewer(publicId, viewer, { view: "published" });
  },

  async enqueueExport(
    publicId: string,
    viewer: MemoryBookViewer,
    input: { profile: MemoryBookExportProfile; orientation?: MemoryBookFormat; revisionId?: string }
  ): Promise<{ jobId: string; downloadToken: string; revisionId: string; status: "READY" }> {
    const decision = await memoryBookService.checkAccess(publicId, viewer, "download");
    if (!decision.allowed) {
      throw new MemoryBookError(decision.reason, {
        status: 403,
        code: decision.code,
        requiresRegistration: decision.requiresRegistration,
        requiresAdmission: decision.requiresAdmission,
      });
    }
    const book = await loadBook(publicId);
    const revisionId = input.revisionId ?? book.publishedRevisionId;
    if (!revisionId) throw new MemoryBookError("Export requires a published revision", { status: 422, code: "REVISION_REQUIRED" });
    const revision = await prisma.memoryBookRevision.findFirst({
      where: { id: revisionId, bookId: book.id, immutable: true },
      select: { id: true },
    });
    if (!revision) {
      throw new MemoryBookError("Export requires a published revision", { status: 422, code: "REVISION_REQUIRED" });
    }
    const downloadToken = randomBytes(32).toString("hex");
    const downloadTokenHash = createHash("sha256").update(downloadToken, "utf8").digest("hex");
    const orientation = input.orientation ?? book.format;
    const job = await prisma.memoryBookExportJob.create({
      data: {
        bookId: book.id,
        revisionId: revision.id,
        profile: input.profile,
        orientation,
        status: "QUEUED",
        progress: 0,
        attempt: 0,
        downloadTokenHash,
      },
    });
    await renderQueuedExport(job.id);
    return { jobId: job.id, downloadToken, revisionId: revision.id, status: "READY" };
  },

  /**
   * Rebuild the in-process export mirror from the published revision.
   * A preview restart drops that mirror; the published snapshot stays on the revision row.
   * Returns false when there is no published funeral book to restore.
   */
  async rehydrateExportMirror(publicId: string): Promise<boolean> {
    if (!publicId.trim()) return false;
    if (memoryBookExports.getPublished(publicId)) return true;
    const book = await prisma.memoryBook.findUnique({ where: { publicId } });
    if (!book?.publishedRevisionId) return false;
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { id: true, organizerId: true, eventType: true },
    });
    if (!event) return false;
    const revision = await prisma.memoryBookRevision.findFirst({
      where: { id: book.publishedRevisionId, bookId: book.id, immutable: true },
    });
    if (!revision) return false;
    const snapshot = readPublishedSnapshot(revision.snapshotJson);
    try {
      registerExportMirror({
        bookId: book.id,
        eventId: event.id,
        eventType: event.eventType,
        organizerId: event.organizerId,
        revisionId: revision.id,
        snapshot,
        access: exportMirrorAccess(readAccessPolicy(book.accessPolicyJson)),
      });
    } catch (error) {
      if (error instanceof MemoryBookExportError && error.code === "NOT_FUNERAL") return false;
      throw error;
    }
    return memoryBookExports.getPublished(publicId) != null;
  },

  async listRevisions(
    publicId: string,
    viewer: MemoryBookViewer,
    page?: number,
    limit?: number
  ): Promise<PaginatedResult<MemoryBookRevisionListItem>> {
    const book = await loadBook(publicId);
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { id: true, organizerId: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    await assertCanEdit(event, viewer);
    const safeLimit = Math.min(
      MAX_LIMIT,
      Math.max(1, Math.floor(limit ?? MEMORY_BOOK_REVISION_LIMIT) || MEMORY_BOOK_REVISION_LIMIT)
    );
    const total = await prisma.memoryBookRevision.count({ where: { bookId: book.id, immutable: true } });
    const window = listWindow(page ?? 1, safeLimit, total);
    const rows = await prisma.memoryBookRevision.findMany({
      where: { bookId: book.id, immutable: true },
      select: { id: true, number: true, publishedAt: true, createdAt: true },
      orderBy: [{ number: "desc" }, { id: "desc" }],
      skip: window.skip,
      take: window.limit,
    });
    return paginatedResult(
      rows.map((row) => ({
        id: row.id,
        number: row.number,
        publishedAt: row.publishedAt ? row.publishedAt.toISOString() : null,
        createdAt: row.createdAt.toISOString(),
      })),
      total,
      window.page,
      window.limit
    );
  },

  async restoreRevision(publicId: string, revisionId: string, viewer: MemoryBookViewer): Promise<MemoryBookView> {
    const book = await loadBook(publicId);
    const event = await prisma.event.findUnique({
      where: { id: book.eventId },
      select: { id: true, organizerId: true },
    });
    if (!event) throw new MemoryBookError("Event not found", { status: 404, code: "EVENT_NOT_FOUND" });
    await assertCanEdit(event, viewer);
    const source = await prisma.memoryBookRevision.findFirst({
      where: { id: revisionId, bookId: book.id, immutable: true },
    });
    if (!source) throw new MemoryBookError("Revision not found", { status: 404, code: "REVISION_NOT_FOUND" });
    const snapshot = readPublishedSnapshot(source.snapshotJson);
    const document = snapshot.document;
    assertPageAllowance(document.pages.length, readAccessPolicy(book.accessPolicyJson));
    const draft = await loadDraft(book.id);
    const history = readHistory(draft.snapshotJson);
    const nextHistory = pushHistory(history, "restore", document, new Date().toISOString());
    await prisma.$transaction(async (tx) => {
      await applyDocument(tx, book.id, document);
      await saveDraftHistory(tx, draft.id, nextHistory);
    });
    return draftView(await loadBook(publicId));
  },
};

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

type Operation =
  | { type: "autosave"; document: unknown }
  | { type: "createChapter"; title: string }
  | { type: "createPage"; chapterId?: string | null; pageType: string; layoutJson?: unknown; blocksJson?: unknown }
  | { type: "reorder"; chapterIds?: string[]; pageIds?: string[] }
  | { type: "duplicate"; pageId: string }
  | { type: "undo" }
  | { type: "redo" }
  | {
      type: "registerMedia";
      kind: MemoryBookMediaKind;
      storageKey: string;
      posterKey: string | null;
      caption: string;
      transcript: string | null;
      attribution: string;
      byteSize: number | null;
    }
  | { type: "submitContribution"; email: string; userId: string | null; role: string; kind: string; payload: unknown }
  | { type: "reviewContribution"; contributionId: string; status: MemoryBookContributionStatus }
  | { type: "accessPolicy"; accessPolicy: unknown };

function asRecordOperation(value: unknown): Operation {
  const raw = asRecord(value);
  const type = raw.type ?? raw.operation;
  if (type === "autosave") return { type, document: raw.document };
  if (type === "createChapter") return { type, title: String(raw.title ?? "") };
  if (type === "createPage") {
    return {
      type,
      chapterId: typeof raw.chapterId === "string" ? raw.chapterId : null,
      pageType: String(raw.pageType ?? ""),
      layoutJson: raw.layoutJson,
      blocksJson: raw.blocksJson,
    };
  }
  if (type === "reorder") {
    return {
      type,
      chapterIds: Array.isArray(raw.chapterIds) ? raw.chapterIds.map(String) : undefined,
      pageIds: Array.isArray(raw.pageIds) ? raw.pageIds.map(String) : undefined,
    };
  }
  if (type === "duplicate") return { type, pageId: String(raw.pageId ?? "") };
  if (type === "undo" || type === "redo") return { type };
  if (type === "registerMedia") {
    const kind = raw.kind === "VIDEO" || raw.kind === "AUDIO" || raw.kind === "IMAGE" ? raw.kind : null;
    if (!kind) throw new MemoryBookError("Media kind must be IMAGE, VIDEO, or AUDIO", { status: 422, code: "MEDIA_KIND" });
    const storageKey = typeof raw.storageKey === "string" ? raw.storageKey.trim() : "";
    if (!storageKey) throw new MemoryBookError("Media storage key is required", { status: 422, code: "MEDIA_KEY" });
    return {
      type,
      kind,
      storageKey,
      posterKey: typeof raw.posterKey === "string" ? raw.posterKey : null,
      caption: typeof raw.caption === "string" ? raw.caption : "",
      transcript: typeof raw.transcript === "string" ? raw.transcript : null,
      attribution: typeof raw.attribution === "string" ? raw.attribution : "",
      byteSize: typeof raw.byteSize === "number" ? raw.byteSize : null,
    };
  }
  if (type === "submitContribution") {
    return {
      type,
      email: String(raw.email ?? ""),
      userId: typeof raw.userId === "string" ? raw.userId : null,
      role: typeof raw.role === "string" && raw.role.trim() ? raw.role.trim() : "CONTRIBUTOR",
      kind: String(raw.kind ?? "TEXT"),
      payload: raw.payload,
    };
  }
  if (type === "reviewContribution") {
    const status = raw.status;
    if (status !== "PENDING" && status !== "APPROVED" && status !== "REJECTED" && status !== "REVISION_REQUESTED") {
      throw new MemoryBookError("Unknown contribution status", { status: 422, code: "CONTRIBUTION_STATUS" });
    }
    return { type, contributionId: String(raw.contributionId ?? ""), status };
  }
  if (type === "accessPolicy") return { type, accessPolicy: raw.accessPolicy ?? raw.policy };
  throw new MemoryBookError("Unknown memory book operation", { status: 422, code: "OPERATION" });
}

async function registerMedia(book: BookRow, action: Extract<Operation, { type: "registerMedia" }>) {
  const policy = readAccessPolicy(book.accessPolicyJson);
  if (policy.entitlements.storageBytes != null && action.byteSize == null) {
    throw new MemoryBookError("Storage allowance requires a byte size for each file", {
      status: 422,
      code: "STORAGE_UNSIZED",
    });
  }
  const existing = await prisma.memoryBookMedia.findMany({ where: { bookId: book.id }, select: { byteSize: true } });
  const used = existing.reduce((sum, row) => sum + (row.byteSize ?? 0), 0);
  assertStorageAllowance(used, action.byteSize ?? 0, policy);
  await prisma.memoryBookMedia.create({
    data: {
      bookId: book.id,
      kind: action.kind,
      storageKey: action.storageKey,
      posterKey: action.posterKey,
      caption: action.caption,
      transcript: action.transcript,
      attribution: action.attribution,
      byteSize: action.byteSize,
    },
  });
}

async function submitContribution(book: BookRow, action: Extract<Operation, { type: "submitContribution" }>) {
  const email = action.email.trim().toLowerCase();
  if (!email.includes("@")) throw new MemoryBookError("Contributor email is required", { status: 422, code: "CONTRIBUTOR" });
  if (typeof action.payload !== "string" && (action.payload == null || typeof action.payload !== "object")) {
    throw new MemoryBookError("Contribution payload is required", { status: 422, code: "CONTRIBUTION" });
  }
  const kind = action.kind.trim().slice(0, 40);
  if (!kind) throw new MemoryBookError("Contribution kind is required", { status: 422, code: "CONTRIBUTION" });
  const contributor = await prisma.memoryBookContributor.upsert({
    where: { bookId_email: { bookId: book.id, email } },
    create: { bookId: book.id, email, userId: action.userId, role: action.role, status: "ACTIVE" },
    update: { userId: action.userId ?? undefined, role: action.role, status: "ACTIVE" },
  });
  await prisma.memoryBookContribution.create({
    data: {
      bookId: book.id,
      contributorId: contributor.id,
      kind,
      payloadJson: jsonValue(action.payload),
      status: "PENDING",
    },
  });
}

async function reviewContribution(bookId: string, action: Extract<Operation, { type: "reviewContribution" }>) {
  const row = await prisma.memoryBookContribution.findFirst({
    where: { id: action.contributionId, bookId },
    select: { id: true },
  });
  if (!row) throw new MemoryBookError("Contribution not found", { status: 404, code: "CONTRIBUTION" });
  await prisma.memoryBookContribution.update({
    where: { id: row.id },
    data: { status: action.status },
  });
}

async function draftView(book: BookRow): Promise<MemoryBookView> {
  const [chapters, pages, media, contributions, draft] = await Promise.all([
    prisma.memoryBookChapter.findMany({ where: { bookId: book.id }, orderBy: { sortOrder: "asc" } }),
    prisma.memoryBookPage.findMany({ where: { bookId: book.id }, orderBy: { sortOrder: "asc" } }),
    prisma.memoryBookMedia.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "asc" } }),
    prisma.memoryBookContribution.findMany({ where: { bookId: book.id }, orderBy: { createdAt: "asc" } }),
    prisma.memoryBookRevision.findFirst({ where: { bookId: book.id, immutable: false }, orderBy: { number: "asc" } }),
  ]);
  const history = draft ? readHistory(draft.snapshotJson) : null;
  const document = documentFromRows(book, chapters, pages);
  const policy = readAccessPolicy(book.accessPolicyJson);
  return {
    id: book.id,
    publicId: book.publicId,
    eventId: book.eventId,
    status: book.status,
    view: "draft",
    publishedRevisionId: book.publishedRevisionId,
    revisionNumber: null,
    title: document.title,
    format: document.format,
    widthMm: document.widthMm,
    heightMm: document.heightMm,
    readingExperience: document.readingExperience,
    access: publicAccessView(policy),
    designTokens: document.designTokens,
    document,
    media: media.map(toMedia),
    contributions: contributions.map((row) => ({
      id: row.id,
      contributorId: row.contributorId,
      kind: row.kind,
      payload: row.payloadJson,
      status: row.status,
    })),
    history: history ? { cursor: history.cursor, length: history.entries.length } : null,
  };
}

async function publishedView(book: BookRow): Promise<MemoryBookView> {
  if (!book.publishedRevisionId) {
    throw new MemoryBookError("This memory book is not published", { status: 403, code: "NOT_PUBLISHED" });
  }
  const revision = await prisma.memoryBookRevision.findFirst({
    where: { id: book.publishedRevisionId, bookId: book.id, immutable: true },
  });
  if (!revision) throw new MemoryBookError("Published snapshot is invalid", { status: 500, code: "SNAPSHOT_INVALID" });
  const snapshot = readPublishedSnapshot(revision.snapshotJson);
  const policy = readAccessPolicy(book.accessPolicyJson);
  return {
    id: book.id,
    publicId: book.publicId,
    eventId: book.eventId,
    status: book.status,
    view: "published",
    publishedRevisionId: revision.id,
    revisionNumber: snapshot.revisionNumber,
    title: snapshot.document.title,
    format: snapshot.document.format,
    widthMm: snapshot.document.widthMm,
    heightMm: snapshot.document.heightMm,
    readingExperience: snapshot.document.readingExperience,
    access: publicAccessView(policy),
    designTokens: snapshot.document.designTokens,
    document: snapshot.document,
    media: snapshot.media,
    contributions: snapshot.contributions.map((row) => ({ ...row, status: "APPROVED" })),
    history: null,
  };
}
