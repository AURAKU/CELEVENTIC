import { EVENT_TYPE_TO_CATALOG_CATEGORY } from "@/lib/invitation/catalog-event-type";
import { weddingBrowseCategoriesForEventType } from "@/lib/invitation/wedding-families";
import { PUBLIC_GRID_LIMIT, listWindow, paginatedResult, type PaginatedResult } from "@/lib/pagination";
import { getBrowseCatalogTemplates, type BrowseCatalogOptions, type CatalogTemplate } from "./catalogue";

/**
 * Pure catalogue query with cursor pagination. Shared by the public API
 * route and server-side first-batch rendering. The cursor is an opaque
 * base64 offset over the canonical CATALOG_TEMPLATES ordering.
 */

export interface CatalogQueryFilters {
  category?: string;
  tier?: string;
  style?: string;
  mood?: string;
  colorFamily?: string;
  hasParallax?: boolean;
  tags?: string[];
  search?: string;
}

export function matchesCatalogFilters(t: CatalogTemplate, f: CatalogQueryFilters): boolean {
  if (f.category && f.category !== "all" && t.category !== f.category) return false;
  if (f.tier && f.tier !== "all") {
    const tier = t.tier ?? (t.isPremium ? "premium" : "free");
    if (tier !== f.tier) return false;
  }
  if (f.style && f.style !== "all" && t.style !== f.style) return false;
  if (f.mood && f.mood !== "all" && t.mood !== f.mood) return false;
  if (f.colorFamily && f.colorFamily !== "all" && t.colorFamily !== f.colorFamily) return false;
  if (f.hasParallax && !t.hasParallax) return false;
  if (f.tags?.length && !f.tags.every((tag) => t.tags?.includes(tag))) return false;
  if (f.search) {
    const q = f.search.toLowerCase();
    if (
      !t.name.toLowerCase().includes(q) &&
      !t.description.toLowerCase().includes(q) &&
      !t.slug.toLowerCase().includes(q) &&
      !(t.mood?.toLowerCase().includes(q)) &&
      !t.tags?.some((tag) => tag.toLowerCase().includes(q))
    ) {
      return false;
    }
  }
  return true;
}

export function encodeCatalogCursor(offset: number): string {
  return `c${offset.toString(36)}`;
}

export function decodeCatalogCursor(cursor: string | null | undefined): number {
  if (!cursor?.startsWith("c")) return 0;
  const parsed = parseInt(cursor.slice(1), 36);
  return Number.isInteger(parsed) && parsed >= 0 ? parsed : 0;
}

export interface CatalogQueryResult {
  items: CatalogTemplate[];
  nextCursor: string | null;
  total: number;
}

export function queryCatalog(
  filters: CatalogQueryFilters,
  cursor?: string | null,
  limit = 12,
  options?: BrowseCatalogOptions
): CatalogQueryResult {
  const matched = getBrowseCatalogTemplates(options).filter((t) => matchesCatalogFilters(t, filters));
  const start = decodeCatalogCursor(cursor);
  const end = Math.min(start + limit, matched.length);
  return {
    items: matched.slice(start, end),
    nextCursor: end < matched.length ? encodeCatalogCursor(end) : null,
    total: matched.length,
  };
}

/** URL filters for the public invitation catalogue grid. */
export type CatalogueBrowseInput = {
  eventType?: string | null;
  category?: string | null;
  style?: string | null;
  mood?: string | null;
  tier?: string | null;
  parallax?: string | null;
  search?: string | null;
  page?: number | null;
};

export function resolveCatalogueBrowse(input: CatalogueBrowseInput = {}) {
  const eventType = input.eventType ?? "WEDDING";
  const weddingCategories = weddingBrowseCategoriesForEventType(eventType);
  const urlCategory = input.category ?? null;
  const eventCategory = EVENT_TYPE_TO_CATALOG_CATEGORY[eventType];
  const category =
    urlCategory ?? (weddingCategories.length > 0 ? "all" : eventCategory ?? "all");
  return {
    eventType,
    weddingCategories,
    urlCategory,
    eventCategory,
    category,
    style: input.style ?? "all",
    mood: input.mood ?? "all",
    tier: input.tier ?? "all",
    hasParallax: input.parallax === "true",
    search: input.search ?? "",
  };
}

/**
 * Count the filtered catalogue, then take one window.
 * An empty catalogue stays on page 1. A page past the end clamps to the last page.
 */
export function listCataloguePage(
  templates: CatalogTemplate[],
  input: CatalogueBrowseInput = {}
): PaginatedResult<CatalogTemplate> {
  const browse = resolveCatalogueBrowse(input);
  const matched = templates.filter((template) => {
    if (browse.weddingCategories.length > 0) {
      if (!browse.weddingCategories.includes(template.category)) return false;
    } else if (!browse.urlCategory && browse.eventCategory && template.category !== browse.eventCategory) {
      return false;
    }
    return matchesCatalogFilters(template, {
      category: browse.category,
      style: browse.style,
      mood: browse.mood,
      tier: browse.tier,
      hasParallax: browse.hasParallax,
      search: browse.search,
    });
  });
  const page = input.page ?? 1;
  const total = matched.length;
  const window = listWindow(page, PUBLIC_GRID_LIMIT, total);
  const items = matched.slice(window.skip, window.skip + window.limit);
  return paginatedResult(items, total, window.page, window.limit);
}
