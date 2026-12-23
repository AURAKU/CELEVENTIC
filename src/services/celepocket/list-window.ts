import { clampPage } from "@/lib/pagination";

/** Page window for a CelePocket collection. An empty list stays on page 1. */
export function celePocketListWindow(page: number, pageSize: number, total: number, max = 50) {
  const take = Math.min(Math.max(Math.floor(pageSize) || 1, 1), max);
  const count = Number.isFinite(total) ? Math.max(0, Math.floor(total)) : 0;
  const pages = count === 0 ? 1 : Math.ceil(count / take);
  const current = Math.min(clampPage(page), pages);
  return { take, pages, page: current, skip: (current - 1) * take };
}
