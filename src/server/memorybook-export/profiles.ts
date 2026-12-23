import type { ExportProfileName } from "./types";

/**
 * DIGITAL and PRINT include the same pages. They differ by raster budget.
 *
 * imageMaxEdgePx: longest embedded edge. Sources already under the cap are
 * not enlarged. A source wider than the DIGITAL cap is scaled down for
 * DIGITAL and kept (up to the PRINT cap) for PRINT.
 *
 * jpegQuality: used only when a JPEG must be re-encoded because it exceeds
 * imageMaxEdgePx. PNG sources are resized as PNG. Quality is not a reason
 * to drop a page, a video poster, or a caption.
 */
export const EXPORT_PROFILE_SETTINGS = {
  DIGITAL: {
    profile: "DIGITAL",
    imageMaxEdgePx: 1024,
    jpegQuality: 70,
    description:
      "Screen reading. Images are limited to 1024 px on the long edge. JPEG sources that exceed that edge are re-encoded at quality 70. Every snapshot page is included.",
  },
  PRINT: {
    profile: "PRINT",
    imageMaxEdgePx: 2400,
    jpegQuality: 92,
    description:
      "Print production. Images are limited to 2400 px on the long edge. JPEG sources that exceed that edge are re-encoded at quality 92. The page list matches DIGITAL.",
  },
} as const satisfies Record<
  ExportProfileName,
  { profile: ExportProfileName; imageMaxEdgePx: number; jpegQuality: number; description: string }
>;

export function exportProfileSettings(profile: ExportProfileName) {
  return EXPORT_PROFILE_SETTINGS[profile];
}
