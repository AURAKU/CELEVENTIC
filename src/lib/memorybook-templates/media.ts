import type { MediaKind } from "@/lib/memorybook-templates/types";

export const MEMORYBOOK_API = {
  collection: "/api/funeral-memorybook",
  book: (id: string) => `/api/funeral-memorybook/${encodeURIComponent(id)}`,
  publicBook: (publicId: string) => `/api/funeral-memorybook/public/${encodeURIComponent(publicId)}`,
  media: (id: string) => `/api/funeral-memorybook/${encodeURIComponent(id)}/media`,
  legacyMedia: "/api/funeral/media",
} as const;

export function draftStorageKey(id: string): string {
  return `memorybook-draft:${id}`;
}

export function previewStorageKey(publicId: string): string {
  return `memorybook-preview:${publicId}`;
}

export function positionStorageKey(publicId: string): string {
  return `memorybook-read:${publicId}`;
}

const IMAGE_MIME = ["image/jpeg", "image/png", "image/webp"];
const VIDEO_MIME = ["video/mp4", "video/webm"];
const AUDIO_MIME = ["audio/mpeg", "audio/mp4", "audio/wav", "audio/webm", "audio/aac", "audio/x-m4a"];

export const MEDIA_LIMITS: Record<MediaKind, { mime: string[]; accept: string; maxBytes: number }> = {
  IMAGE: { mime: IMAGE_MIME, accept: IMAGE_MIME.join(","), maxBytes: 12 * 1024 * 1024 },
  VIDEO: { mime: VIDEO_MIME, accept: VIDEO_MIME.join(","), maxBytes: 80 * 1024 * 1024 },
  AUDIO: { mime: AUDIO_MIME, accept: AUDIO_MIME.join(","), maxBytes: 20 * 1024 * 1024 },
};

export type MediaCheck = { ok: true } | { ok: false; reason: "type" | "size"; maxMb?: number };

export function checkMemoryFile(file: File, kind: MediaKind): MediaCheck {
  const rule = MEDIA_LIMITS[kind];
  const mime = file.type.toLowerCase();
  const allowed = rule.mime.some((item) => mime === item) || extensionMatches(file.name, kind);
  if (!allowed) return { ok: false, reason: "type" };
  if (file.size <= 0 || file.size > rule.maxBytes) {
    return { ok: false, reason: "size", maxMb: Math.round(rule.maxBytes / (1024 * 1024)) };
  }
  return { ok: true };
}

function extensionMatches(name: string, kind: MediaKind): boolean {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  if (kind === "IMAGE") return ext === "jpg" || ext === "jpeg" || ext === "png" || ext === "webp";
  if (kind === "VIDEO") return ext === "mp4" || ext === "webm";
  return ext === "mp3" || ext === "m4a" || ext === "wav" || ext === "aac" || ext === "webm";
}

export type MediaVariant = "thumb" | "display" | "full" | "poster";

/**
 * Turns a server-assigned storage key into a request.
 * There is no field where a guest or editor types an image URL.
 */
export function memoryMediaSrc(storageKey: string | null | undefined, variant: MediaVariant): string | null {
  if (!storageKey) return null;
  if (storageKey.startsWith("blob:") || storageKey.startsWith("data:")) return storageKey;
  if (
    storageKey.startsWith("/uploads/") ||
    storageKey.startsWith("/api/uploads/") ||
    storageKey.startsWith("http://") ||
    storageKey.startsWith("https://")
  ) {
    return storageKey;
  }
  return `/api/funeral-memorybook/media?key=${encodeURIComponent(storageKey)}&variant=${variant}`;
}

export interface UploadResult {
  storageKey: string | null;
  local: boolean;
  error?: string;
}

export async function postMemoryMedia(
  file: File,
  kind: MediaKind,
  opts: { bookId: string; eventId: string; caption?: string }
): Promise<UploadResult> {
  const check = checkMemoryFile(file, kind);
  if (!check.ok) return { storageKey: null, local: true, error: check.reason };

  if (opts.bookId && !opts.bookId.startsWith("draft-")) {
    const sibling = await postSibling(file, kind, opts);
    if (sibling.storageKey || sibling.error) return sibling;
  }

  if (opts.eventId) {
    const legacy = await postLegacy(file, kind, opts);
    if (legacy.storageKey) return legacy;
    if (legacy.error && legacy.error !== "missing") return { storageKey: null, local: true, error: legacy.error };
  }

  return { storageKey: null, local: true };
}

async function postSibling(
  file: File,
  kind: MediaKind,
  opts: { bookId: string; eventId: string; caption?: string }
): Promise<UploadResult & { error?: string }> {
  try {
    const body = new FormData();
    body.set("file", file);
    body.set("kind", kind);
    if (opts.caption) body.set("caption", opts.caption);
    if (opts.eventId) body.set("eventId", opts.eventId);
    const response = await fetch(MEMORYBOOK_API.media(opts.bookId), { method: "POST", body });
    if (response.status === 404 || response.status === 405 || response.status === 501) {
      return { storageKey: null, local: true };
    }
    if (!response.ok) return { storageKey: null, local: true, error: "upload" };
    const storageKey = readStorageKey(await response.json());
    return storageKey ? { storageKey, local: false } : { storageKey: null, local: true, error: "upload" };
  } catch {
    return { storageKey: null, local: true, error: "upload" };
  }
}

async function postLegacy(
  file: File,
  kind: MediaKind,
  opts: { eventId: string; caption?: string }
): Promise<UploadResult & { error?: string }> {
  try {
    const body = new FormData();
    body.set("file", file);
    body.set("eventId", opts.eventId);
    body.set("kind", kind === "IMAGE" ? "PHOTO" : kind);
    if (opts.caption) body.set("caption", opts.caption);
    const response = await fetch(MEMORYBOOK_API.legacyMedia, { method: "POST", body });
    if (response.status === 404 || response.status === 405) return { storageKey: null, local: true, error: "missing" };
    if (!response.ok) return { storageKey: null, local: true, error: "upload" };
    const storageKey = readStorageKey(await response.json());
    return storageKey ? { storageKey, local: false } : { storageKey: null, local: true, error: "upload" };
  } catch {
    return { storageKey: null, local: true, error: "upload" };
  }
}

function readStorageKey(input: unknown): string | null {
  if (!input || typeof input !== "object") return null;
  const record = input as Record<string, unknown>;
  if (typeof record.storageKey === "string") return record.storageKey;
  if (typeof record.url === "string") return record.url;
  for (const key of ["media", "data", "book"] as const) {
    const nested = record[key];
    if (nested && typeof nested === "object") {
      const found = readStorageKey(nested);
      if (found) return found;
    }
  }
  return null;
}
