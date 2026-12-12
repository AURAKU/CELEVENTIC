import { randomUUID } from "node:crypto";
import {
  DEFAULT_LANDSCAPE_MM,
  DEFAULT_MEMORY_BOOK_FORMAT,
  DEFAULT_PORTRAIT_MM,
  DEFAULT_READING_EXPERIENCE,
  MEMORY_BOOK_SCHEMA_VERSION,
  MEMORY_BOOK_STARTER_PAGE_TYPES,
  type MemoryBookBlock,
  type MemoryBookChapterState,
  type MemoryBookDocument,
  type MemoryBookDraftHistory,
  type MemoryBookFormat,
  type MemoryBookPageState,
  type MemoryBookPageType,
  type MemoryBookPublishedSnapshot,
  type MemoryBookSnapshotContribution,
  type MemoryBookSnapshotMedia,
  MemoryBookError,
  isMemoryBookFormat,
  isMemoryBookPageType,
} from "./contract";
import { asRecord } from "./policy";

const REJECTED_EXPERIENCES = new Set([
  "SLIDESHOW",
  "PDF",
  "PDF_VIEWER",
  "INVITATION",
  "LONG_INVITATION",
]);

export function normalizeReadingExperience(value: string | undefined): string {
  const next = (value ?? DEFAULT_READING_EXPERIENCE).trim().toUpperCase().replace(/[\s-]+/g, "_");
  if (!next || REJECTED_EXPERIENCES.has(next)) {
    throw new MemoryBookError(
      "MemoryBook is a multi-page publication. Slideshow, PDF viewer, and invitation layouts are not memory books.",
      { status: 422, code: "UNSUPPORTED_EXPERIENCE" }
    );
  }
  return next;
}

export function resolveDimensions(
  format: MemoryBookFormat,
  widthMm: number | undefined,
  heightMm: number | undefined
): { widthMm: number; heightMm: number } {
  const fallback = format === "LANDSCAPE" ? DEFAULT_LANDSCAPE_MM : DEFAULT_PORTRAIT_MM;
  const width = widthMm ?? fallback.widthMm;
  const height = heightMm ?? fallback.heightMm;
  if (!Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 2000 || height > 2000) {
    throw new MemoryBookError("Page size must be a whole number of millimetres", { status: 422, code: "PAGE_SIZE" });
  }
  return { widthMm: width, heightMm: height };
}

export function starterPageTypes(allowance: number | null): MemoryBookPageType[] {
  if (allowance == null) return [...MEMORY_BOOK_STARTER_PAGE_TYPES];
  if (allowance < 1) {
    throw new MemoryBookError("Page allowance exceeded", { status: 422, code: "PAGE_ALLOWANCE" });
  }
  return MEMORY_BOOK_STARTER_PAGE_TYPES.slice(0, allowance);
}

export function starterDocument(input: {
  title: string;
  format: MemoryBookFormat;
  widthMm: number;
  heightMm: number;
  readingExperience: string;
  designTokens: Record<string, unknown>;
  pageTypes: readonly MemoryBookPageType[];
}): MemoryBookDocument {
  const chapterId = randomUUID();
  return {
    title: input.title,
    format: input.format,
    widthMm: input.widthMm,
    heightMm: input.heightMm,
    readingExperience: input.readingExperience,
    designTokens: input.designTokens,
    chapters: [{ id: chapterId, title: "Memorial", sortOrder: 0 }],
    pages: input.pageTypes.map((pageType, sortOrder) => ({
      id: randomUUID(),
      chapterId,
      sortOrder,
      pageType,
      layoutJson: { presentation: "page" },
      blocksJson: [],
    })),
  };
}

function parseBlocks(value: unknown): MemoryBookBlock[] {
  if (!Array.isArray(value)) {
    throw new MemoryBookError("Page blocks must be a list", { status: 422, code: "DOCUMENT_INVALID" });
  }
  return value.map((item, index) => {
    const raw = asRecord(item);
    const id = typeof raw.id === "string" && raw.id.trim() ? raw.id : `block-${index + 1}`;
    const type = shortString(raw.type);
    const kind = shortString(raw.kind) || type || "text";
    const text = typeof raw.text === "string" ? raw.text : typeof raw.content === "string" ? raw.content : undefined;
    const block: MemoryBookBlock = { id, kind };
    if (text !== undefined) block.text = text;
    if (type) block.type = type;
    if (typeof raw.content === "string") block.content = raw.content;
    else if (text !== undefined && type) block.content = text;
    if (typeof raw.mediaId === "string" && raw.mediaId.trim()) block.mediaId = raw.mediaId;
    const role = shortString(raw.role);
    const time = shortString(raw.time);
    const flowGroupId = shortString(raw.flowGroupId);
    if (role) block.role = role;
    if (time) block.time = time;
    if (flowGroupId) block.flowGroupId = flowGroupId;
    if (typeof raw.column === "number" && Number.isFinite(raw.column)) block.column = raw.column;
    return block;
  });
}

function shortString(value: unknown): string {
  return typeof value === "string" && value.trim() ? value.trim().slice(0, 80) : "";
}

function parseLayout(value: unknown): Record<string, unknown> {
  if (value == null) return { presentation: "page" };
  if (typeof value !== "object" || Array.isArray(value)) {
    throw new MemoryBookError("Page layout must be an object", { status: 422, code: "DOCUMENT_INVALID" });
  }
  return value as Record<string, unknown>;
}

export function parseDocument(value: unknown, fallback?: MemoryBookDocument): MemoryBookDocument {
  const raw = asRecord(value);
  const formatValue = typeof raw.format === "string" ? raw.format : fallback?.format ?? DEFAULT_MEMORY_BOOK_FORMAT;
  if (!isMemoryBookFormat(formatValue)) {
    throw new MemoryBookError("Format must be PORTRAIT or LANDSCAPE", { status: 422, code: "DOCUMENT_INVALID" });
  }
  const title = typeof raw.title === "string" ? raw.title.trim() : fallback?.title ?? "";
  if (!title) throw new MemoryBookError("Title is required", { status: 422, code: "TITLE_REQUIRED" });
  const width = typeof raw.widthMm === "number" ? raw.widthMm : fallback?.widthMm;
  const height = typeof raw.heightMm === "number" ? raw.heightMm : fallback?.heightMm;
  const size = resolveDimensions(formatValue, width, height);
  const readingExperience = normalizeReadingExperience(
    typeof raw.readingExperience === "string" ? raw.readingExperience : fallback?.readingExperience
  );
  const chaptersRaw = Array.isArray(raw.chapters) ? raw.chapters : fallback?.chapters ?? [];
  const chapters: MemoryBookChapterState[] = chaptersRaw.map((item, index) => {
    const chapter = asRecord(item);
    const id = typeof chapter.id === "string" && chapter.id.trim() ? chapter.id : randomUUID();
    const chapterTitle = typeof chapter.title === "string" ? chapter.title.trim() : "";
    if (!chapterTitle) throw new MemoryBookError("Chapter title is required", { status: 422, code: "DOCUMENT_INVALID" });
    return { id, title: chapterTitle, sortOrder: index };
  });
  const chapterIds = new Set(chapters.map((chapter) => chapter.id));
  const pagesRaw = Array.isArray(raw.pages) ? raw.pages : fallback?.pages ?? [];
  const pages: MemoryBookPageState[] = pagesRaw.map((item, index) => {
    const page = asRecord(item);
    const pageType = typeof page.pageType === "string" ? page.pageType : "";
    if (!isMemoryBookPageType(pageType)) {
      throw new MemoryBookError("Unknown memory book page type", { status: 422, code: "PAGE_TYPE" });
    }
    const chapterId = typeof page.chapterId === "string" ? page.chapterId : null;
    if (chapterId && !chapterIds.has(chapterId)) {
      throw new MemoryBookError("Page chapter does not belong to this memory book", {
        status: 422,
        code: "DOCUMENT_INVALID",
      });
    }
    return {
      id: typeof page.id === "string" && page.id.trim() ? page.id : randomUUID(),
      chapterId,
      sortOrder: index,
      pageType,
      layoutJson: parseLayout(page.layoutJson),
      blocksJson: parseBlocks(page.blocksJson ?? []),
    };
  });
  if (pages.length === 0) {
    throw new MemoryBookError("A memory book needs at least one page", { status: 422, code: "DOCUMENT_INVALID" });
  }
  return {
    title,
    format: formatValue,
    widthMm: size.widthMm,
    heightMm: size.heightMm,
    readingExperience,
    designTokens: asRecord(raw.designTokens ?? fallback?.designTokens ?? {}),
    chapters,
    pages,
  };
}

export function readHistory(value: unknown): MemoryBookDraftHistory {
  const raw = asRecord(value);
  if (raw.kind !== "DRAFT_HISTORY" || !Array.isArray(raw.entries)) {
    throw new MemoryBookError("Draft history is invalid", { status: 500, code: "HISTORY_INVALID" });
  }
  const entries = raw.entries.map((entry) => {
    const row = asRecord(entry);
    return {
      at: typeof row.at === "string" ? row.at : new Date(0).toISOString(),
      label: typeof row.label === "string" ? row.label : "edit",
      document: parseDocument(row.document),
    };
  });
  if (entries.length === 0) throw new MemoryBookError("Draft history is empty", { status: 500, code: "HISTORY_EMPTY" });
  const cursor = typeof raw.cursor === "number" ? raw.cursor : entries.length - 1;
  if (cursor < 0 || cursor >= entries.length) {
    throw new MemoryBookError("Draft history is invalid", { status: 500, code: "HISTORY_INVALID" });
  }
  return {
    kind: "DRAFT_HISTORY",
    schemaVersion: typeof raw.schemaVersion === "number" ? raw.schemaVersion : MEMORY_BOOK_SCHEMA_VERSION,
    cursor,
    entries,
  };
}

export function readPublishedSnapshot(value: unknown): MemoryBookPublishedSnapshot {
  const raw = asRecord(value);
  if (raw.kind !== "PUBLISHED") {
    throw new MemoryBookError("Published snapshot is invalid", { status: 500, code: "SNAPSHOT_INVALID" });
  }
  const media = Array.isArray(raw.media) ? raw.media.map(parseSnapshotMedia) : [];
  const contributions = Array.isArray(raw.contributions) ? raw.contributions.map(parseSnapshotContribution) : [];
  return {
    kind: "PUBLISHED",
    schemaVersion: typeof raw.schemaVersion === "number" ? raw.schemaVersion : MEMORY_BOOK_SCHEMA_VERSION,
    publicId: typeof raw.publicId === "string" ? raw.publicId : "",
    revisionNumber: typeof raw.revisionNumber === "number" ? raw.revisionNumber : 0,
    publishedAt: typeof raw.publishedAt === "string" ? raw.publishedAt : "",
    document: parseDocument(raw.document),
    media,
    contributions,
  };
}

function parseSnapshotMedia(value: unknown): MemoryBookSnapshotMedia {
  const raw = asRecord(value);
  const kind = raw.kind === "VIDEO" || raw.kind === "AUDIO" ? raw.kind : "IMAGE";
  return {
    id: String(raw.id ?? ""),
    kind,
    storageKey: typeof raw.storageKey === "string" ? raw.storageKey : "",
    posterKey: typeof raw.posterKey === "string" ? raw.posterKey : null,
    caption: typeof raw.caption === "string" ? raw.caption : "",
    transcript: typeof raw.transcript === "string" ? raw.transcript : null,
    attribution: typeof raw.attribution === "string" ? raw.attribution : "",
  };
}

function parseSnapshotContribution(value: unknown): MemoryBookSnapshotContribution {
  const raw = asRecord(value);
  return {
    id: String(raw.id ?? ""),
    contributorId: String(raw.contributorId ?? ""),
    kind: typeof raw.kind === "string" ? raw.kind : "TEXT",
    payload: raw.payload ?? null,
  };
}

export function duplicatePage(document: MemoryBookDocument, pageId: string): MemoryBookDocument {
  const index = document.pages.findIndex((page) => page.id === pageId);
  if (index < 0) throw new MemoryBookError("Page not found", { status: 404, code: "PAGE_NOT_FOUND" });
  const copy: MemoryBookPageState = {
    ...structuredClone(document.pages[index]),
    id: randomUUID(),
  };
  const pages = [...document.pages.slice(0, index + 1), copy, ...document.pages.slice(index + 1)].map((page, sortOrder) => ({
    ...page,
    sortOrder,
  }));
  return { ...document, pages };
}

export function reorderDocument(
  document: MemoryBookDocument,
  chapterIds: string[] | undefined,
  pageIds: string[] | undefined
): MemoryBookDocument {
  let chapters = document.chapters;
  if (chapterIds) {
    if (chapterIds.length !== chapters.length || new Set(chapterIds).size !== chapterIds.length) {
      throw new MemoryBookError("Reorder must list every chapter once", { status: 422, code: "REORDER" });
    }
    const byId = new Map(chapters.map((chapter) => [chapter.id, chapter]));
    chapters = chapterIds.map((id, sortOrder) => {
      const chapter = byId.get(id);
      if (!chapter) throw new MemoryBookError("Chapter not found", { status: 404, code: "CHAPTER_NOT_FOUND" });
      return { ...chapter, sortOrder };
    });
  }
  let pages = document.pages;
  if (pageIds) {
    if (pageIds.length !== pages.length || new Set(pageIds).size !== pageIds.length) {
      throw new MemoryBookError("Reorder must list every page once", { status: 422, code: "REORDER" });
    }
    const byId = new Map(pages.map((page) => [page.id, page]));
    pages = pageIds.map((id, sortOrder) => {
      const page = byId.get(id);
      if (!page) throw new MemoryBookError("Page not found", { status: 404, code: "PAGE_NOT_FOUND" });
      return { ...page, sortOrder };
    });
  }
  return { ...document, chapters, pages };
}

export function addChapter(document: MemoryBookDocument, title: string): MemoryBookDocument {
  const trimmed = title.trim();
  if (!trimmed) throw new MemoryBookError("Chapter title is required", { status: 422, code: "DOCUMENT_INVALID" });
  return {
    ...document,
    chapters: [...document.chapters, { id: randomUUID(), title: trimmed, sortOrder: document.chapters.length }],
  };
}

export function addPage(
  document: MemoryBookDocument,
  input: { chapterId?: string | null; pageType: string; layoutJson?: unknown; blocksJson?: unknown }
): MemoryBookDocument {
  if (!isMemoryBookPageType(input.pageType)) {
    throw new MemoryBookError("Unknown memory book page type", { status: 422, code: "PAGE_TYPE" });
  }
  const chapterId = input.chapterId ?? document.chapters[0]?.id ?? null;
  if (chapterId && !document.chapters.some((chapter) => chapter.id === chapterId)) {
    throw new MemoryBookError("Page chapter does not belong to this memory book", {
      status: 422,
      code: "DOCUMENT_INVALID",
    });
  }
  const page: MemoryBookPageState = {
    id: randomUUID(),
    chapterId,
    sortOrder: document.pages.length,
    pageType: input.pageType,
    layoutJson: parseLayout(input.layoutJson ?? { presentation: "page" }),
    blocksJson: parseBlocks(input.blocksJson ?? []),
  };
  return { ...document, pages: [...document.pages, page] };
}
