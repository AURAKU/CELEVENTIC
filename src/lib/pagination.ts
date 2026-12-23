export type PaginatedResult<T> = {
  items: T[];
  total: number;
  page: number;
  limit: number;
  pages: number;
  /** True when more pages exist after the current page (handy for Load more UIs). */
  hasMore: boolean;
};

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const PUBLIC_GRID_LIMIT = 12;
/** Memory Book studio file list page size. */
export const MEMORY_BOOK_MEDIA_LIMIT = 8;
/** Memory Book studio published-version list page size. */
export const MEMORY_BOOK_REVISION_LIMIT = 8;
export const ADMIN_TABLE_LIMIT = 20;
/** Organizer command-center sales-by-date page size. */
export const SALES_DATE_LIMIT = 7;
/** Organizer promo-code list page size. */
export const PROMO_LIST_LIMIT = 8;
/** Organizer promoter-channel list page size. A code is the channel. */
export const SALES_CHANNEL_LIMIT = 8;
/** Organizer ticket-type list page size. */
export const TICKET_TYPE_LIMIT = 8;
/** Organizer gate conflict-review list page size. */
export const CONFLICT_REVIEW_LIMIT = 8;
/** Guest retrieval page of issued admission credentials. */
export const ISSUED_CREDENTIAL_LIMIT = 8;
/** CelePocket calendar events shown for one day, week, month, or year view. */
export const CALENDAR_EVENT_LIMIT = 8;
/** Public and organizer memorial life-timeline page size. */
export const MEMORIAL_TIMELINE_LIMIT = 8;
/** Public and organizer memorial livestream page size. */
export const MEMORIAL_LIVESTREAM_LIMIT = 8;
/** Guest wishes / notification dropdown / feed-style lists */
export const FEED_LIMIT = 20;
/** Event picker / switcher bulk list */
export const PICKER_LIMIT = 200;
/** Seating chart guest roster batch size (API pages until every guest is loaded). */
export const SEATING_GUEST_BATCH = 500;
/** Absolute safety cap so a runaway query cannot OOM the process. */
export const SEATING_GUEST_LIMIT = 10_000;
/** Offline QR sync batch size (cursor batches) */
export const OFFLINE_SYNC_BATCH = 500;
export const MAX_LIMIT = 100;

export function clampPage(page: number): number {
  return Math.max(1, Number.isFinite(page) ? Math.floor(page) : DEFAULT_PAGE);
}

export function clampLimit(limit: number, max = MAX_LIMIT): number {
  return Math.min(max, Math.max(1, Number.isFinite(limit) ? Math.floor(limit) : DEFAULT_LIMIT));
}

export function parsePaginationInput(
  input?: { page?: number | string | null; limit?: number | string | null },
  defaults?: { limit?: number; maxLimit?: number }
): { page: number; limit: number; skip: number } {
  const rawPage = input?.page;
  const rawLimit = input?.limit;
  const page = clampPage(typeof rawPage === "string" ? parseInt(rawPage, 10) : (rawPage ?? DEFAULT_PAGE));
  const limit = clampLimit(
    typeof rawLimit === "string" ? parseInt(rawLimit, 10) : (rawLimit ?? defaults?.limit ?? DEFAULT_LIMIT),
    defaults?.maxLimit ?? MAX_LIMIT
  );
  return { page, limit, skip: (page - 1) * limit };
}

export function parsePaginationFromUrl(
  url: string | URL,
  defaults?: { limit?: number; maxLimit?: number }
): { page: number; limit: number; skip: number } {
  const params = typeof url === "string" ? new URL(url).searchParams : url.searchParams;
  return parsePaginationInput({ page: params.get("page"), limit: params.get("limit") }, defaults);
}

/** Count first, then choose a page. An empty collection stays on page 1. */
export function listWindow(page: number, limit: number, total: number) {
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const safeLimit = Math.max(1, Math.floor(limit) || DEFAULT_LIMIT);
  const pages = count === 0 ? 1 : Math.ceil(count / safeLimit);
  const current = Math.min(clampPage(page), pages);
  return {
    page: current,
    pages,
    skip: (current - 1) * safeLimit,
    limit: safeLimit,
    hasMore: current < pages,
  };
}

export function paginatedResult<T>(
  items: T[],
  total: number,
  page: number,
  limit: number
): PaginatedResult<T> {
  const pages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    total,
    page,
    limit,
    pages,
    hasMore: page < pages,
  };
}

export function paginationRange(page: number, limit: number, total: number) {
  if (total === 0) return { from: 0, to: 0 };
  return { from: (page - 1) * limit + 1, to: Math.min(page * limit, total) };
}
