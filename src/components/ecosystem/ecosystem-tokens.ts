/**
 * Unified Celeventic Ecosystem Design System Tokens (Phase 10.1C).
 *
 * Extends Celeventic's existing Tailwind v4 `@theme` tokens (Celebration Teal,
 * Celebration Coral, Celebration Gold, Midnight Slate, Premium Ivory) without
 * overriding customer-created invitation or CeleYou digital card themes.
 */

export const ECOSYSTEM_DESIGN_TOKENS = {
  brand: {
    primary: "#0B8A83",
    primaryHover: "#097068",
    primarySurfaceLight: "#ECFDF9",
    primarySurfaceDark: "#043833",
    accentCoral: "#FF6B57",
    accentGold: "#D4A63A",
    ivory: "#FAF8F4",
  },
  semantic: {
    success: {
      lightBg: "bg-emerald-50",
      lightText: "text-emerald-800",
      lightBorder: "border-emerald-200",
      darkBg: "dark:bg-emerald-950/50",
      darkText: "dark:text-emerald-200",
      darkBorder: "dark:border-emerald-800/60",
    },
    warning: {
      lightBg: "bg-amber-50",
      lightText: "text-amber-900",
      lightBorder: "border-amber-200",
      darkBg: "dark:bg-amber-950/50",
      darkText: "dark:text-amber-200",
      darkBorder: "dark:border-amber-800/60",
    },
    danger: {
      lightBg: "bg-rose-50",
      lightText: "text-rose-800",
      lightBorder: "border-rose-200",
      darkBg: "dark:bg-rose-950/50",
      darkText: "dark:text-rose-200",
      darkBorder: "dark:border-rose-800/60",
    },
    info: {
      lightBg: "bg-teal-50",
      lightText: "text-teal-900",
      lightBorder: "border-teal-200",
      darkBg: "dark:bg-teal-950/50",
      darkText: "dark:text-teal-200",
      darkBorder: "dark:border-teal-800/60",
    },
    neutral: {
      lightBg: "bg-slate-100",
      lightText: "text-slate-800",
      lightBorder: "border-slate-200",
      darkBg: "dark:bg-slate-800/70",
      darkText: "dark:text-slate-200",
      darkBorder: "dark:border-slate-700",
    },
    gated: {
      lightBg: "bg-slate-100",
      lightText: "text-slate-700",
      lightBorder: "border-slate-300",
      darkBg: "dark:bg-slate-900/70",
      darkText: "dark:text-slate-300",
      darkBorder: "dark:border-slate-700",
    },
  },
  /**
   * Icon accents for the universal set. Existing brand hex values stay on the
   * product registry. These are the extra tones the glyphs need so a mark
   * stays visible on a light well in both color schemes.
   */
  iconAccents: {
    emerald: "#047857",
    cyan: "#155E75",
    deepGreen: "#065F46",
    royalBlue: "#1D4ED8",
    turquoise: "#0E7490",
    sky: "#0369A1",
    amber: "#B45309",
    amberDeep: "#92400E",
    gold: "#A16207",
    indigo: "#4338CA",
    teal: "#0F766E",
    electricBlue: "#1E40AF",
    orange: "#C2410C",
    rose: "#9F1239",
    coral: "#BE123C",
    burgundy: "#881337",
    cobalt: "#1E3A8A",
    slate: "#334155",
    forest: "#166534",
    navy: "#1E1B4B",
    rsvpGreen: "#15803D",
    chartBlue: "#1E40AF",
    brand: "#0B8A83",
  },
  touchTargets: {
    minCssPx: 44,
    preferredCssPx: 48,
  },
  /** Representative viewports required for Phase 10.1 mobile-first acceptance. */
  acceptedViewportWidthsPx: [320, 360, 390, 430, 768, 1024, 1280] as const,
} as const;

export type EcosystemSemanticTone = keyof typeof ECOSYSTEM_DESIGN_TOKENS.semantic;
