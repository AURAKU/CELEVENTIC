import { clientReadingExperience } from "@/lib/memorybook-templates/persist";
import { getPublicUploadUrl } from "@/lib/uploads/file-storage";
import { MemoryBookError } from "./contract";
import type { MemoryBookView } from "./service";
import { publishedTributeLines } from "./tribute-text";

const BLOCK_TYPES = new Set([
  "heading",
  "text",
  "quote",
  "caption",
  "image",
  "video",
  "audio",
  "row",
  "marker",
  "toc",
  "spacer",
]);

/** Turn a stored upload key into a public path. Absolute paths and traversal stay out of the reader. */
export function publicMemoryMediaUrl(storageKey: string | null | undefined): string | null {
  if (!storageKey || storageKey.includes("..") || storageKey.startsWith("/") || /^[a-z]+:/i.test(storageKey)) {
    return null;
  }
  return getPublicUploadUrl(storageKey);
}

function readerBlock(block: {
  id: string;
  kind: string;
  text?: string;
  mediaId?: string;
  type?: string;
  content?: string;
  role?: string;
  time?: string;
  column?: number;
}) {
  const named = block.type && BLOCK_TYPES.has(block.type) ? block.type : BLOCK_TYPES.has(block.kind) ? block.kind : "text";
  const content = typeof block.content === "string" ? block.content : block.text;
  return {
    id: block.id,
    type: named,
    content,
    mediaId: block.mediaId,
    ...(block.role ? { role: block.role } : {}),
    ...(block.time ? { time: block.time } : {}),
    ...(typeof block.column === "number" ? { column: block.column } : {}),
  };
}

/**
 * Published snapshot in the shape the public reader already parses.
 * Draft history, passwords, contributor ids, and entitlements are omitted.
 */
export function toPublicReaderBook(view: MemoryBookView) {
  if (view.view !== "published" || view.status !== "PUBLISHED") {
    throw new MemoryBookError("This memory book is not published", { status: 403, code: "NOT_PUBLISHED" });
  }
  return {
    id: view.id,
    eventId: view.eventId,
    publicId: view.publicId,
    title: view.title,
    format: view.format,
    widthMm: view.widthMm,
    heightMm: view.heightMm,
    readingExperience: clientReadingExperience(view.readingExperience),
    designTokensJson: view.designTokens,
    accessPolicyJson: {
      slideshow: Boolean(asFlag(view.designTokens).slideshow),
      linkOnly: true,
    },
    publishedRevisionId: view.publishedRevisionId,
    status: "PUBLISHED" as const,
    chapters: view.document.chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      sortOrder: chapter.sortOrder,
    })),
    pages: publicPages(view),
    media: view.media.map((item) => ({
      id: item.id,
      kind: item.kind,
      storageKey: publicMemoryMediaUrl(item.storageKey),
      posterKey: publicMemoryMediaUrl(item.posterKey),
      caption: item.caption,
      transcript: item.transcript,
    })),
  };
}

function publicPages(view: MemoryBookView) {
  const ordered = [...view.document.pages].sort(
    (a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)
  );
  const pages = ordered.map((page) => ({
    id: page.id,
    chapterId: page.chapterId,
    sortOrder: page.sortOrder,
    pageType: page.pageType,
    layoutJson: page.layoutJson,
    blocksJson: page.blocksJson.map(readerBlock),
  }));
  const tributes = publishedTributeLines(view.contributions).map((text, index) => ({
    id: `published-tribute-${index + 1}`,
    chapterId: null,
    sortOrder: 0,
    pageType: "FAMILY_TRIBUTE" as const,
    layoutJson: {},
    blocksJson: [{ id: `published-tribute-${index + 1}-text`, type: "text", content: text }],
  }));
  const back = pages.findIndex((page) => page.pageType === "BACK_COVER");
  const combined = tributes.length === 0 ? pages : back < 0 ? [...pages, ...tributes] : [...pages.slice(0, back), ...tributes, ...pages.slice(back)];
  return combined.map((page, index) => ({ ...page, sortOrder: index }));
}

function asFlag(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}
