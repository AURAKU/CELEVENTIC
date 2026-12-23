/**
 * Founder icon proposals — review only.
 * These marks are NOT wired into CELEVENTIC_ICONS / SURFACE_ICON until approved.
 * Do not use as production icons without founder sign-off.
 */

import { ECOSYSTEM_DESIGN_TOKENS } from "@/components/ecosystem/ecosystem-tokens";
import type { CeleventicIconId, IconDefinition, IconMark, IconSize } from "@/lib/icons/registry";
import { CELEVENTIC_ICONS, renderIconSvg } from "@/lib/icons/registry";

const A = ECOSYSTEM_DESIGN_TOKENS.iconAccents;

const P = (d: string, fill: IconMark["fill"] = "none", extra?: Partial<IconMark>): IconMark => ({
  d,
  fill,
  ...extra,
});
const C = (
  cx: number,
  cy: number,
  r: number,
  fill: IconMark["fill"] = "none",
  extra?: Partial<IconMark>
): IconMark => ({ cx, cy, r, fill, ...extra });
const R = (
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  fill: IconMark["fill"] = "none",
  extra?: Partial<IconMark>
): IconMark => ({ x, y, w, h, rx, fill, ...extra });

export type IconProposalId =
  | "memorybook"
  | "find-radar"
  | "celepalm"
  | "scan-qr"
  | "celepocket-outline"
  | "celepocket-colored"
  | "celepocket-glass";

export type ProposalRenderMode = "marks" | "colored" | "glass";

export interface IconProposal {
  id: IconProposalId;
  /** Existing registry id being refined, or null when proposing a new service mark. */
  currentIconId: CeleventicIconId | null;
  serviceKey: string;
  en: string;
  fr: string;
  zh: string;
  accent: string;
  brief: string;
  renderMode: ProposalRenderMode;
  definition: IconDefinition;
}

/**
 * MemoryBook — minimal open book, balanced pages, storytelling / remembrance.
 * Distinct from Guide (action-book) and Memory Vault (framed photo).
 */
const MEMORYBOOK: IconDefinition = {
  serviceId: "memorybook",
  en: "MemoryBook",
  fr: "MemoryBook",
  zh: "纪念册",
  accent: A.burgundy,
  category: "service",
  marks: [
    // Left page (soft fill)
    P(
      "M4.4 5.6c0-.9.7-1.6 1.6-1.6H12v16.2H6c-.9 0-1.6-.7-1.6-1.6V5.6Z",
      "soft"
    ),
    // Right page
    P("M12 4h5.9c.9 0 1.6.7 1.6 1.6v12.6c0 .9-.7 1.6-1.6 1.6H12V4Z"),
    // Spine
    P("M12 4v16.2"),
    // Quiet story lines (not dense Guide text)
    P("M6.6 9.2h3.6"),
    P("M6.6 12h2.8"),
    P("M14.2 9.2h3.2"),
    P("M14.2 12h2.4"),
  ],
};

/**
 * CeleFind — location pin + curved tracking signals + circular center.
 * Not a generic map/compass/radar crosshair.
 */
const CELEFIND: IconDefinition = {
  serviceId: "celefind",
  en: "CeleFind",
  fr: "CeleFind",
  zh: "CeleFind",
  accent: A.sky,
  category: "service",
  marks: [
    // Tracking arcs above the pin
    P("M8.2 4.6a6.4 6.4 0 0 1 7.6 0"),
    P("M6.4 2.9a9 9 0 0 1 11.2 0"),
    // Pin body
    P(
      "M12 21.2s-5.8-4.8-5.8-9.6a5.8 5.8 0 1 1 11.6 0c0 4.8-5.8 9.6-5.8 9.6Z",
      "soft"
    ),
    // Circular center inside pin
    C(12, 11.2, 2.15),
    C(12, 11.2, 0.7, "solid", { stroke: false }),
  ],
};

/**
 * CelePalm — upright palm in four biometric scan brackets.
 * Communicates recognition identity without implying live biometrics everywhere.
 */
const CELEPALM: IconDefinition = {
  serviceId: "celepalm",
  en: "CelePalm",
  fr: "CelePalm",
  zh: "CelePalm",
  accent: A.teal,
  category: "service",
  motion: "scan",
  marks: [
    // Four scan brackets
    P("M5 5.2h3.2M5 5.2v3.2", "none", { motion: true }),
    P("M19 5.2h-3.2M19 5.2v3.2", "none", { motion: true }),
    P("M5 18.8h3.2M5 18.8v-3.2", "none", { motion: true }),
    P("M19 18.8h-3.2M19 18.8v-3.2", "none", { motion: true }),
    // Fingers (natural proportions, rounded)
    R(8.35, 7.4, 1.45, 5.1, 0.72),
    R(10.25, 5.9, 1.55, 6.5, 0.75),
    R(12.25, 6.4, 1.55, 6.0, 0.75),
    R(14.2, 7.8, 1.4, 4.7, 0.7),
    // Palm pad
    R(7.9, 11.2, 8.6, 6.4, 2.6, "soft"),
    // Thumb
    P("M8.1 13.2c-2.1.15-3.35 1.45-3.2 3 .15 1.25 1.35 2.05 2.55 1.7"),
  ],
};

/**
 * Universal Scanner — simplified QR inside four scan brackets.
 * Distinct from admission-only QR marks.
 */
const SCAN_QR: IconDefinition = {
  serviceId: "scan",
  en: "Universal Scanner",
  fr: "Scanner universel",
  zh: "通用扫描",
  accent: A.brand,
  category: "navigation",
  motion: "scan",
  marks: [
    P("M7.6 4.4H5A.8.8 0 0 0 4.2 5.2V7.8", "none", { motion: true }),
    P("M16.4 4.4H19a.8.8 0 0 1 .8.8V7.8", "none", { motion: true }),
    P("M7.6 19.6H5a.8.8 0 0 1-.8-.8V16.2", "none", { motion: true }),
    P("M16.4 19.6H19a.8.8 0 0 0 .8-.8V16.2", "none", { motion: true }),
    // Finder squares (classic QR corners)
    R(7.2, 7.2, 3.4, 3.4, 0.55),
    R(8.15, 8.15, 1.5, 1.5, 0.25, "solid", { stroke: false }),
    R(13.4, 7.2, 3.4, 3.4, 0.55),
    R(14.35, 8.15, 1.5, 1.5, 0.25, "solid", { stroke: false }),
    R(7.2, 13.4, 3.4, 3.4, 0.55),
    R(8.15, 14.35, 1.5, 1.5, 0.25, "solid", { stroke: false }),
    // Data modules
    R(13.5, 13.5, 1.35, 1.35, 0.2, "solid", { stroke: false }),
    R(15.35, 13.5, 1.35, 1.35, 0.2, "solid", { stroke: false }),
    R(13.5, 15.35, 1.35, 1.35, 0.2, "solid", { stroke: false }),
    R(15.85, 15.85, 1.0, 1.0, 0.15, "solid", { stroke: false }),
  ],
};

/**
 * CelePocket outlined — friendly robot head + antenna for launcher.
 */
const CELEPOCKET_OUTLINE: IconDefinition = {
  serviceId: "celepocket",
  en: "CelePocket",
  fr: "CelePocket",
  zh: "CelePocket",
  accent: A.turquoise,
  category: "service",
  marks: [
    // Antenna
    P("M12 2.6v2.2"),
    C(12, 2.2, 0.85, "solid", { stroke: false }),
    // Head
    R(5.4, 5.4, 13.2, 11.2, 3.4, "soft"),
    // Side ears / elements
    R(3.6, 9.2, 1.8, 3.4, 0.9),
    R(18.6, 9.2, 1.8, 3.4, 0.9),
    // Eyes
    C(9.4, 10.4, 1.15, "solid", { stroke: false }),
    C(14.6, 10.4, 1.15, "solid", { stroke: false }),
    // Soft smile
    P("M9.6 13.4c.9.9 3.9.9 4.8 0"),
  ],
};

/** Colored / glass variants reuse the outline silhouette; paint differs in the SVG exporter. */
const CELEPOCKET_COLORED: IconDefinition = {
  ...CELEPOCKET_OUTLINE,
  accent: "#2563EB",
};

const CELEPOCKET_GLASS: IconDefinition = {
  ...CELEPOCKET_OUTLINE,
  accent: "#38BDF8",
};

export const ICON_PROPOSALS: readonly IconProposal[] = [
  {
    id: "memorybook",
    currentIconId: "action-book",
    serviceKey: "memorybook",
    en: "MemoryBook",
    fr: "MemoryBook",
    zh: "纪念册",
    accent: MEMORYBOOK.accent,
    brief:
      "Minimal open book with balanced pages — storytelling, biography, remembrance. Distinct from Guide and Memory Vault.",
    renderMode: "marks",
    definition: MEMORYBOOK,
  },
  {
    id: "find-radar",
    currentIconId: "find-radar",
    serviceKey: "celefind",
    en: "CeleFind",
    fr: "CeleFind",
    zh: "CeleFind",
    accent: CELEFIND.accent,
    brief:
      "Location pin with curved tracking signals and a circular center — find, locate, recover. Not a map or compass.",
    renderMode: "marks",
    definition: CELEFIND,
  },
  {
    id: "celepalm",
    currentIconId: "celepalm",
    serviceKey: "celepalm",
    en: "CelePalm",
    fr: "CelePalm",
    zh: "CelePalm",
    accent: CELEPALM.accent,
    brief:
      "Upright palm inside four biometric scan brackets — identity recognition. Does not imply live biometrics everywhere.",
    renderMode: "marks",
    definition: CELEPALM,
  },
  {
    id: "scan-qr",
    currentIconId: "scan-qr",
    serviceKey: "scan",
    en: "Universal Scanner",
    fr: "Scanner universel",
    zh: "通用扫描",
    accent: SCAN_QR.accent,
    brief:
      "Simplified QR inside four scan brackets — instant recognition. Universal scanner, not admission-only.",
    renderMode: "marks",
    definition: SCAN_QR,
  },
  {
    id: "celepocket-outline",
    currentIconId: "ai-spark",
    serviceKey: "celepocket",
    en: "CelePocket (outline)",
    fr: "CelePocket (contour)",
    zh: "CelePocket（线稿）",
    accent: CELEPOCKET_OUTLINE.accent,
    brief: "Friendly robot head with antenna — proposed for the service launcher.",
    renderMode: "marks",
    definition: CELEPOCKET_OUTLINE,
  },
  {
    id: "celepocket-colored",
    currentIconId: "ai-spark",
    serviceKey: "celepocket",
    en: "CelePocket (colored)",
    fr: "CelePocket (couleur)",
    zh: "CelePocket（彩色）",
    accent: CELEPOCKET_COLORED.accent,
    brief: "Premium blue robot — assistant experience, onboarding, voice, loading.",
    renderMode: "colored",
    definition: CELEPOCKET_COLORED,
  },
  {
    id: "celepocket-glass",
    currentIconId: "ai-spark",
    serviceKey: "celepocket",
    en: "CelePocket (glass)",
    fr: "CelePocket (verre)",
    zh: "CelePocket（玻璃）",
    accent: CELEPOCKET_GLASS.accent,
    brief: "Premium glass-style robot — expressive companion surface.",
    renderMode: "glass",
    definition: CELEPOCKET_GLASS,
  },
] as const;

export function getIconProposal(id: IconProposalId): IconProposal {
  const found = ICON_PROPOSALS.find((p) => p.id === id);
  if (!found) throw new Error(`Unknown icon proposal: ${id}`);
  return found;
}

export function proposalSilhouette(id: IconProposalId): string {
  return getIconProposal(id)
    .definition.marks.map((mark) => {
      if (mark.d) return `p:${mark.d}`;
      if (mark.r != null) return `c:${mark.cx},${mark.cy},${mark.r}`;
      return `r:${mark.x},${mark.y},${mark.w},${mark.h},${mark.rx ?? 0}`;
    })
    .join("|");
}

const PROVENANCE =
  "Celeventic original icon proposal. Drawn for founder review. Not production until approved.";

function marksToSvgBody(icon: IconDefinition, forceFill?: string): string {
  return icon.marks
    .map((mark) => {
      const base = forceFill ?? icon.accent;
      const fill =
        mark.fill === "none" ? "none" : mark.fill === "soft" ? base : base;
      const opacity = mark.fill === "soft" ? ' fill-opacity="0.34"' : "";
      const stroke = mark.stroke === false ? ' stroke="none"' : ' stroke="currentColor"';
      const dash = mark.dash ? ' stroke-dasharray="1.6 1.6"' : "";
      if (mark.d) {
        return `<path d="${mark.d}" fill="${fill}"${opacity}${stroke}${dash}/>`;
      }
      if (mark.r != null) {
        return `<circle cx="${mark.cx}" cy="${mark.cy}" r="${mark.r}" fill="${fill}"${opacity}${stroke}/>`;
      }
      return `<rect x="${mark.x}" y="${mark.y}" width="${mark.w}" height="${mark.h}" rx="${mark.rx ?? 0}" fill="${fill}"${opacity}${stroke}/>`;
    })
    .join("");
}

export function renderProposalSvg(id: IconProposalId, size: IconSize = 24): string {
  const proposal = getIconProposal(id);
  const icon = proposal.definition;

  if (proposal.renderMode === "colored") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${PROVENANCE} -->
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" role="img" aria-label="${icon.en}">
  <circle cx="12" cy="2.2" r="1.1" fill="#2563EB"/>
  <path d="M12 3.3v1.6" stroke="#2563EB" stroke-width="1.7" stroke-linecap="round"/>
  <rect x="5.4" y="5.4" width="13.2" height="11.2" rx="3.4" fill="#3B82F6"/>
  <rect x="3.6" y="9.2" width="1.8" height="3.4" rx="0.9" fill="#1D4ED8"/>
  <rect x="18.6" y="9.2" width="1.8" height="3.4" rx="0.9" fill="#1D4ED8"/>
  <circle cx="9.4" cy="10.4" r="1.35" fill="#EFF6FF"/>
  <circle cx="14.6" cy="10.4" r="1.35" fill="#EFF6FF"/>
  <circle cx="9.4" cy="10.4" r="0.55" fill="#1E3A8A"/>
  <circle cx="14.6" cy="10.4" r="0.55" fill="#1E3A8A"/>
  <path d="M9.6 13.4c.9.95 3.9.95 4.8 0" stroke="#DBEAFE" stroke-width="1.6" stroke-linecap="round" fill="none"/>
</svg>
`;
  }

  if (proposal.renderMode === "glass") {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${PROVENANCE} -->
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" role="img" aria-label="${icon.en}">
  <defs>
    <linearGradient id="cpg-head" x1="5" y1="5" x2="19" y2="17" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#E0F2FE" stop-opacity="0.95"/>
      <stop offset="55%" stop-color="#7DD3FC" stop-opacity="0.72"/>
      <stop offset="100%" stop-color="#0284C7" stop-opacity="0.55"/>
    </linearGradient>
    <linearGradient id="cpg-shine" x1="7" y1="6" x2="14" y2="12" gradientUnits="userSpaceOnUse">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.75"/>
      <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <circle cx="12" cy="2.2" r="1.05" fill="#38BDF8" fill-opacity="0.9"/>
  <path d="M12 3.25v1.55" stroke="#7DD3FC" stroke-width="1.6" stroke-linecap="round"/>
  <rect x="5.4" y="5.4" width="13.2" height="11.2" rx="3.4" fill="url(#cpg-head)" stroke="#BAE6FD" stroke-width="1.2"/>
  <path d="M7.2 7.2c1.8-1.2 4.2-1.5 6.2-.6" stroke="url(#cpg-shine)" stroke-width="2.2" stroke-linecap="round" fill="none"/>
  <rect x="3.6" y="9.2" width="1.8" height="3.4" rx="0.9" fill="#7DD3FC" fill-opacity="0.75" stroke="#BAE6FD" stroke-width="0.8"/>
  <rect x="18.6" y="9.2" width="1.8" height="3.4" rx="0.9" fill="#7DD3FC" fill-opacity="0.75" stroke="#BAE6FD" stroke-width="0.8"/>
  <circle cx="9.4" cy="10.4" r="1.4" fill="#FFFFFF" fill-opacity="0.92"/>
  <circle cx="14.6" cy="10.4" r="1.4" fill="#FFFFFF" fill-opacity="0.92"/>
  <circle cx="9.55" cy="10.55" r="0.55" fill="#0C4A6E"/>
  <circle cx="14.75" cy="10.55" r="0.55" fill="#0C4A6E"/>
  <path d="M9.6 13.45c.95 1 3.85 1 4.8 0" stroke="#0369A1" stroke-opacity="0.75" stroke-width="1.5" stroke-linecap="round" fill="none"/>
</svg>
`;
  }

  const body = marksToSvgBody(icon);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${PROVENANCE} -->
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" color="${icon.accent}" role="img" aria-label="${icon.en}">${body}</svg>
`;
}

export function currentIconSvg(id: CeleventicIconId, size: IconSize = 24): string {
  return renderIconSvg(id, size);
}

export function currentIconDefinition(id: CeleventicIconId): IconDefinition {
  return CELEVENTIC_ICONS[id];
}

/** Core five concepts for the founder board (CelePocket outline only in the main five). */
export const FOUNDATION_PROPOSAL_IDS: IconProposalId[] = [
  "memorybook",
  "find-radar",
  "celepalm",
  "scan-qr",
  "celepocket-outline",
];

export const CELEPOCKET_VARIANT_IDS: IconProposalId[] = [
  "celepocket-outline",
  "celepocket-colored",
  "celepocket-glass",
];
