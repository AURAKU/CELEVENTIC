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
  | "celepalm-ring"
  | "celepalm-ridge"
  | "celepalm-glow"
  | "scan-qr"
  | "celepocket-outline"
  | "celepocket-colored"
  | "celepocket-glass"
  | "celepay-inflow"
  | "celepay-circulate"
  | "celepay-card"
  | "celeme-thread"
  | "celeme-relay"
  | "celeme-presence"
  | "celepocket-companion"
  | "celepocket-aura"
  | "celepocket-presence"
  | "celemarket-exchange"
  | "celemarket-orbit"
  | "celemarket-commons";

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
/** CelePalm — palm inside circular scan ring (review variant A). */
const CELEPALM_RING: IconDefinition = {
  serviceId: "celepalm",
  en: "CelePalm",
  fr: "CelePalm",
  zh: "CelePalm",
  accent: A.teal,
  category: "service",
  motion: "scan",
  marks: [
    C(12, 12, 9.2, "none", { motion: true }),
    R(9.8, 8.2, 1.2, 4.2, 0.6),
    R(11.2, 6.8, 1.3, 5.2, 0.65),
    R(12.8, 7.2, 1.3, 4.8, 0.65),
    R(14.4, 8.6, 1.1, 3.8, 0.55),
    R(8.8, 11.4, 7.2, 5.6, 2.2, "soft"),
    P("M7.6 12.8c-1.8.2-2.9 1.3-2.75 2.6.15 1.1 1.2 1.8 2.3 1.5"),
  ],
};

/** CelePalm — abstract ridge lines (review variant B). */
const CELEPALM_RIDGE: IconDefinition = {
  serviceId: "celepalm",
  en: "CelePalm",
  fr: "CelePalm",
  zh: "CelePalm",
  accent: A.teal,
  category: "service",
  motion: "scan",
  marks: [
    P("M5 5.2h3.2M5 5.2v3.2M19 5.2h-3.2M19 5.2v3.2M5 18.8h3.2M5 18.8v-3.2M19 18.8h-3.2M19 18.8v-3.2", "none", {
      motion: true,
    }),
    P("M8.5 16.2c1.2-2.4 2.4-3.8 3.5-3.8s2.3 1.4 3.5 3.8"),
    P("M9 14c1-1.8 2-2.8 3-2.8s2 1 3 2.8"),
    P("M9.8 11.8c.7-1.2 1.4-1.9 2.2-1.9s1.5.7 2.2 1.9"),
    R(10.6, 8.8, 2.6, 2.4, 1, "soft"),
  ],
};

/** CelePalm — soft glow halo (review variant C). */
const CELEPALM_GLOW: IconDefinition = {
  serviceId: "celepalm",
  en: "CelePalm",
  fr: "CelePalm",
  zh: "CelePalm",
  accent: A.teal,
  category: "service",
  motion: "scan",
  marks: [
    C(12, 12, 8.5, "soft", { motion: true }),
    R(9.2, 7.8, 1.4, 4.6, 0.7),
    R(11, 6.4, 1.5, 5.6, 0.75),
    R(12.8, 6.9, 1.5, 5.1, 0.75),
    R(14.6, 8.2, 1.3, 4.1, 0.65),
    R(8.6, 11.5, 7.8, 6.2, 2.5, "soft"),
    P("M8.2 13.5c-2 .2-3.2 1.35-3.05 2.85.15 1.2 1.3 2 2.45 1.65"),
  ],
};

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

/**
 * Founder correction concepts — review only. Not production.
 * Visual language: 24×24, 1.7 stroke, round caps, CeleYou teal family,
 * simple geometry, readable at 16px. No lightning, fingerprint, or sparkle marks.
 */
const CELEPAY_INFLOW: IconDefinition = {
  serviceId: "celepay",
  en: "CelePay — incoming value",
  fr: "CelePay — valeur reçue",
  zh: "CelePay — 收款",
  accent: "#0B8A83",
  category: "service",
  marks: [
    R(3.6, 9.4, 16.8, 11.0, 2.2, "soft"),
    P("M3.6 12.8h16.8"),
    C(12, 6.6, 2.55, "solid", { stroke: false }),
    P("M12 3.2v2.2"),
    P("M10.4 4.6 12 3.2 13.6 4.6"),
  ],
};

const CELEPAY_CIRCULATE: IconDefinition = {
  serviceId: "celepay",
  en: "CelePay — money in motion",
  fr: "CelePay — mouvement d’argent",
  zh: "CelePay — 资金流转",
  accent: "#0B8A83",
  category: "service",
  marks: [
    C(12, 12, 3.15, "solid", { stroke: false }),
    P("M12 5.0a7.0 7.0 0 0 1 6.8 5.2"),
    P("M17.2 8.2 18.6 10.2 16.4 10.5"),
    P("M12 19.0a7.0 7.0 0 0 1-6.8-5.2"),
    P("M6.8 15.8 5.4 13.8 7.6 13.5"),
  ],
};

const CELEPAY_CARD: IconDefinition = {
  serviceId: "celepay",
  en: "CelePay — pay card",
  fr: "CelePay — carte de paiement",
  zh: "CelePay — 支付卡",
  accent: "#0B8A83",
  category: "service",
  marks: [
    R(3.2, 5.8, 17.6, 12.6, 2.1, "soft"),
    P("M3.2 9.4h17.6"),
    R(5.4, 12.6, 4.4, 3.0, 0.6),
    P("M13.8 13.4h5.2"),
    P("M13.8 16.0h3.6"),
  ],
};

const CELEME_THREAD: IconDefinition = {
  serviceId: "celeme",
  en: "CeleMe — thread",
  fr: "CeleMe — fil",
  zh: "CeleMe — 对话",
  accent: "#0EA5A4",
  category: "service",
  marks: [
    P(
      "M3.5 4.8h10.2c1.35 0 2.45 1.1 2.45 2.45v5.4c0 1.35-1.1 2.45-2.45 2.45H8.2L4.6 18.8V15.1H3.5C2.15 15.1 1.05 14 1.05 12.65V7.25C1.05 5.9 2.15 4.8 3.5 4.8Z",
      "soft"
    ),
    P(
      "M10.4 9.2h9.6c1.25 0 2.25 1 2.25 2.25v5.1c0 1.25-1 2.25-2.25 2.25h-1.55v3.35l-3.4-3.35h-4.65c-1.25 0-2.25-1-2.25-2.25v-5.1c0-1.25 1-2.25 2.25-2.25Z"
    ),
  ],
};

const CELEME_RELAY: IconDefinition = {
  serviceId: "celeme",
  en: "CeleMe — relay",
  fr: "CeleMe — relais",
  zh: "CeleMe — 传递",
  accent: "#0EA5A4",
  category: "service",
  marks: [
    C(5.8, 9.2, 2.05),
    P("M2.7 18.6c.7-3.05 2.05-4.45 3.1-4.45s2.4 1.4 3.1 4.45"),
    C(18.2, 9.2, 2.05),
    P("M15.1 18.6c.7-3.05 2.05-4.45 3.1-4.45s2.4 1.4 3.1 4.45"),
    P("M8.4 7.2c1.15-2.55 6.05-2.55 7.2 0"),
    R(10.4, 4.35, 3.2, 2.35, 0.7, "soft"),
  ],
};

const CELEME_PRESENCE: IconDefinition = {
  serviceId: "celeme",
  en: "CeleMe — presence",
  fr: "CeleMe — présence",
  zh: "CeleMe — 在场",
  accent: "#0EA5A4",
  category: "service",
  marks: [
    C(8.6, 11.2, 6.35),
    C(15.6, 13.0, 5.55, "soft"),
    C(7.7, 9.6, 1.45),
    C(16.3, 11.6, 1.45),
    P("M8.4 16.2c.35-1.15.95-1.7 1.55-1.7"),
    P("M14.1 16.9c.55-.9 1.15-1.35 1.75-1.35"),
  ],
};

const CELEPOCKET_COMPANION: IconDefinition = {
  serviceId: "celepocket",
  en: "CelePocket — companion",
  fr: "CelePocket — compagnon",
  zh: "CelePocket — 伙伴",
  accent: "#0F766E",
  category: "service",
  marks: [
    P("M5.4 9.4 7.2 20.6h9.6L18.6 9.4Z", "soft"),
    P("M5.4 9.4h13.2"),
    C(12, 7.3, 3.15, "soft"),
    C(12, 7.3, 1.2, "solid", { stroke: false }),
  ],
};

const CELEPOCKET_AURA: IconDefinition = {
  serviceId: "celepocket",
  en: "CelePocket — aura",
  fr: "CelePocket — aura",
  zh: "CelePocket — 气场",
  accent: "#0F766E",
  category: "service",
  marks: [
    C(12, 12, 8.9),
    C(12, 12, 6.35),
    C(12, 12, 3.7, "soft"),
    C(12, 12, 1.35, "solid", { stroke: false }),
  ],
};

const CELEPOCKET_PRESENCE: IconDefinition = {
  serviceId: "celepocket",
  en: "CelePocket — presence",
  fr: "CelePocket — présence",
  zh: "CelePocket — 在场",
  accent: "#0F766E",
  category: "service",
  marks: [
    P("M5.6 8.4a8.4 8.4 0 0 1 12.8 0"),
    P("M7.4 10.5a6 6 0 0 1 9.2 0"),
    C(12, 13.15, 2.15),
    P("M7.6 20.6c.85-3.7 2.55-5.4 4.4-5.4s3.55 1.7 4.4 5.4"),
  ],
};

/** Two facing counters linked by an exchange path — commerce as connection, not a bag. */
const CELEMARKET_EXCHANGE: IconDefinition = {
  serviceId: "celemarket",
  en: "CeleMarket — exchange",
  fr: "CeleMarket — échange",
  zh: "CeleMarket — 交换",
  accent: "#B45309",
  category: "service",
  marks: [
    P("M3.2 18.6V9.4L7.4 6.2l4.2 3.2v9.2", "soft"),
    P("M12.4 18.6V9.4L16.6 6.2l4.2 3.2v9.2"),
    P("M8.2 13.2h7.6"),
    P("M13.6 11.4 15.8 13.2 13.6 15"),
    P("M10.4 11.4 8.2 13.2 10.4 15"),
  ],
};

/** Three opportunity nodes on one ring — goods, services, and venues connected. */
const CELEMARKET_ORBIT: IconDefinition = {
  serviceId: "celemarket",
  en: "CeleMarket — orbit",
  fr: "CeleMarket — orbite",
  zh: "CeleMarket — 环联",
  accent: "#B45309",
  category: "service",
  marks: [
    C(12, 12, 7.4),
    C(12, 12, 1.7, "soft"),
    C(12, 4.6, 1.85, "solid", { stroke: false }),
    C(18.4, 15.7, 1.85, "solid", { stroke: false }),
    C(5.6, 15.7, 1.85, "solid", { stroke: false }),
  ],
};

/** Shared hall with three pillars — shop, book, and hire under one commercial roof. */
const CELEMARKET_COMMONS: IconDefinition = {
  serviceId: "celemarket",
  en: "CeleMarket — commons",
  fr: "CeleMarket — agora",
  zh: "CeleMarket — 共市",
  accent: "#B45309",
  category: "service",
  marks: [
    P("M3.4 9.2 12 4.4l8.6 4.8"),
    P("M4.6 9.2h14.8"),
    R(6.1, 10.4, 2.2, 7.4, 0.4, "soft"),
    R(10.9, 10.4, 2.2, 7.4, 0.4),
    R(15.7, 10.4, 2.2, 7.4, 0.4, "soft"),
    P("M3.6 18.8h16.8"),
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
    id: "celepalm-ring",
    currentIconId: "celepalm",
    serviceKey: "celepalm",
    en: "CelePalm (scan ring)",
    fr: "CelePalm (anneau)",
    zh: "CelePalm（扫描环）",
    accent: CELEPALM_RING.accent,
    brief: "Palm inside a single circular scan ring — calmer recognition mark for review.",
    renderMode: "marks",
    definition: CELEPALM_RING,
  },
  {
    id: "celepalm-ridge",
    currentIconId: "celepalm",
    serviceKey: "celepalm",
    en: "CelePalm (ridge lines)",
    fr: "CelePalm (lignes)",
    zh: "CelePalm（纹路）",
    accent: CELEPALM_RIDGE.accent,
    brief: "Bracket corners with abstract ridge curves — suggests pattern without claiming vein hardware.",
    renderMode: "marks",
    definition: CELEPALM_RIDGE,
  },
  {
    id: "celepalm-glow",
    currentIconId: "celepalm",
    serviceKey: "celepalm",
    en: "CelePalm (glow)",
    fr: "CelePalm (lueur)",
    zh: "CelePalm（光晕）",
    accent: CELEPALM_GLOW.accent,
    brief: "Soft halo behind the palm — immersive scan UX companion, not production registry.",
    renderMode: "marks",
    definition: CELEPALM_GLOW,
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
  {
    id: "celepay-inflow",
    currentIconId: "pay-qr",
    serviceKey: "celepay",
    en: "CelePay — incoming value",
    fr: "CelePay — valeur reçue",
    zh: "CelePay — 收款",
    accent: CELEPAY_INFLOW.accent,
    brief:
      "Wallet body with a coin dropping in — receiving money and stored value. No lightning.",
    renderMode: "marks",
    definition: CELEPAY_INFLOW,
  },
  {
    id: "celepay-circulate",
    currentIconId: "pay-qr",
    serviceKey: "celepay",
    en: "CelePay — money in motion",
    fr: "CelePay — mouvement d’argent",
    zh: "CelePay — 资金流转",
    accent: CELEPAY_CIRCULATE.accent,
    brief: "Centered coin with two flow arrows — payments moving in and out.",
    renderMode: "marks",
    definition: CELEPAY_CIRCULATE,
  },
  {
    id: "celepay-card",
    currentIconId: "pay-qr",
    serviceKey: "celepay",
    en: "CelePay — pay card",
    fr: "CelePay — carte de paiement",
    zh: "CelePay — 支付卡",
    accent: CELEPAY_CARD.accent,
    brief: "Payment card with chip and value lines — merchant pay and wallet card.",
    renderMode: "marks",
    definition: CELEPAY_CARD,
  },
  {
    id: "celeme-thread",
    currentIconId: "celeme-bubble",
    serviceKey: "celeme",
    en: "CeleMe — thread",
    fr: "CeleMe — fil",
    zh: "CeleMe — 对话",
    accent: CELEME_THREAD.accent,
    brief: "Overlapping conversation bubbles — messaging and human connectivity. Not a portrait.",
    renderMode: "marks",
    definition: CELEME_THREAD,
  },
  {
    id: "celeme-relay",
    currentIconId: "celeme-bubble",
    serviceKey: "celeme",
    en: "CeleMe — relay",
    fr: "CeleMe — relais",
    zh: "CeleMe — 传递",
    accent: CELEME_RELAY.accent,
    brief: "Two people with a message passing between them — send, receive, stay in touch.",
    renderMode: "marks",
    definition: CELEME_RELAY,
  },
  {
    id: "celeme-presence",
    currentIconId: "celeme-bubble",
    serviceKey: "celeme",
    en: "CeleMe — presence",
    fr: "CeleMe — présence",
    zh: "CeleMe — 在场",
    accent: CELEME_PRESENCE.accent,
    brief: "Linked conversation rings with two faces — group presence and being with others.",
    renderMode: "marks",
    definition: CELEME_PRESENCE,
  },
  {
    id: "celepocket-companion",
    currentIconId: "ai-spark",
    serviceKey: "celepocket",
    en: "CelePocket — companion",
    fr: "CelePocket — compagnon",
    zh: "CelePocket — 伙伴",
    accent: CELEPOCKET_COMPANION.accent,
    brief: "Pocket with a companion orb — personal presence. No robot, calendar, wallet, or sparkle.",
    renderMode: "marks",
    definition: CELEPOCKET_COMPANION,
  },
  {
    id: "celepocket-aura",
    currentIconId: "ai-spark",
    serviceKey: "celepocket",
    en: "CelePocket — aura",
    fr: "CelePocket — aura",
    zh: "CelePocket — 气场",
    accent: CELEPOCKET_AURA.accent,
    brief: "Concentric awareness rings around a quiet center — intelligence as presence, not a chatbot.",
    renderMode: "marks",
    definition: CELEPOCKET_AURA,
  },
  {
    id: "celepocket-presence",
    currentIconId: "ai-spark",
    serviceKey: "celepocket",
    en: "CelePocket — presence",
    fr: "CelePocket — présence",
    zh: "CelePocket — 在场",
    accent: CELEPOCKET_PRESENCE.accent,
    brief: "Companion figure under awareness arcs — help that stays nearby. Not a calendar or sparkle.",
    renderMode: "marks",
    definition: CELEPOCKET_PRESENCE,
  },
  {
    id: "celemarket-exchange",
    currentIconId: "marketplace-bag",
    serviceKey: "celemarket",
    en: "CeleMarket — exchange",
    fr: "CeleMarket — échange",
    zh: "CeleMarket — 交换",
    accent: CELEMARKET_EXCHANGE.accent,
    brief:
      "Two counters linked by an exchange path. Commerce, services, and venues — not exclusively a shopping bag.",
    renderMode: "marks",
    definition: CELEMARKET_EXCHANGE,
  },
  {
    id: "celemarket-orbit",
    currentIconId: "marketplace-bag",
    serviceKey: "celemarket",
    en: "CeleMarket — orbit",
    fr: "CeleMarket — orbite",
    zh: "CeleMarket — 环联",
    accent: CELEMARKET_ORBIT.accent,
    brief: "Three opportunity nodes on one ring: goods, professionals, and places. Connectivity without a bag silhouette.",
    renderMode: "marks",
    definition: CELEMARKET_ORBIT,
  },
  {
    id: "celemarket-commons",
    currentIconId: "marketplace-bag",
    serviceKey: "celemarket",
    en: "CeleMarket — commons",
    fr: "CeleMarket — agora",
    zh: "CeleMarket — 共市",
    accent: CELEMARKET_COMMONS.accent,
    brief: "A shared hall with three pillars for shop, book, and hire. Opportunity under one commercial roof.",
    renderMode: "marks",
    definition: CELEMARKET_COMMONS,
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

/** Nine founder-correction concepts. Not wired into production CELEVENTIC_ICONS. */
export const CORRECTION_PROPOSAL_IDS: IconProposalId[] = [
  "celepay-inflow",
  "celepay-circulate",
  "celepay-card",
  "celeme-thread",
  "celeme-relay",
  "celeme-presence",
  "celepocket-companion",
  "celepocket-aura",
  "celepocket-presence",
];

/** CeleMarket concepts for founder review. Not wired into production CELEVENTIC_ICONS. */
export const CELEMARKET_PROPOSAL_IDS: IconProposalId[] = [
  "celemarket-exchange",
  "celemarket-orbit",
  "celemarket-commons",
];

export const PROPOSAL_PREVIEW_SIZES: IconSize[] = [16, 20, 24, 32, 40, 48, 64];

export function renderProposalMonoSvg(id: IconProposalId, size: IconSize = 24): string {
  const proposal = getIconProposal(id);
  const body = marksToSvgBody(proposal.definition, "currentColor");
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${PROVENANCE} Monochrome variant. -->
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" color="currentColor" role="img" aria-label="${proposal.en}">${body}</svg>
`;
}

export function renderProposalAdaptiveSvg(id: IconProposalId, size = 108): string {
  const proposal = getIconProposal(id);
  const inner = 64;
  const offset = (108 - inner) / 2;
  const scale = inner / 24;
  const body = marksToSvgBody(proposal.definition);
  return `<?xml version="1.0" encoding="UTF-8"?>
<!-- ${PROVENANCE} Adaptive mobile variant. -->
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 108 108" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" color="${proposal.accent}" role="img" aria-label="${proposal.en}">
  <rect x="0" y="0" width="108" height="108" rx="24" fill="#F4F7F7"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">${body}</g>
</svg>
`;
}
