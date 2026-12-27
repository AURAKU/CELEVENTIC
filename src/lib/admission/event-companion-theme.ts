import {
  getDefaultDesignConfig,
  mergeDesignConfig,
  applyCatalogCreativeIdentity,
} from "@/lib/invitation-templates";
import { pageBackgroundFromDesign } from "@/lib/invitation/studio-media-utils";
import {
  mergeWeddingBoard,
  pickReceptionProgrammeItem,
  splitProgrammeForGuestSurfaces,
} from "@/lib/invitation/wedding-board";
import type { InvitationDesignConfig } from "@/types/invitation-design";
import type { WeddingBoardProgrammeItem } from "@/lib/invitation/wedding-board";

export type CompanionTheme = {
  colors: InvitationDesignConfig["colors"];
  fonts: NonNullable<InvitationDesignConfig["fonts"]>;
  layout: string;
  backgroundImageUrl: string | null;
  programmeItems: WeddingBoardProgrammeItem[];
  /** Dining copy lifted from the wedding-board menu item, shown after admit. */
  menuBody: string;
  /** Reception programme row when the host labeled one; used for the arrival clock. */
  receptionItem: WeddingBoardProgrammeItem | null;
  /** Host-authored fallback when a guest link has no display name. */
  greetingFallbackName: string | null;
  accentWash: string;
  paperWash: string;
};

const FALLBACK_COLORS: InvitationDesignConfig["colors"] = {
  primary: "#3A2A2E",
  secondary: "#C7A35A",
  accent: "#D99A93",
  background: "#FBF6EF",
  text: "#3A2A2E",
};

const FALLBACK_FONTS: NonNullable<InvitationDesignConfig["fonts"]> = {
  heading: "Playfair Display",
  script: "Great Vibes",
  body: "Cormorant Garamond",
  eyebrow: "Cinzel",
};

function withAlpha(hex: string, alpha: number): string {
  if (typeof hex !== "string") {
    return `rgba(58, 42, 46, ${alpha})`;
  }
  const trimmed = hex.trim();
  // Gradients / rgb() / named colors are valid design tokens. Leave them intact.
  if (!trimmed.startsWith("#")) {
    return trimmed || `rgba(58, 42, 46, ${alpha})`;
  }
  const raw = trimmed.replace("#", "").trim();
  if (raw.length !== 6 && raw.length !== 3) return trimmed;
  const full =
    raw.length === 3
      ? raw
          .split("")
          .map((c) => c + c)
          .join("")
      : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  if ([r, g, b].some((n) => Number.isNaN(n))) return trimmed;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

/**
 * Coalesce invitation color tokens. Object spread of incomplete theme→legacy
 * colors can overwrite FALLBACK_COLORS with explicit `undefined`, which then
 * crashes `withAlpha` via `.replace` on undefined.
 */
function resolveColor(value: unknown, fallback: string): string {
  if (typeof value !== "string") return fallback;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : fallback;
}

function resolveColors(
  partial: Partial<InvitationDesignConfig["colors"]> | null | undefined
): InvitationDesignConfig["colors"] {
  return {
    primary: resolveColor(partial?.primary, FALLBACK_COLORS.primary),
    secondary: resolveColor(partial?.secondary, FALLBACK_COLORS.secondary),
    accent: resolveColor(partial?.accent, FALLBACK_COLORS.accent),
    background: resolveColor(partial?.background, FALLBACK_COLORS.background),
    text: resolveColor(partial?.text, FALLBACK_COLORS.text),
  };
}

function fontStack(name: string | undefined, fallback: string): string {
  const n = (name ?? fallback).trim() || fallback;
  return `"${n}", ui-serif, Georgia, serif`;
}

/**
 * Resolve the live invitation design into companion theme tokens so the
 * post-admission surface always feels like a continuation of the invite.
 */
export function resolveCompanionTheme(invitation: {
  designConfig: unknown;
  template: { slug: string; config: unknown } | null;
  eventCoverImageUrl?: string | null;
}): CompanionTheme {
  const stored = invitation.designConfig as InvitationDesignConfig | null;
  const templateConfig = invitation.template?.config as Partial<InvitationDesignConfig> | null;
  const identitySlug =
    invitation.template?.slug ??
    stored?.layout ??
    templateConfig?.layout ??
    "classic-gold";

  let design: InvitationDesignConfig;
  try {
    const base = getDefaultDesignConfig(identitySlug);
    const merged = mergeDesignConfig(base, {
      ...(templateConfig ?? {}),
      ...(stored ?? {}),
      colors: { ...base.colors, ...templateConfig?.colors, ...stored?.colors },
      fonts: { ...base.fonts, ...templateConfig?.fonts, ...stored?.fonts },
    });
    design = applyCatalogCreativeIdentity(merged, identitySlug);
  } catch {
    design = {
      layout: "classic-gold",
      colors: FALLBACK_COLORS,
      fonts: FALLBACK_FONTS,
    };
  }

  const colors = resolveColors(design.colors);
  if (process.env.NODE_ENV === "development") {
    const raw = design.colors ?? {};
    const missing = (["primary", "secondary", "accent", "background", "text"] as const).filter(
      (key) => typeof raw[key] !== "string" || !String(raw[key]).trim()
    );
    if (missing.length > 0) {
      console.info("[event-companion-theme] coalesced optional color tokens", {
        layout: design.layout,
        missing,
      });
    }
  }
  const fontsRaw = { ...FALLBACK_FONTS, ...design.fonts };
  const fonts = {
    heading:
      typeof fontsRaw.heading === "string" && fontsRaw.heading.trim()
        ? fontsRaw.heading.trim()
        : FALLBACK_FONTS.heading,
    script:
      typeof fontsRaw.script === "string" && fontsRaw.script.trim()
        ? fontsRaw.script.trim()
        : FALLBACK_FONTS.script,
    body:
      typeof fontsRaw.body === "string" && fontsRaw.body.trim()
        ? fontsRaw.body.trim()
        : FALLBACK_FONTS.body,
    eyebrow:
      typeof fontsRaw.eyebrow === "string" && fontsRaw.eyebrow.trim()
        ? fontsRaw.eyebrow.trim()
        : FALLBACK_FONTS.eyebrow,
  };
  const bg = pageBackgroundFromDesign(design);
  const fromDesign = bg.backgroundImageUrl?.trim() || null;
  const fromEvent = invitation.eventCoverImageUrl?.trim() || null;
  const backgroundImageUrl = fromDesign || fromEvent || null;

  const studio = design.studio as
    | { weddingBoard?: unknown; visionBoard?: { programmeItems?: WeddingBoardProgrammeItem[] } }
    | undefined;
  let programmeItems: WeddingBoardProgrammeItem[] = [];
  let menuBody = "";
  let greetingFallbackName: string | null = null;
  let storedReception: WeddingBoardProgrammeItem | null = null;
  try {
    // Wedding-board programme is the studio source of truth for Event Companion
    // (any layout that stores items there, not only Forever Afaris).
    const storedBoard = studio?.weddingBoard as
      | { programmeItems?: WeddingBoardProgrammeItem[]; greetingFallbackName?: string }
      | undefined;
    storedReception = pickReceptionProgrammeItem(storedBoard?.programmeItems);
    const board = mergeWeddingBoard(
      studio?.weddingBoard as Parameters<typeof mergeWeddingBoard>[0]
    );
    const fromBoard = board.programmeItems;
    const source =
      fromBoard.length > 0 ? fromBoard : studio?.visionBoard?.programmeItems ?? [];
    const split = splitProgrammeForGuestSurfaces(source);
    programmeItems = split.scheduleItems;
    menuBody = split.menuBody;
    const storedFallback = storedBoard?.greetingFallbackName?.trim() || "";
    greetingFallbackName = storedFallback.length > 0 ? storedFallback : null;
  } catch {
    programmeItems = [];
    menuBody = "";
    greetingFallbackName = null;
    storedReception = null;
  }

  return {
    colors,
    fonts: {
      heading: fonts.heading,
      script: fonts.script,
      body: fonts.body,
      eyebrow: fonts.eyebrow,
    },
    layout: design.layout,
    backgroundImageUrl,
    programmeItems,
    menuBody,
    receptionItem:
      storedReception ??
      (design.layout === "forever-afaris-wedding"
        ? pickReceptionProgrammeItem(programmeItems)
        : null),
    greetingFallbackName,
    accentWash: withAlpha(colors.secondary, 0.14),
    paperWash: withAlpha(colors.background, 0.82),
  };
}

export function companionFontStyles(fonts: CompanionTheme["fonts"]): {
  heading: string;
  script: string;
  body: string;
  eyebrow: string;
} {
  return {
    heading: fontStack(fonts.heading, "Playfair Display"),
    script: fontStack(fonts.script, "Great Vibes"),
    body: fontStack(fonts.body, "Cormorant Garamond"),
    eyebrow: fontStack(fonts.eyebrow ?? fonts.heading, "Cinzel"),
  };
}
