import { buildSpreads } from "@/lib/memorybook-templates/document";
import type { MemoryPage } from "@/lib/memorybook-templates/types";

/** Bounds used before the reader stores a page index. */
export function clampReaderIndex(pageCount: number, index: number): number {
  return Math.max(0, Math.min(pageCount - 1, index));
}

/**
 * Pages on screen for a stored index.
 * Page-by-page (wide false) is that one page. A spread keeps the pair that contains it.
 */
export function visiblePages(pages: MemoryPage[], index: number, wide: boolean): MemoryPage[] {
  const current = pages[index];
  if (!current) return [];
  if (!wide) return [current];
  const spreads = buildSpreads(pages);
  return spreads.find((spread) => spread.pages.some((page) => page.id === current.id))?.pages ?? [current];
}
