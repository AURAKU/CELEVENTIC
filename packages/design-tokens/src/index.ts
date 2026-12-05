/**
 * Celeventic visual identity tokens for native + web alignment.
 * Values mirror the existing teal ecosystem accent (#0B8A83).
 */

export const colors = {
  brand: {
    primary: "#0B8A83",
    primaryBright: "#2DD4BF",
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
  },
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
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

export const motion = {
  respectReducedMotion: true,
  durationFastMs: 150,
  durationNormalMs: 250,
} as const;