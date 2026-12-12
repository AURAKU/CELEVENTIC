import { getPublicUploadUrl } from "@/lib/uploads/file-storage";
import { MemoryBookError } from "./contract";
import type { MemoryBookView } from "./service";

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

function readerBlock(block: { id: string; kind: string; text?: string; mediaId?: string }) {
  return {
    id: block.id,
    type: BLOCK_TYPES.has(block.kind) ? block.kind : "text",
    content: block.text,
    mediaId: block.mediaId,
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
    readingExperience: view.readingExperience,
    designTokensJson: view.designTokens,
    accessPolicyJson: { slideshow: false, linkOnly: true },
    publishedRevisionId: view.publishedRevisionId,
    status: "PUBLISHED" as const,
    chapters: view.document.chapters.map((chapter) => ({
      id: chapter.id,
      title: chapter.title,
      sortOrder: chapter.sortOrder,
    })),
    pages: view.document.pages.map((page) => ({
      id: page.id,
      chapterId: page.chapterId,
      sortOrder: page.sortOrder,
      pageType: page.pageType,
      layoutJson: page.layoutJson,
      blocksJson: page.blocksJson.map(readerBlock),
    })),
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
