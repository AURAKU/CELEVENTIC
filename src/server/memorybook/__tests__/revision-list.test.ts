import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { MEMORY_BOOK_REVISION_LIMIT } from "@/lib/pagination";
import { MEMORYBOOK_MESSAGES } from "@/lib/i18n/memorybook-messages";

/**
 * Disposable sqlite only. Refuses to run unless DATABASE_URL is
 * file:/tmp/memorybook-revision-list.db. Never use prisma/dev.db,
 * prisma/integration-test.db, or prisma/production.db.
 */

const DB_MARK = "/tmp/memorybook-revision-list.db";
const RUN = randomUUID().slice(0, 8);
const root = path.resolve(".");

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
type Service = (typeof import("../service"))["memoryBookService"];
type RevisionList = (typeof import("../../../app/api/funeral-memorybook/revisions/revision-handlers"))["memoryBookRevisionList"];
type RevisionRestore = (typeof import("../../../app/api/funeral-memorybook/revisions/revision-handlers"))["memoryBookRevisionRestore"];
type ErrorResponse = (typeof import("../../../app/api/funeral-memorybook/respond"))["memoryBookErrorResponse"];
type PublicBook = (typeof import("../public-reader"))["toPublicReaderBook"];
type Document = import("../contract").MemoryBookDocument;

let prisma: Prisma;
let memoryBookService: Service;
let memoryBookRevisionList: RevisionList;
let memoryBookRevisionRestore: RevisionRestore;
let memoryBookErrorResponse: ErrorResponse;
let toPublicReaderBook: PublicBook;
const userIds: string[] = [];

function readProject(relative: string) {
  return fs.readFileSync(path.join(root, relative), "utf8");
}

async function load() {
  assert.ok(process.env.DATABASE_URL?.includes(DB_MARK), "refusing to run without disposable sqlite");
  assert.equal(process.env.DATABASE_URL?.includes("integration-test.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("production.db"), false);
  assert.equal(process.env.DATABASE_URL?.includes("prisma/dev.db"), false);
  if (!prisma) {
    ({ memoryBookRevisionList, memoryBookRevisionRestore } = await import("../../../app/api/funeral-memorybook/revisions/revision-handlers"));
    ({ memoryBookErrorResponse } = await import("../../../app/api/funeral-memorybook/respond"));
    ({ memoryBookService, toPublicReaderBook } = await import("../index"));
    ({ prisma } = await import("../../../lib/prisma"));
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("memorybook-revision-list.db"));
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("dev.db"), false);
  }
}

async function makeUser(name: string, role: "ORGANIZER" | "ADMIN" = "ORGANIZER") {
  const user = await prisma.user.create({
    data: {
      name,
      role,
      email: `${name.replace(/\s+/g, "-").toLowerCase()}-${RUN}-${randomUUID().slice(0, 6)}@example.com`,
    },
  });
  userIds.push(user.id);
  return user;
}

async function makeEvent(organizerId: string) {
  return prisma.event.create({
    data: {
      slug: `memorybook-revision-${randomUUID().slice(0, 8)}`,
      title: "Memory revisions",
      eventType: "FUNERAL",
      hostName: "Family",
      startDate: new Date("2026-12-12T15:00:00.000Z"),
      endDate: new Date("2026-12-12T18:00:00.000Z"),
      organizerId,
      status: "PUBLISHED",
    },
  });
}

function listRequest(publicId: string, query = "") {
  const id = publicId ? `publicId=${encodeURIComponent(publicId)}` : "";
  const extra = query ? `${id ? "&" : ""}${query}` : "";
  const qs = [id, extra].filter(Boolean).join("&");
  return new Request(`http://studio.test/api/funeral-memorybook/revisions${qs ? `?${qs}` : ""}`);
}

function restoreRequest(body: unknown) {
  return new Request("http://studio.test/api/funeral-memorybook/revisions", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("memory book revision route", () => {
  it("pages published versions inside the existing editor and leaves the public reader on the published snapshot", () => {
    assert.equal(MEMORY_BOOK_REVISION_LIMIT, 8);
    // Route stays thin for Next route types; auth order is route session → handler access → list.
    const route = readProject("src/app/api/funeral-memorybook/revisions/route.ts");
    const handlers = readProject("src/app/api/funeral-memorybook/revisions/revision-handlers.ts");
    const list = route.slice(route.indexOf("export async function GET"));
    assert.match(list, /getSession/);
    assert.match(list, /memoryBookRevisionList/);
    assert.ok(list.indexOf("getSession") < list.indexOf("memoryBookRevisionList"));
    assert.match(handlers, /verifyEventAccess/);
    assert.match(handlers, /listRevisions/);
    assert.ok(handlers.indexOf("UNAUTHORIZED") >= 0 || handlers.indexOf("Unauthorized") >= 0);
    assert.ok(handlers.indexOf("verifyEventAccess") < handlers.indexOf("listRevisions"));
    assert.match(handlers, /parsePaginationFromUrl/);
    assert.match(handlers, /MEMORY_BOOK_REVISION_LIMIT/);
    assert.match(handlers, /restoreRevision/);
    assert.equal(route.includes("MemoryBookDashboardSection"), false);
    assert.equal(route.includes("published-signature"), false);
    assert.equal(route.includes("password"), false);
    assert.equal(route.includes("accessPolicy"), false);
    assert.equal(handlers.includes("password"), false);
    assert.equal(handlers.includes("accessPolicy"), false);

    const service = readProject("src/server/memorybook/service.ts");
    const method = service.slice(service.indexOf("async listRevisions"), service.indexOf("async restoreRevision"));
    const countAt = method.indexOf("memoryBookRevision.count");
    const windowAt = method.indexOf("listWindow");
    assert.ok(countAt >= 0 && windowAt > countAt);
    assert.match(method, /bookId: book\.id/);
    assert.match(method, /immutable: true/);
    assert.match(method, /window\.skip/);
    assert.match(method, /take: window\.limit/);
    assert.equal(method.includes("accessPolicyJson"), false);
    assert.equal(method.includes("email"), false);
    assert.equal(method.includes("snapshotJson"), false);

    const restore = service.slice(service.indexOf("async restoreRevision"), service.indexOf("function asRecord"));
    assert.match(restore, /immutable: true/);
    assert.match(restore, /pushHistory/);
    assert.match(restore, /applyDocument/);
    assert.match(restore, /saveDraftHistory/);
    assert.equal(restore.includes("memoryBookRevision.create"), false);
    assert.equal(restore.includes("publishedRevisionId"), false);
    assert.equal(restore.includes(".publish("), false);

    const editor = readProject("src/components/memorybook-studio/use-editor.ts");
    const shell = readProject("src/components/memorybook-studio/studio-shell.tsx");
    const revisionFetch = editor.slice(editor.indexOf("MEMORYBOOK_API.revisions"), editor.indexOf("const stepHistory"));
    assert.match(editor, /MEMORYBOOK_API\.revisions/);
    assert.match(editor, /MEMORY_BOOK_REVISION_LIMIT/);
    assert.match(editor, /setRevisionPage\(returnedPage\)/);
    assert.equal(revisionFetch.includes("password"), false);
    assert.equal(revisionFetch.includes("accessPolicy"), false);
    assert.match(shell, /studio\.noRevisionsYet/);
    assert.match(shell, /studio\.emptyRevisionPage/);
    assert.match(shell, /studio\.revisionListError/);
    assert.match(shell, /studio\.restoreVersion/);
    assert.match(shell, /restoreRevision/);
    assert.match(shell, /text-red-800/);
    assert.match(shell, /revisionPages > 1/);
    assert.match(shell, /studio\.previous/);
    assert.match(shell, /studio\.next/);
    const versions = shell.slice(shell.indexOf("studio.versions"), shell.indexOf('editor.persistence === "device"'));
    assert.equal(versions.includes("password"), false);
    assert.equal(versions.includes("accessPolicy"), false);
    assert.equal(shell.includes("MemoryBookDashboardSection"), false);
    assert.equal(shell.includes("published-signature"), false);
    assert.equal(editor.includes("MemoryBookDashboardSection"), false);
    assert.notEqual(MEMORYBOOK_MESSAGES.en["studio.noRevisionsYet"], MEMORYBOOK_MESSAGES.en["studio.emptyRevisionPage"]);
    assert.equal(typeof MEMORYBOOK_MESSAGES.fr["studio.noRevisionsYet"], "string");
    assert.equal(typeof MEMORYBOOK_MESSAGES.zh["studio.emptyRevisionPage"], "string");
    assert.equal(typeof MEMORYBOOK_MESSAGES.fr["studio.restoreVersion"], "string");
    assert.equal(typeof MEMORYBOOK_MESSAGES.zh["studio.restoreError"], "string");

    const publicRoute = readProject("src/app/api/funeral-memorybook/public/[publicId]/route.ts");
    assert.match(publicRoute, /view: "published"/);
    assert.match(publicRoute, /toPublicReaderBook/);
    assert.equal(publicRoute.includes("listRevisions"), false);
    assert.equal(publicRoute.includes("restoreRevision"), false);
    const gallery = readProject("src/components/memorybook-studio/template-gallery.tsx");
    assert.equal(gallery.includes("published-signature"), false);
  });
});

describe("memory book revision list", () => {
  before(async () => {
    await load();
  });

  after(async () => {
    if (!prisma) return;
    await prisma.memoryBook.deleteMany({ where: { createdById: { in: userIds } } }).catch(() => undefined);
    await prisma.event.deleteMany({ where: { organizerId: { in: userIds } } }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: userIds } } }).catch(() => undefined);
    await prisma.$disconnect();
  });

  it("lets the organizer or an administrator list one book, and restores a revision as a draft", async () => {
    const organizer = await makeUser("Revision Host");
    const stranger = await makeUser("Revision Stranger");
    const admin = await makeUser("Revision Admin", "ADMIN");
    const event = await makeEvent(organizer.id);
    const otherEvent = await makeEvent(stranger.id);
    const kept = `kept-${randomUUID()}`;
    const email = `tribute-keeper-${RUN}@example.com`;
    const versionOne = `Version one ${RUN}`;
    const versionTwo = `Version two ${RUN}`;
    const versionThree = `Version three ${RUN}`;
    const unpublished = `Unpublished line ${RUN}`;
    const keptLine = `Kept remembrance line ${RUN}`;
    const rejected = `Rejected secret line ${RUN}`;
    const viewer = { userId: organizer.id, role: "ORGANIZER" as const };
    const created = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Revision draft ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
    });
    await prisma.memoryBook.update({
      where: { publicId: created.publicId },
      data: { accessPolicyJson: { mode: "PUBLIC", note: kept, password: "quiet-room" } },
    });

    let document: Document = created.document;
    async function retitle(title: string) {
      const saved = await memoryBookService.saveDocument(created.publicId, viewer, {
        type: "autosave",
        document: { ...document, title },
      });
      document = saved.document;
      return saved;
    }

    await retitle(versionOne);
    await memoryBookService.publish(created.publicId, viewer);
    await retitle(versionTwo);
    await memoryBookService.publish(created.publicId, viewer);

    const pendingKept = await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: keptLine },
    });
    const keptId = pendingKept.contributions.find((item) => JSON.stringify(item.payload).includes(keptLine))?.id;
    assert.ok(keptId);
    const pendingRejected = await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "submitContribution",
      email,
      userId: null,
      role: "CONTRIBUTOR",
      kind: "TEXT",
      payload: { text: rejected },
    });
    const rejectedId = pendingRejected.contributions.find((item) => JSON.stringify(item.payload).includes(rejected))?.id;
    assert.ok(rejectedId);
    await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "reviewContribution",
      contributionId: keptId,
      status: "APPROVED",
    });
    await memoryBookService.saveDocument(created.publicId, viewer, {
      type: "reviewContribution",
      contributionId: rejectedId,
      status: "REJECTED",
    });
    await retitle(versionThree);
    const published = await memoryBookService.publish(created.publicId, viewer);
    assert.equal(published.view, "published");
    assert.equal(published.title, versionThree);
    const publishedId = published.publishedRevisionId;
    assert.ok(publishedId);
    await retitle(unpublished);

    const siblingTitle = `Sibling version ${RUN}`;
    const sibling = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: siblingTitle,
      accessPolicy: { mode: "PUBLIC" },
    });
    await memoryBookService.publish(sibling.publicId, viewer);
    const siblingRevision = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: sibling.id, immutable: true },
    });

    const other = await memoryBookService.create({
      eventId: otherEvent.id,
      actorId: stranger.id,
      actorRole: "ORGANIZER",
      title: `Other event version ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
    });
    await memoryBookService.publish(other.publicId, { userId: stranger.id, role: "ORGANIZER" });
    const otherRevision = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: other.id, immutable: true },
    });

    const session = { user: { id: organizer.id, role: "ORGANIZER" as const } };
    const listed = await memoryBookRevisionList(listRequest(created.publicId), session);
    assert.equal(listed.status, 200);
    const body = await listed.json();
    const encoded = JSON.stringify(body);
    assert.equal(encoded.includes(kept), false);
    assert.equal(encoded.includes("quiet-room"), false);
    assert.equal(encoded.includes("passwordHash"), false);
    assert.equal(encoded.includes("retrievalKey"), false);
    assert.equal(encoded.includes("downloadToken"), false);
    assert.equal(encoded.includes("accessPolicyJson"), false);
    assert.equal(encoded.includes(email), false);
    assert.equal(encoded.includes("@"), false);
    assert.equal(encoded.includes(rejected), false);
    assert.equal(encoded.includes(keptLine), false);
    assert.equal(encoded.includes(unpublished), false);
    assert.equal(encoded.includes(versionOne), false);
    assert.equal(encoded.includes(siblingTitle), false);
    assert.equal(encoded.includes(sibling.publicId), false);
    assert.equal(encoded.includes(other.publicId), false);
    assert.equal(encoded.includes(siblingRevision.id), false);
    assert.equal(encoded.includes(otherRevision.id), false);
    assert.equal(body.data.page, 1);
    assert.equal(body.data.pages, 1);
    assert.equal(body.data.total, 3);
    assert.equal(body.data.limit, 8);
    assert.equal(body.data.items.length, 3);
    assert.deepEqual(Object.keys(body.data.items[0]).sort(), ["createdAt", "id", "number", "publishedAt"]);
    assert.deepEqual(
      body.data.items.map((item: { number: number }) => item.number),
      [3, 2, 1]
    );
    const draftRow = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: created.id, immutable: false },
    });
    assert.equal(body.data.items.some((item: { id: string }) => item.id === draftRow.id), false);
    const historyBefore = draftRow.snapshotJson as { entries?: unknown[] };
    const historyLength = Array.isArray(historyBefore.entries) ? historyBefore.entries.length : 0;

    const asAdmin = await memoryBookRevisionList(listRequest(created.publicId), {
      user: { id: admin.id, role: "ADMIN" },
    });
    assert.equal(asAdmin.status, 200);
    const adminBody = await asAdmin.json();
    assert.equal(adminBody.data.total, 3);
    assert.equal(JSON.stringify(adminBody).includes(other.publicId), false);
    assert.equal(JSON.stringify(adminBody).includes(email), false);

    const asStranger = await memoryBookRevisionList(listRequest(created.publicId), {
      user: { id: stranger.id, role: "ORGANIZER" },
    });
    assert.equal(asStranger.status, 403);
    const strangerText = await asStranger.text();
    assert.equal(strangerText.includes(versionThree), false);
    assert.equal(strangerText.includes(kept), false);
    assert.equal(strangerText.includes(email), false);
    assert.equal(strangerText.includes(rejected), false);
    assert.equal(JSON.parse(strangerText).code, "FORBIDDEN");

    const loggedOut = await memoryBookRevisionList(listRequest(created.publicId), null);
    assert.equal(loggedOut.status, 401);
    const loggedOutText = await loggedOut.text();
    assert.equal(loggedOutText.includes(versionThree), false);
    assert.equal(loggedOutText.includes(kept), false);
    assert.equal(JSON.parse(loggedOutText).code, "UNAUTHORIZED");

    const missing = await memoryBookRevisionList(listRequest(""), session);
    assert.equal(missing.status, 400);
    assert.equal((await missing.json()).code, "INVALID");

    const first = await memoryBookRevisionList(listRequest(created.publicId, "page=1&limit=1"), session);
    const second = await memoryBookRevisionList(listRequest(created.publicId, "page=2&limit=1"), session);
    const firstBody = await first.json();
    const secondBody = await second.json();
    assert.equal(firstBody.data.items.length, 1);
    assert.equal(secondBody.data.items.length, 1);
    assert.equal(firstBody.data.items[0].number, 3);
    assert.equal(secondBody.data.items[0].number, 2);
    assert.notEqual(firstBody.data.items[0].id, secondBody.data.items[0].id);

    const clamped = await memoryBookRevisionList(listRequest(created.publicId, "page=40&limit=1"), session);
    assert.equal(clamped.status, 200);
    const clampedBody = await clamped.json();
    assert.equal(clampedBody.data.total, 3);
    assert.equal(clampedBody.data.pages, 3);
    assert.equal(clampedBody.data.page, 3);
    assert.equal(clampedBody.data.limit, 1);
    assert.equal(clampedBody.data.items.length, 1);
    assert.equal(clampedBody.data.items[0].number, 1);

    const capped = await memoryBookRevisionList(listRequest(created.publicId, "limit=500"), session);
    const cappedBody = await capped.json();
    assert.equal(cappedBody.data.limit, 100);
    assert.equal(cappedBody.data.items.length, 3);

    const emptyBook = await memoryBookService.create({
      eventId: event.id,
      actorId: organizer.id,
      actorRole: "ORGANIZER",
      title: `Empty versions ${RUN}`,
      accessPolicy: { mode: "PUBLIC" },
    });
    const none = await memoryBookRevisionList(listRequest(emptyBook.publicId, "page=6"), session);
    assert.equal(none.status, 200);
    const noneBody = await none.json();
    assert.equal(noneBody.data.total, 0);
    assert.equal(noneBody.data.page, 1);
    assert.equal(noneBody.data.pages, 1);
    assert.equal(noneBody.data.limit, 8);
    assert.deepEqual(noneBody.data.items, []);
    assert.equal(JSON.stringify(noneBody).includes(`Empty versions ${RUN}`), false);

    const frozenRows = await prisma.memoryBookRevision.findMany({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "asc" },
    });
    const frozen = frozenRows.map((row) => JSON.stringify(row.snapshotJson));
    assert.equal(frozenRows.length, 3);

    const wrongBook = await memoryBookRevisionRestore(
      restoreRequest({ publicId: created.publicId, revisionId: siblingRevision.id }),
      session
    );
    assert.equal(wrongBook.status, 404);
    assert.equal((await wrongBook.json()).code, "REVISION_NOT_FOUND");
    const stillDraft = await memoryBookService.getForViewer(created.publicId, viewer, { view: "draft" });
    assert.equal(stillDraft.title, unpublished);

    const draftRestore = await memoryBookRevisionRestore(
      restoreRequest({ publicId: created.publicId, revisionId: draftRow.id }),
      session
    );
    assert.equal(draftRestore.status, 404);
    const deniedRestore = await memoryBookRevisionRestore(
      restoreRequest({ publicId: created.publicId, revisionId: frozenRows[0]!.id }),
      { user: { id: stranger.id, role: "ORGANIZER" } }
    );
    assert.equal(deniedRestore.status, 403);
    const deniedText = await deniedRestore.text();
    assert.equal(deniedText.includes(versionOne), false);
    assert.equal(deniedText.includes(email), false);
    assert.equal(deniedText.includes("quiet-room"), false);
    const loggedOutRestore = await memoryBookRevisionRestore(
      restoreRequest({ publicId: created.publicId, revisionId: frozenRows[0]!.id }),
      null
    );
    assert.equal(loggedOutRestore.status, 401);
    const incomplete = await memoryBookRevisionRestore(restoreRequest({ publicId: created.publicId }), session);
    assert.equal(incomplete.status, 400);
    assert.equal((await incomplete.json()).code, "INVALID");

    const versionOneId = frozenRows[0]!.id;
    const restored = await memoryBookRevisionRestore(
      restoreRequest({ publicId: created.publicId, revisionId: versionOneId }),
      session
    );
    assert.equal(restored.status, 200);
    const restoredBody = await restored.json();
    const restoredText = JSON.stringify(restoredBody);
    assert.equal(restoredBody.data.view, "draft");
    assert.equal(restoredBody.data.title, versionOne);
    assert.equal(restoredBody.data.status, "PUBLISHED");
    assert.equal(restoredBody.data.publishedRevisionId, publishedId);
    assert.equal(restoredText.includes(email), false);
    assert.equal(restoredText.includes("quiet-room"), false);
    assert.equal(restoredText.includes(kept), false);
    assert.equal(restoredText.includes("passwordHash"), false);
    assert.equal(restoredText.includes("accessPolicyJson"), false);
    assert.equal(restoredText.includes(unpublished), false);

    const book = await prisma.memoryBook.findUniqueOrThrow({ where: { id: created.id } });
    assert.equal(book.title, versionOne);
    assert.equal(book.status, "PUBLISHED");
    assert.equal(book.publishedRevisionId, publishedId);
    const immutableAfter = await prisma.memoryBookRevision.findMany({
      where: { bookId: created.id, immutable: true },
      orderBy: { number: "asc" },
    });
    assert.equal(immutableAfter.length, 3);
    assert.deepEqual(
      immutableAfter.map((row) => JSON.stringify(row.snapshotJson)),
      frozen
    );
    const draftAfter = await prisma.memoryBookRevision.findFirstOrThrow({
      where: { bookId: created.id, immutable: false },
    });
    assert.equal(draftAfter.id, draftRow.id);
    assert.equal(draftAfter.immutable, false);
    assert.equal(draftAfter.publishedAt, null);
    const history = draftAfter.snapshotJson as {
      kind?: string;
      cursor?: number;
      entries?: Array<{ label?: string; document?: { title?: string } }>;
    };
    assert.equal(history.kind, "DRAFT_HISTORY");
    assert.equal(history.entries?.length, historyLength + 1);
    const cursor = history.cursor ?? -1;
    assert.equal(history.entries?.[cursor]?.label, "restore");
    assert.equal(history.entries?.[cursor]?.document?.title, versionOne);

    const publicView = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
    const publicJson = JSON.stringify(toPublicReaderBook(publicView));
    assert.equal(publicView.title, versionThree);
    assert.equal(publicView.publishedRevisionId, publishedId);
    assert.equal(publicJson.includes(versionThree), true);
    assert.equal(publicJson.includes(keptLine), true);
    assert.equal(publicJson.includes(versionOne), false);
    assert.equal(publicJson.includes(unpublished), false);
    assert.equal(publicJson.includes(rejected), false);
    assert.equal(publicJson.includes(email), false);
    assert.equal(publicJson.includes("quiet-room"), false);
    assert.equal(publicJson.includes(kept), false);

    const latest = immutableAfter[2];
    assert.ok(latest);
    const { snapshotFromPublishedDocument } = await import("../../memorybook-export/published-document");
    const { renderMemoryBookPdf } = await import("../../memorybook-export/pdf");
    const snapshot = snapshotFromPublishedDocument(latest.snapshotJson, { revisionId: latest.id });
    const snapshotText = JSON.stringify(snapshot);
    assert.equal(snapshotText.includes(versionThree), true);
    assert.equal(snapshotText.includes(keptLine), true);
    assert.equal(snapshotText.includes(rejected), false);
    assert.equal(snapshotText.includes(email), false);
    assert.equal(snapshotText.includes(unpublished), false);
    const pdf = await renderMemoryBookPdf(snapshot, { profile: "DIGITAL" });
    assert.ok(pdf.pageCount >= 1);
    const raw = Buffer.from(pdf.bytes).toString("latin1");
    assert.equal(raw.includes(rejected), false);
    assert.equal(raw.includes(email), false);
    assert.equal(raw.includes("quiet-room"), false);

    const adminRestored = await memoryBookRevisionRestore(
      restoreRequest({ publicId: created.publicId, revisionId: frozenRows[1]!.id }),
      { user: { id: admin.id, role: "ADMIN" } }
    );
    assert.equal(adminRestored.status, 200);
    const adminDraft = await adminRestored.json();
    assert.equal(adminDraft.data.view, "draft");
    assert.equal(adminDraft.data.title, versionTwo);
    assert.equal(adminDraft.data.publishedRevisionId, publishedId);
    const publicStill = await memoryBookService.getForViewer(created.publicId, {}, { view: "published", purpose: "json" });
    assert.equal(publicStill.title, versionThree);
    assert.equal(publicStill.publishedRevisionId, publishedId);
    assert.equal(await prisma.memoryBookRevision.count({ where: { bookId: created.id, immutable: true } }), 3);

    let publicStatus = 200;
    let publicText = "";
    try {
      const view = await memoryBookService.getForViewer(emptyBook.publicId, {}, { view: "published", purpose: "json" });
      publicText = JSON.stringify(toPublicReaderBook(view));
    } catch (error) {
      const response = memoryBookErrorResponse(error);
      publicStatus = response.status;
      publicText = await response.text();
    }
    assert.equal(publicStatus, 403);
    assert.match(publicText, /NOT_PUBLISHED/);
    assert.equal(publicText.includes(`Empty versions ${RUN}`), false);
    assert.equal(publicText.includes(unpublished), false);
    assert.equal(publicText.includes(kept), false);
    assert.equal(publicText.includes("quiet-room"), false);
  });
});
