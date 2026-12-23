import { createHash } from "node:crypto";
import { MemoryBookExportError } from "./errors";
import { loadSnapshotImage } from "./images";
import { exportProfileSettings } from "./profiles";
import type {
  ExcludedBlock,
  ExportPreview,
  ExportProfileName,
  MemoryBookSnapshot,
  MissingAsset,
  PageOrientation,
  SnapshotBlock,
  SnapshotPage,
} from "./types";

const BLOCK_KINDS = new Set([
  "heading",
  "text",
  "image",
  "caption",
  "pageNumber",
  "video",
  "music",
  "animation",
]);

export function sealPublishedSnapshot(snapshot: MemoryBookSnapshot): MemoryBookSnapshot {
  return structuredClone(snapshot);
}

export function snapshotDigest(snapshot: MemoryBookSnapshot): string {
  return createHash("sha256").update(JSON.stringify(snapshot)).digest("hex");
}

export function assertSnapshot(input: MemoryBookSnapshot): MemoryBookSnapshot {
  if (!input || typeof input !== "object") {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "Published snapshot is missing.", 400);
  }
  if (!input.revisionId || !input.publicId) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "Published snapshot needs a revision and public id.", 400);
  }
  assertMm(input.widthMm, "Page width");
  assertMm(input.heightMm, "Page height");
  assertMargin(input.marginMm);
  if (input.orientation !== "portrait" && input.orientation !== "landscape") {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "Snapshot orientation is invalid.", 400);
  }
  if (!Array.isArray(input.pages) || input.pages.length < 1 || input.pages.length > 200) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "A published MemoryBook needs 1 to 200 pages.", 400);
  }
  input.pages.forEach((page, index) => assertPage(page, index));
  return input;
}

function assertPage(page: SnapshotPage, index: number): void {
  if (!page?.id) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", `Page ${index + 1} is missing an id.`, 400);
  }
  if (page.widthMm !== undefined) assertMm(page.widthMm, `Page ${index + 1} width`);
  if (page.heightMm !== undefined) assertMm(page.heightMm, `Page ${index + 1} height`);
  if (page.marginMm !== undefined) assertMargin(page.marginMm);
  if (page.orientation && page.orientation !== "portrait" && page.orientation !== "landscape") {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", `Page ${index + 1} orientation is invalid.`, 400);
  }
  if (!Array.isArray(page.blocks) || page.blocks.length > 100) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", `Page ${index + 1} has an invalid block list.`, 400);
  }
  for (const block of page.blocks) {
    if (!block?.id || !BLOCK_KINDS.has(block.kind)) {
      throw new MemoryBookExportError("INVALID_SNAPSHOT", `Page ${index + 1} has an invalid block.`, 400);
    }
    for (const field of [block.text, block.caption, block.transcript]) {
      if (field && field.length > 20_000) {
        throw new MemoryBookExportError("INVALID_SNAPSHOT", "A text block is too long to export.", 400);
      }
    }
  }
}

function assertMm(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 50 || value > 900) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", `${label} must be between 50 and 900 millimetres.`, 400);
  }
}

function assertMargin(value: number): void {
  if (!Number.isFinite(value) || value < 8 || value > 40) {
    throw new MemoryBookExportError("INVALID_SNAPSHOT", "Margins must be between 8 and 40 millimetres.", 400);
  }
}

export function resolvePageOrientation(
  snapshot: MemoryBookSnapshot,
  page: SnapshotPage,
  jobOrientation?: PageOrientation
): PageOrientation {
  return page.orientation ?? jobOrientation ?? snapshot.orientation;
}

export function resolvePageSizeMm(
  snapshot: MemoryBookSnapshot,
  page: SnapshotPage,
  jobOrientation?: PageOrientation
): { widthMm: number; heightMm: number; orientation: PageOrientation } {
  let widthMm = page.widthMm ?? snapshot.widthMm;
  let heightMm = page.heightMm ?? snapshot.heightMm;
  const orientation = resolvePageOrientation(snapshot, page, jobOrientation);
  if (orientation === "landscape" && widthMm < heightMm) {
    [widthMm, heightMm] = [heightMm, widthMm];
  } else if (orientation === "portrait" && widthMm > heightMm) {
    [widthMm, heightMm] = [heightMm, widthMm];
  }
  return { widthMm, heightMm, orientation };
}

function videoHasStaticContent(block: SnapshotBlock): boolean {
  return Boolean(
    block.posterBytesBase64 ||
      block.posterPath ||
      (block.caption && block.caption.trim()) ||
      (block.transcript && block.transcript.trim())
  );
}

export async function previewExport(
  snapshot: MemoryBookSnapshot,
  profile: ExportProfileName
): Promise<ExportPreview> {
  const sealed = assertSnapshot(snapshot);
  const settings = exportProfileSettings(profile);
  const missingAssets: MissingAsset[] = [];
  const excluded: ExcludedBlock[] = [];
  const overflowPageIds = sealed.pages.filter((page) => page.overflow === true).map((page) => page.id);

  for (const page of sealed.pages) {
    for (const block of page.blocks) {
      if (block.kind === "music" || block.kind === "animation") {
        excluded.push({ pageId: page.id, blockId: block.id, kind: block.kind, staticFallback: false });
        continue;
      }
      if (block.kind === "video") {
        excluded.push({
          pageId: page.id,
          blockId: block.id,
          kind: "video",
          staticFallback: videoHasStaticContent(block),
        });
        if (block.posterBytesBase64 || block.posterPath) {
          const poster = await loadSnapshotImage(
            { imageBytesBase64: block.posterBytesBase64, imagePath: block.posterPath },
            profile
          );
          if (!poster.ok) missingAssets.push({ pageId: page.id, blockId: block.id, reason: poster.reason });
        }
        continue;
      }
      if (block.kind === "image") {
        const image = await loadSnapshotImage(block, profile);
        if (!image.ok) missingAssets.push({ pageId: page.id, blockId: block.id, reason: image.reason });
      }
    }
  }

  return {
    pageCount: sealed.pages.length,
    snapshotPageCount: sealed.pages.length,
    pageCountMatches: true,
    overflowPageIds,
    clippedPageIds: [],
    missingAssets,
    excluded,
    profile,
    imageMaxEdgePx: settings.imageMaxEdgePx,
    jpegQuality: settings.jpegQuality,
  };
}
