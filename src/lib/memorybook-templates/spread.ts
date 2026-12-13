import type { BookFormat } from "@/lib/memorybook-templates/types";

/**
 * Single page on a phone or a narrow window.
 * On a desktop, a landscape publication opens as a spread.
 * A portrait publication opens as a spread only when the window is wide enough for two pages.
 */
export function prefersDoublePage(input: {
  format: BookFormat;
  viewportWidth: number;
  mobile: boolean;
}): boolean {
  if (input.mobile) return false;
  if (!Number.isFinite(input.viewportWidth) || input.viewportWidth < 900) return false;
  if (input.format === "LANDSCAPE") return true;
  return input.viewportWidth >= 1280;
}
