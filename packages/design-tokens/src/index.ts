/**
 * Celeventic visual identity tokens for native + web alignment (UX-1J).
 * Mirrors `src/components/ecosystem/ecosystem-tokens.ts` brand values —
 * do not fork conflicting palettes in React Native.
 */

export const colors = {
  brand: {
    primary: "#0B8A83",
    primaryHover: "#097068",
    primaryBright: "#2DD4BF",
    primarySurfaceLight: "#ECFDF9",
    primarySurfaceDark: "#043833",
    accentCoral: "#FF6B57",
    accentGold: "#D4A63A",
    ivory: "#FAF8F4",
    ink: "#0F172A",
  },
  light: {
    background: "#F8FAFC",
    surface: "#FFFFFF",
    border: "#E2E8F0",
    text: "#0F172A",
    muted: "#64748B",
  },
  dark: {
    background: "#020617",
    surface: "#0F172A",
    border: "#1E293B",
    text: "#F8FAFC",
    muted: "#94A3B8",
  },
  semantic: {
    success: "#059669",
    warning: "#D97706",
    danger: "#E11D48",
    info: "#0B8A83",
    gated: "#64748B",
  },
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  /** Launcher tile min height (dp/pt) */
  launcherTileMin: 104,
  /** Financial quick-action tile */
  quickActionMin: 72,
} as const;

export const radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 999,
} as const;

export const typography = {
  fontFamily: {
    sans: "System",
    mono: "Menlo",
  },
  size: {
    xs: 11,
    sm: 13,
    md: 15,
    lg: 17,
    xl: 22,
    display: 28,
  },
} as const;

/** Minimum touch target (pt/dp) — align with web EcosystemTouchButton / dock ≥44–48 */
export const touchTargetMin = 44;
export const touchTargetPreferred = 48;

export const motion = {
  respectReducedMotion: true,
  durationFastMs: 150,
  durationNormalMs: 250,
} as const;

export const layout = {
  consumerHomeMaxWidth: 768,
  tabletSplitMinWidth: 1024,
  acceptedViewportWidthsPx: [320, 360, 390, 430, 768, 1024, 1280] as const,
} as const;

/** Shared product accent hints for launcher tiles (native + web). */
export const productAccents = {
  celeyou: "#0F766E",
  celeme: "#0EA5A4",
  celewallet: "#0F172A",
  celepay: "#0B8A83",
  celepocket: "#0D9488",
  celefind: "#0369A1",
  events: "#0B8A83",
} as const;
