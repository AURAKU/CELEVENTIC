import { existsSync, realpathSync } from "fs";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";
import {
  deleteS3Object,
  getAwsS3Config,
  getS3Object,
  isAwsS3Ready,
  putS3Object,
} from "@/lib/uploads/aws-s3";

/** Writable upload root. `/tmp` on serverless, `public/uploads` locally. */
export function getUploadRoot(): string {
  if (process.env.UPLOAD_DIR) return process.env.UPLOAD_DIR;
  if (process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME) {
    return path.join("/tmp", "celeventic-uploads");
  }
  return path.join(process.cwd(), "public", "uploads");
}

function normalizeRelativePath(relativePath: string): string {
  return relativePath.replace(/^\/+/, "").replace(/^uploads\//, "").replace(/\\/g, "/");
}

function realUploadRoot(root: string): string {
  const resolved = path.resolve(root);
  try {
    return existsSync(resolved) ? realpathSync(resolved) : resolved;
  } catch {
    return resolved;
  }
}

function assertContainedInRoot(root: string, full: string): void {
  const resolvedRoot = realUploadRoot(root);
  let resolvedFull = path.resolve(full);
  try {
    if (existsSync(resolvedFull)) resolvedFull = realpathSync(resolvedFull);
  } catch {
    throw new Error("Invalid upload path");
  }
  const prefix = resolvedRoot.endsWith(path.sep) ? resolvedRoot : `${resolvedRoot}${path.sep}`;
  if (resolvedFull !== resolvedRoot && !resolvedFull.startsWith(prefix)) {
    throw new Error("Invalid upload path");
  }
}

/**
 * Canonicalise an existing path (or its nearest existing parent) so a symlink
 * inside UPLOAD_DIR cannot escape to another tree. New files keep a path that
 * still resolves under the real parent.
 */
function canonicalizeInsideRoot(root: string, full: string): string {
  let cursor = full;
  const prefix = root.endsWith(path.sep) ? root : `${root}${path.sep}`;
  while (cursor === root || cursor.startsWith(prefix)) {
    if (existsSync(cursor)) {
      let real: string;
      try {
        real = realpathSync(cursor);
      } catch {
        throw new Error("Invalid upload path");
      }
      assertContainedInRoot(root, real);
      if (cursor === full) return real;
      const suffix = path.relative(cursor, full);
      if (!suffix || suffix.split(path.sep).some((segment) => segment === "..")) {
        throw new Error("Invalid upload path");
      }
      const joined = path.resolve(real, suffix);
      assertContainedInRoot(root, joined);
      return joined;
    }
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  assertContainedInRoot(root, full);
  return full;
}

export function resolveUploadPath(relativePath: string): string {
  const root = realUploadRoot(getUploadRoot());
  const normalized = normalizeRelativePath(relativePath);
  if (!normalized || normalized.includes("\0")) {
    throw new Error("Invalid upload path");
  }
  const segments = normalized.split("/").filter((segment) => segment.length > 0);
  if (segments.length === 0 || segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error("Invalid upload path");
  }
  const full = path.resolve(root, ...segments);
  assertContainedInRoot(root, full);
  if (full === root) {
    throw new Error("Invalid upload path");
  }
  return canonicalizeInsideRoot(root, full);
}

/** Public URL for local disk. Prefer `/uploads/` so Nginx (prod) / Next public (dev) serve Range. */
export function getPublicUploadUrl(relativePath: string): string {
  const normalized = normalizeRelativePath(relativePath);
  // When operators force the legacy API proxy (e.g. UPLOAD_DIR outside public/), honour it.
  if (process.env.MEDIA_PUBLIC_PREFIX?.trim() === "/api/uploads") {
    return `/api/uploads/${normalized}`;
  }
  return `/uploads/${normalized}`;
}

/**
 * Persist an upload.
 * Prefer AWS S3 (+ CloudFront) from Admin Integrations or env; fall back to local disk.
 */
export async function storeUploadFile(
  category: string,
  subPath: string,
  fileName: string,
  buffer: Buffer
): Promise<{ url: string; relativePath: string }> {
  const relativePath = [category, subPath, fileName].filter(Boolean).join("/");

  if (await isAwsS3Ready()) {
    const { url } = await putS3Object(relativePath, buffer);
    return { url, relativePath };
  }

  const filePath = resolveUploadPath(relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, buffer);
  return { url: getPublicUploadUrl(relativePath), relativePath };
}

/**
 * Persist an upload at an exact, pre-built relative path (no `category/subPath/fileName`
 * joining). Used by the video pipeline, which already generates a collision-proof key
 * (see `key-builder.ts`) at presign time and needs to write/read that exact path later from
 * a different request (upload -> background worker). Same S3-or-local-disk behavior as
 * `storeUploadFile`.
 */
export async function storeUploadFileAtRelativePath(
  relativePath: string,
  buffer: Buffer
): Promise<{ url: string; relativePath: string }> {
  if (await isAwsS3Ready()) {
    const { url } = await putS3Object(relativePath, buffer);
    return { url, relativePath };
  }

  const filePath = resolveUploadPath(relativePath);
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, buffer);
  return { url: getPublicUploadUrl(relativePath), relativePath };
}

/**
 * Read an upload by relative path.
 * Tries local disk first, then S3 (supports migrated / dual-write scenarios).
 */
export async function readUploadFile(relativePath: string): Promise<Buffer | null> {
  const normalized = normalizeRelativePath(relativePath);
  try {
    return await readFile(resolveUploadPath(normalized));
  } catch {
    try {
      return await readFile(path.join(process.cwd(), "public", "uploads", normalized));
    } catch {
      if (await isAwsS3Ready()) {
        return getS3Object(normalized);
      }
      return null;
    }
  }
}

/** Best-effort delete from local disk and/or S3. */
export async function deleteUploadFile(relativePath: string): Promise<void> {
  const normalized = normalizeRelativePath(relativePath);
  try {
    await unlink(resolveUploadPath(normalized));
  } catch {
    /* local miss is fine */
  }
  if (await isAwsS3Ready()) {
    await deleteS3Object(normalized);
  }
}

export async function getActiveStorageBackend(): Promise<"aws-s3" | "local"> {
  return (await isAwsS3Ready()) ? "aws-s3" : "local";
}

export function getStoragePublicBaseHint(): string | null {
  return getAwsS3Config()?.publicBaseUrl ?? null;
}
