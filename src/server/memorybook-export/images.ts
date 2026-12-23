import { readFile, realpath } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import sharp from "sharp";
import { exportProfileSettings } from "./profiles";
import type { ExportProfileName } from "./types";

const MAX_IMAGE_BYTES = 20_000_000;
const TMP_ROOTS = [path.resolve("/tmp"), path.resolve(os.tmpdir())];

export type ImageFailure = "missing" | "path-not-allowed" | "unreadable";

export function isTmpPath(filePath: string): boolean {
  const resolved = path.resolve(filePath);
  return TMP_ROOTS.some((root) => resolved === root || resolved.startsWith(`${root}${path.sep}`));
}

export function decodeImageBase64(value: string | undefined): Buffer | null {
  if (!value) return null;
  const cleaned = value.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, "").replace(/\s/g, "");
  if (!cleaned || cleaned.length > MAX_IMAGE_BYTES * 2) return null;
  const bytes = Buffer.from(cleaned, "base64");
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return null;
  return bytes;
}

/**
 * Read an image file only when the resolved real path stays under /tmp
 * or os.tmpdir(). Other paths are refused before they are opened.
 */
export async function readTmpImage(
  filePath: string | undefined
): Promise<{ ok: true; bytes: Buffer } | { ok: false; reason: ImageFailure }> {
  if (!filePath || filePath.includes("\0")) return { ok: false, reason: "path-not-allowed" };
  if (!isTmpPath(filePath)) return { ok: false, reason: "path-not-allowed" };
  let real: string;
  try {
    real = await realpath(path.resolve(filePath));
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    if (code === "ENOENT") return { ok: false, reason: "missing" };
    return { ok: false, reason: "unreadable" };
  }
  if (!isTmpPath(real)) return { ok: false, reason: "path-not-allowed" };
  try {
    const bytes = await readFile(real);
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return { ok: false, reason: "unreadable" };
    return { ok: true, bytes };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}

export async function prepareImage(
  bytes: Buffer,
  profile: ExportProfileName
): Promise<{ ok: true; bytes: Buffer; width: number; height: number } | { ok: false; reason: "unreadable" }> {
  try {
    const settings = exportProfileSettings(profile);
    const meta = await sharp(bytes, { failOn: "none" }).metadata();
    const width = meta.width ?? 0;
    const height = meta.height ?? 0;
    if (!width || !height) return { ok: false, reason: "unreadable" };
    const edge = Math.max(width, height);
    if (edge <= settings.imageMaxEdgePx) return { ok: true, bytes, width, height };
    const pipeline = sharp(bytes, { failOn: "none" }).resize({
      width: settings.imageMaxEdgePx,
      height: settings.imageMaxEdgePx,
      fit: "inside",
      withoutEnlargement: true,
    });
    const resized =
      meta.format === "jpeg" || meta.format === "jpg"
        ? await pipeline.jpeg({ quality: settings.jpegQuality }).toBuffer()
        : await pipeline.png().toBuffer();
    const next = await sharp(resized, { failOn: "none" }).metadata();
    if (!next.width || !next.height) return { ok: false, reason: "unreadable" };
    return { ok: true, bytes: resized, width: next.width, height: next.height };
  } catch {
    return { ok: false, reason: "unreadable" };
  }
}

export async function loadSnapshotImage(
  source: { imageBytesBase64?: string; imagePath?: string },
  profile: ExportProfileName
): Promise<{ ok: true; bytes: Buffer; width: number; height: number } | { ok: false; reason: ImageFailure }> {
  if (source.imageBytesBase64) {
    const decoded = decodeImageBase64(source.imageBytesBase64);
    if (!decoded) return { ok: false, reason: "unreadable" };
    return prepareImage(decoded, profile);
  }
  if (source.imagePath) {
    const file = await readTmpImage(source.imagePath);
    if (!file.ok) return file;
    return prepareImage(file.bytes, profile);
  }
  return { ok: false, reason: "missing" };
}
