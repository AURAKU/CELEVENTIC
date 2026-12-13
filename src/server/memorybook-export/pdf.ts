import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFImage, type PDFPage } from "pdf-lib";
import { loadSnapshotImage } from "./images";
import { exportProfileSettings } from "./profiles";
import { assertSnapshot, resolvePageSizeMm } from "./snapshot";
import { parseHexColor, sanitizePdfText } from "./text";
import type { ExportProfileName, MemoryBookSnapshot, PageOrientation, SnapshotBlock } from "./types";
import { mmToPt } from "./units";

const INK = rgb(0.11, 0.1, 0.09);
const MUTED = rgb(0.35, 0.32, 0.29);

export type RenderedMemoryBookPdf = {
  bytes: Uint8Array;
  pageCount: number;
  pageSizes: Array<{ widthPt: number; heightPt: number }>;
  imagePixels: Array<{ width: number; height: number }>;
  clippedPageIds: string[];
  profile: ExportProfileName;
  imageMaxEdgePx: number;
};

type DrawCursor = { y: number; clipped: boolean };

/**
 * Render the published snapshot to a real PDF.
 * Text uses the built-in Times fonts, so it stays selectable.
 * Video, music, and animation bytes are omitted. A video block contributes
 * only a poster, caption, or transcript that is already on the snapshot.
 */
export async function renderMemoryBookPdf(
  snapshotInput: MemoryBookSnapshot,
  options: { profile: ExportProfileName; orientation?: PageOrientation }
): Promise<RenderedMemoryBookPdf> {
  const snapshot = assertSnapshot(snapshotInput);
  const settings = exportProfileSettings(options.profile);
  const pdf = await PDFDocument.create();
  const sans = snapshot.typeface === "sans";
  const body = await pdf.embedFont(sans ? StandardFonts.Helvetica : StandardFonts.TimesRoman);
  const bold = await pdf.embedFont(sans ? StandardFonts.HelveticaBold : StandardFonts.TimesRomanBold);
  const italic = await pdf.embedFont(sans ? StandardFonts.HelveticaOblique : StandardFonts.TimesRomanItalic);
  const bodySize = pointSize(snapshot.bodySizePt, 12);
  const headingSize = pointSize(snapshot.headingSizePt, 16);
  const imagePixels: Array<{ width: number; height: number }> = [];
  const pageSizes: Array<{ widthPt: number; heightPt: number }> = [];
  const clippedPageIds: string[] = [];

  pdf.setTitle(sanitizePdfText(snapshot.title).slice(0, 180) || "MemoryBook");
  pdf.setAuthor("Celeventic MemoryBook");
  pdf.setProducer("Celeventic MemoryBook pdf-lib");
  pdf.setSubject(`revision ${snapshot.revisionId} profile ${options.profile}`);
  pdf.setKeywords([
    `memorybook-profile-${options.profile}`,
    `image-max-edge-${settings.imageMaxEdgePx}`,
    `revision-${snapshot.revisionId}`,
  ]);

  for (let index = 0; index < snapshot.pages.length; index += 1) {
    const pageSpec = snapshot.pages[index];
    const size = resolvePageSizeMm(snapshot, pageSpec, options.orientation);
    const widthPt = mmToPt(size.widthMm);
    const heightPt = mmToPt(size.heightMm);
    const marginPt = mmToPt(pageSpec.marginMm ?? snapshot.marginMm);
    const page = pdf.addPage([widthPt, heightPt]);
    pageSizes.push({ widthPt, heightPt });
    const background = parseHexColor(pageSpec.backgroundColor);
    if (background) {
      page.drawRectangle({
        x: 0,
        y: 0,
        width: widthPt,
        height: heightPt,
        color: rgb(background.r, background.g, background.b),
      });
    }

    const cursor: DrawCursor = { y: heightPt - marginPt, clipped: false };
    const contentWidth = Math.max(40, widthPt - marginPt * 2);
    const footerTop = marginPt + mmToPt(8);

    if (pageSpec.chapterTitle) {
      drawLines(page, cursor, pageSpec.chapterTitle, {
        x: marginPt,
        maxWidth: contentWidth,
        font: bold,
        size: 18,
        color: INK,
        floor: footerTop,
      });
    }

    for (const block of pageSpec.blocks) {
      if (cursor.clipped) break;
      await drawBlock(pdf, page, cursor, block, {
        profile: options.profile,
        x: marginPt,
        maxWidth: contentWidth,
        floor: footerTop,
        body,
        bold,
        italic,
        bodySize,
        headingSize,
        imagePixels,
      });
    }

    const pageNumber = pageNumberLabel(pageSpec, index, snapshot.pages.length);
    if (pageNumber) {
      const label = sanitizePdfText(pageNumber);
      const labelWidth = body.widthOfTextAtSize(label, 9);
      page.drawText(label, {
        x: Math.max(marginPt, (widthPt - labelWidth) / 2),
        y: Math.max(12, marginPt * 0.4),
        size: 9,
        font: body,
        color: MUTED,
      });
    }

    if (cursor.clipped) clippedPageIds.push(pageSpec.id);
  }

  const bytes = await pdf.save({ addDefaultPage: false, useObjectStreams: true });
  return {
    bytes,
    pageCount: snapshot.pages.length,
    pageSizes,
    imagePixels,
    clippedPageIds,
    profile: options.profile,
    imageMaxEdgePx: settings.imageMaxEdgePx,
  };
}

function pageNumberLabel(page: MemoryBookSnapshot["pages"][number], index: number, total: number): string | null {
  const explicit = page.blocks.find((block) => block.kind === "pageNumber" && block.text?.trim());
  if (explicit?.text) return explicit.text.trim();
  if (page.showPageNumber) return `${index + 1} / ${total}`;
  return null;
}

async function drawBlock(
  pdf: PDFDocument,
  page: PDFPage,
  cursor: DrawCursor,
  block: SnapshotBlock,
  ctx: {
    profile: ExportProfileName;
    x: number;
    maxWidth: number;
    floor: number;
    body: PDFFont;
    bold: PDFFont;
    italic: PDFFont;
    bodySize: number;
    headingSize: number;
    imagePixels: Array<{ width: number; height: number }>;
  }
): Promise<void> {
  if (block.kind === "music" || block.kind === "animation" || block.kind === "pageNumber") return;
  if (block.kind === "video") {
    await drawVideoStatic(pdf, page, cursor, block, ctx);
    return;
  }
  if (block.kind === "image") {
    await drawImageBlock(pdf, page, cursor, block, block.text, ctx);
    return;
  }
  const text = block.kind === "heading" || block.kind === "caption" || block.kind === "text" ? block.text : undefined;
  if (!text?.trim()) return;
  const color = colorOf(block.color, block.kind === "caption" ? MUTED : INK);
  const font = block.kind === "heading" ? ctx.bold : block.kind === "caption" ? ctx.italic : ctx.body;
  const size = block.kind === "heading" ? ctx.headingSize : block.kind === "caption" ? 10 : ctx.bodySize;
  drawLines(page, cursor, text, { x: ctx.x, maxWidth: ctx.maxWidth, font, size, color, floor: ctx.floor });
}

async function drawVideoStatic(
  pdf: PDFDocument,
  page: PDFPage,
  cursor: DrawCursor,
  block: SnapshotBlock,
  ctx: {
    profile: ExportProfileName;
    x: number;
    maxWidth: number;
    floor: number;
    body: PDFFont;
    bold: PDFFont;
    italic: PDFFont;
    imagePixels: Array<{ width: number; height: number }>;
  }
): Promise<void> {
  if (block.posterBytesBase64 || block.posterPath) {
    await drawImageBlock(
      pdf,
      page,
      cursor,
      {
        ...block,
        imageBytesBase64: block.posterBytesBase64,
        imagePath: block.posterPath,
      },
      undefined,
      ctx
    );
  }
  if (block.caption?.trim()) {
    drawLines(page, cursor, block.caption, {
      x: ctx.x,
      maxWidth: ctx.maxWidth,
      font: ctx.italic,
      size: 10,
      color: MUTED,
      floor: ctx.floor,
    });
  }
  if (block.transcript?.trim()) {
    drawLines(page, cursor, block.transcript, {
      x: ctx.x,
      maxWidth: ctx.maxWidth,
      font: ctx.body,
      size: 11,
      color: INK,
      floor: ctx.floor,
    });
  }
}

async function drawImageBlock(
  pdf: PDFDocument,
  page: PDFPage,
  cursor: DrawCursor,
  block: SnapshotBlock,
  alt: string | undefined,
  ctx: {
    profile: ExportProfileName;
    x: number;
    maxWidth: number;
    floor: number;
    body: PDFFont;
    italic: PDFFont;
    imagePixels: Array<{ width: number; height: number }>;
  }
): Promise<void> {
  const loaded = await loadSnapshotImage(
    { imageBytesBase64: block.imageBytesBase64, imagePath: block.imagePath },
    ctx.profile
  );
  if (!loaded.ok) {
    drawLines(page, cursor, alt?.trim() || "Image unavailable", {
      x: ctx.x,
      maxWidth: ctx.maxWidth,
      font: ctx.italic,
      size: 10,
      color: MUTED,
      floor: ctx.floor,
    });
    return;
  }
  let embedded: PDFImage;
  try {
    embedded = isJpeg(loaded.bytes) ? await pdf.embedJpg(loaded.bytes) : await pdf.embedPng(loaded.bytes);
  } catch {
    drawLines(page, cursor, alt?.trim() || "Image unavailable", {
      x: ctx.x,
      maxWidth: ctx.maxWidth,
      font: ctx.italic,
      size: 10,
      color: MUTED,
      floor: ctx.floor,
    });
    return;
  }
  const maxH = mmToPt(70);
  let drawW = ctx.maxWidth;
  let drawH = drawW * (loaded.height / loaded.width);
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * (loaded.width / loaded.height);
  }
  if (cursor.y - drawH < ctx.floor) {
    cursor.clipped = true;
    return;
  }
  ctx.imagePixels.push({ width: embedded.width, height: embedded.height });
  cursor.y -= drawH;
  page.drawImage(embedded, { x: ctx.x, y: cursor.y, width: drawW, height: drawH });
  cursor.y -= 8;
  if (alt?.trim() && block.kind === "image") {
    drawLines(page, cursor, alt, {
      x: ctx.x,
      maxWidth: ctx.maxWidth,
      font: ctx.italic,
      size: 9,
      color: MUTED,
      floor: ctx.floor,
    });
  }
}

function drawLines(
  page: PDFPage,
  cursor: DrawCursor,
  text: string,
  options: {
    x: number;
    maxWidth: number;
    font: PDFFont;
    size: number;
    color: ReturnType<typeof rgb>;
    floor: number;
  }
): void {
  const safe = sanitizePdfText(text);
  const paragraphs = safe.split(/\n/);
  for (const paragraph of paragraphs) {
    const lines = wrapLine(paragraph, options.font, options.size, options.maxWidth);
    for (const line of lines) {
      if (!line.trim()) continue;
      if (cursor.y - options.size < options.floor) {
        cursor.clipped = true;
        return;
      }
      cursor.y -= options.size;
      page.drawText(line, {
        x: options.x,
        y: cursor.y,
        size: options.size,
        font: options.font,
        color: options.color,
      });
      cursor.y -= options.size * 0.35;
    }
  }
  cursor.y -= 6;
}

function wrapLine(text: string, font: PDFFont, size: number, maxWidth: number): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = "";
  const push = (value: string) => {
    if (value) lines.push(value);
  };
  for (const word of words) {
    const pieces = splitWide(word, font, size, maxWidth);
    for (const piece of pieces) {
      const next = current ? `${current} ${piece}` : piece;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) current = next;
      else {
        push(current);
        current = piece;
      }
    }
  }
  push(current);
  return lines;
}

function splitWide(word: string, font: PDFFont, size: number, maxWidth: number): string[] {
  if (font.widthOfTextAtSize(word, size) <= maxWidth) return [word];
  const pieces: string[] = [];
  let current = "";
  for (const char of word) {
    const next = current + char;
    if (font.widthOfTextAtSize(next, size) <= maxWidth) current = next;
    else {
      if (current) pieces.push(current);
      current = char;
    }
  }
  if (current) pieces.push(current);
  return pieces;
}

function colorOf(hex: string | undefined, fallback: ReturnType<typeof rgb>) {
  const parsed = parseHexColor(hex);
  return parsed ? rgb(parsed.r, parsed.g, parsed.b) : fallback;
}

function pointSize(value: number | undefined, fallback: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(28, Math.max(9, value));
}

function isJpeg(bytes: Buffer): boolean {
  return bytes.length > 3 && bytes[0] === 0xff && bytes[1] === 0xd8;
}
