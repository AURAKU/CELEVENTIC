import { PUBLIC_GRID_LIMIT, clampPage } from "@/lib/pagination";

/** Owned CeleYou cards shown at once in the studio, tap, and NFC lists. */
export const CELEYOU_OWNED_CARD_PAGE_SIZE = PUBLIC_GRID_LIMIT;

export type OwnedCardListPage = {
  page: number;
  limit: number;
  skip: number;
  pages: number;
};

function requestedPage(value: number | string | null | undefined): number {
  if (typeof value === "number") return clampPage(value);
  if (typeof value === "string" && value.trim()) return clampPage(Number.parseInt(value, 10));
  return 1;
}

/**
 * Page window for an owner's retained cards.
 * An empty collection stays on page 1. A page past the end lands on the last page.
 * A pinned card index opens the page that contains that card.
 */
export function resolveOwnedCardListPage(input: {
  requestedPage?: number | string | null;
  total: number;
  pinnedIndex?: number | null;
}): OwnedCardListPage {
  const limit = CELEYOU_OWNED_CARD_PAGE_SIZE;
  const total = Number.isFinite(input.total) ? Math.max(0, Math.floor(input.total)) : 0;
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  const pinned = input.pinnedIndex;
  const page =
    pinned != null && Number.isFinite(pinned) && pinned >= 0 && total > 0
      ? Math.floor(Math.min(Math.floor(pinned), total - 1) / limit) + 1
      : Math.min(requestedPage(input.requestedPage), pages);
  return { page, limit, skip: (page - 1) * limit, pages };
}
