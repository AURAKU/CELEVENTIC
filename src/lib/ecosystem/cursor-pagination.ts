import crypto from "crypto";

export const CURSOR_DEFAULT_LIMIT = 20;
export const CURSOR_MAX_LIMIT = 100;

export interface TimestampCursorPayload {
  kind: "ts_id";
  /** ISO-8601 timestamp string */
  ts: string;
  id: string;
}

export interface SequenceCursorPayload {
  kind: "seq";
  /** Non-negative monotonic integer encoded as decimal string (BigInt safe) */
  seq: string;
}

export type CursorPayload = TimestampCursorPayload | SequenceCursorPayload;

export interface CursorPage<T> {
  items: T[];
  limit: number;
  hasMore: boolean;
  nextCursor: string | null;
}

function cursorSigningSecret(): string {
  return (
    process.env.NEXTAUTH_SECRET?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    "celeventic-local-cursor-secret"
  );
}

export function clampCursorLimit(raw: number | string | null | undefined, max = CURSOR_MAX_LIMIT): number {
  const parsed = typeof raw === "string" ? parseInt(raw, 10) : raw;
  if (typeof parsed !== "number" || !Number.isFinite(parsed)) return CURSOR_DEFAULT_LIMIT;
  return Math.min(max, Math.max(1, Math.floor(parsed)));
}

/**
 * Encodes an opaque, integrity-checked cursor so clients cannot forge
 * arbitrary sort-key injections across paginated collections.
 */
export function encodeCursor(payload: CursorPayload): string {
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const tag = crypto
    .createHmac("sha256", cursorSigningSecret())
    .update(`cursor:v1:${body}`)
    .digest("base64url")
    .slice(0, 16);
  return `${body}.${tag}`;
}

export function decodeCursor(token: string | null | undefined): CursorPayload | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [body, tag] = parts;
  if (!body || !tag) return null;

  const expected = crypto
    .createHmac("sha256", cursorSigningSecret())
    .update(`cursor:v1:${body}`)
    .digest("base64url")
    .slice(0, 16);

  const a = Buffer.from(tag, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as CursorPayload;
    if (parsed.kind === "ts_id" && typeof parsed.ts === "string" && typeof parsed.id === "string") {
      return parsed;
    }
    if (parsed.kind === "seq" && typeof parsed.seq === "string" && /^\d+$/.test(parsed.seq)) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function parseCursorPaginationFromUrl(
  url: string | URL,
  defaults?: { limit?: number; maxLimit?: number }
): { cursor: CursorPayload | null; rawCursor: string | null; limit: number } {
  const params = typeof url === "string" ? new URL(url).searchParams : url.searchParams;
  const rawCursor = params.get("cursor");
  const limit = clampCursorLimit(
    params.get("limit") ?? defaults?.limit ?? CURSOR_DEFAULT_LIMIT,
    defaults?.maxLimit ?? CURSOR_MAX_LIMIT
  );
  return {
    cursor: decodeCursor(rawCursor),
    rawCursor,
    limit,
  };
}

/**
 * Slices a `take: limit + 1` query result into a bounded `CursorPage<T>`.
 */
export function buildCursorPage<T>(
  rows: T[],
  limit: number,
  cursorForItem: (item: T) => CursorPayload
): CursorPage<T> {
  const hasMore = rows.length > limit;
  const items = hasMore ? rows.slice(0, limit) : rows;
  const last = items.length > 0 ? items[items.length - 1] : null;
  return {
    items,
    limit,
    hasMore,
    nextCursor: hasMore && last ? encodeCursor(cursorForItem(last)) : null,
  };
}
