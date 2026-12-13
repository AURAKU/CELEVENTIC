import { publishedTributeLines } from "@/server/memorybook/tribute-text";
import { MemoryBookExportError } from "./errors";
import { isTmpPath } from "./images";
import type { MemoryBookSnapshot, PageOrientation, SnapshotBlock, SnapshotPage } from "./types";

/**
 * Map a sibling `MemoryBookPublishedSnapshot` into the PDF snapshot.
 * The returned object is a copy. Video and audio storage keys are not copied
 * into text or into a media URL. Image files are referenced only when the
 * storage key is already a /tmp path.
 */
export function snapshotFromPublishedDocument(
  input: unknown,
  options?: { revisionId?: string; marginMm?: number }
): MemoryBookSnapshot {
  const record = asRecord(input);
  if (record.kind !== "PUBLISHED") {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "Published snapshot kind must be PUBLISHED.", 400);
  }
  const publicId = typeof record.publicId === "string" ? record.publicId : "";
  const document = asRecord(record.document);
  const format = document.format === "LANDSCAPE" ? "LANDSCAPE" : "PORTRAIT";
  const orientation: PageOrientation = format === "LANDSCAPE" ? "landscape" : "portrait";
  const widthMm = numberOr(document.widthMm, orientation === "landscape" ? 297 : 210);
  const heightMm = numberOr(document.heightMm, orientation === "landscape" ? 210 : 297);
  const revisionNumber = numberOr(record.revisionNumber, 0);
  const mediaById = new Map<string, Record<string, unknown>>();
  for (const item of asArray(record.media)) {
    const media = asRecord(item);
    if (typeof media.id === "string") mediaById.set(media.id, media);
  }
  const chapterTitle = new Map<string, string>();
  for (const item of asArray(document.chapters)) {
    const chapter = asRecord(item);
    if (typeof chapter.id === "string" && typeof chapter.title === "string") {
      chapterTitle.set(chapter.id, chapter.title);
    }
  }
  const tokens = asRecord(document.designTokens ?? document.designTokensJson);
  const pages = asArray(document.pages)
    .map((item) => asRecord(item))
    .filter((page) => typeof page.id === "string")
    .sort((a, b) => numberOr(a.sortOrder, 0) - numberOr(b.sortOrder, 0) || String(a.id).localeCompare(String(b.id)));
  if (pages.length < 1) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "A published MemoryBook needs 1 to 200 pages.", 400);
  }
  const seenChapter = new Set<string>();
  const ink = hexOr(tokens.ink);
  const snapshotPages: SnapshotPage[] = pages.map((page) => {
    const chapterId = typeof page.chapterId === "string" ? page.chapterId : "";
    const title = chapterId ? chapterTitle.get(chapterId) : undefined;
    const firstInChapter = Boolean(title && chapterId && !seenChapter.has(chapterId));
    if (chapterId) seenChapter.add(chapterId);
    const layout = asRecord(page.layoutJson);
    const background = asRecord(layout.background);
    const backgroundColor = hexOr(layout.backgroundColor) ?? hexOr(background.color);
    const blocks = asArray(page.blocksJson).flatMap((item) => blocksFrom(asRecord(item), mediaById, ink));
    const marginMm = marginOr(asRecord(layout.marginMm).top);
    return {
      id: String(page.id),
      ...(firstInChapter && title ? { chapterTitle: title } : {}),
      orientation,
      ...(layout.overflow === true ? { overflow: true } : {}),
      ...(layout.showPageNumber === true ? { showPageNumber: true } : {}),
      ...(backgroundColor ? { backgroundColor } : {}),
      ...(marginMm ? { marginMm } : {}),
      blocks,
    };
  });
  const tributes = publishedTributeLines(record.contributions).map((text, index) => ({
    id: `published-tribute-${index + 1}`,
    orientation,
    blocks: [{ id: `published-tribute-${index + 1}-text`, kind: "text" as const, text, ...(ink ? { color: ink } : {}) }],
  }));
  const withTributes = insertBeforeBackCover(snapshotPages, pages, tributes);
  const bodyFont = typeof tokens.bodyFont === "string" ? tokens.bodyFont : "";
  return {
    revisionId: options?.revisionId ?? `rev-${revisionNumber}`,
    publicId,
    title: typeof document.title === "string" && document.title.trim() ? document.title : "MemoryBook",
    format,
    widthMm,
    heightMm,
    orientation,
    marginMm: options?.marginMm ?? 16,
    typeface: bodyFont === "jost" ? "sans" : "serif",
    bodySizePt: pointSize(tokens.bodySizePt, 12),
    headingSizePt: pointSize(tokens.headingSizePt, 22),
    pages: withTributes,
  };
}

function insertBeforeBackCover(
  snapshotPages: SnapshotPage[],
  sourcePages: Array<Record<string, unknown>>,
  tributes: SnapshotPage[]
): SnapshotPage[] {
  if (tributes.length === 0) return snapshotPages;
  const back = sourcePages.findIndex((page) => page.pageType === "BACK_COVER");
  if (back < 0) return [...snapshotPages, ...tributes];
  return [...snapshotPages.slice(0, back), ...tributes, ...snapshotPages.slice(back)];
}

function blocksFrom(
  block: Record<string, unknown>,
  mediaById: Map<string, Record<string, unknown>>,
  ink?: string
): SnapshotBlock[] {
  const id = typeof block.id === "string" && block.id ? block.id : "block";
  const produced: SnapshotBlock[] = [];
  const kind = blockKind(block);
  const text = blockText(block);
  if (text && kind !== "video" && kind !== "music" && kind !== "audio" && kind !== "animation") {
    const textKind = kind === "heading" || kind === "caption" || kind === "pagenumber" || kind === "pageNumber"
      ? kind === "pagenumber" || kind === "pageNumber"
        ? "pageNumber"
        : kind
      : "text";
    produced.push({ id: `${id}-text`, kind: textKind, text, ...(ink ? { color: ink } : {}) });
  }
  if (typeof block.mediaId !== "string") return produced;
  const media = mediaById.get(block.mediaId);
  if (!media) {
    produced.push({ id, kind: "image" });
    return produced;
  }
  const mediaKind = media.kind;
  if (mediaKind === "AUDIO") {
    produced.push({ id, kind: "music" });
    return produced;
  }
  if (mediaKind === "VIDEO") {
    const poster = tmpKey(media.posterKey);
    produced.push({
      id,
      kind: "video",
      ...(typeof media.caption === "string" && media.caption.trim() ? { caption: media.caption } : {}),
      ...(typeof media.transcript === "string" && media.transcript.trim() ? { transcript: media.transcript } : {}),
      ...(poster ? { posterPath: poster } : {}),
    });
    return produced;
  }
  const imagePath = tmpKey(media.storageKey);
  produced.push({
    id,
    kind: "image",
    ...(imagePath ? { imagePath } : {}),
    ...(typeof media.caption === "string" && media.caption.trim() ? { text: media.caption } : {}),
  });
  return produced;
}

function tmpKey(value: unknown): string | undefined {
  if (typeof value !== "string" || !value.trim()) return undefined;
  return isTmpPath(value) ? value : undefined;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function blockKind(block: Record<string, unknown>): string {
  const raw = typeof block.kind === "string" && block.kind.trim() ? block.kind : typeof block.type === "string" ? block.type : "text";
  return raw.toLowerCase();
}

function blockText(block: Record<string, unknown>): string {
  const time = typeof block.time === "string" ? block.time.trim() : "";
  const body = typeof block.text === "string" && block.text.trim()
    ? block.text.trim()
    : typeof block.content === "string"
      ? block.content.trim()
      : "";
  if (time && body) return `${time}  ${body}`;
  return body || time;
}

function hexOr(value: unknown): string | undefined {
  return typeof value === "string" && /^#[0-9a-fA-F]{6}$/.test(value) ? value : undefined;
}

function marginOr(value: unknown): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 8 || value > 40) return undefined;
  return value;
}

function pointSize(value: unknown, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(36, Math.max(9, value));
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}
