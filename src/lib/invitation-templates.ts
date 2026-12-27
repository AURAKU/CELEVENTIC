import type { InvitationDesignConfig, InvitationLayoutSlug, MediaType } from "@/types/invitation-design";
import { CINEMATIC_THEMES, CINEMATIC_LAYOUT_SLUGS } from "@/lib/invitation/cinematic-themes";
import { enrichDesignWithExperienceDNA } from "@/lib/experience/experience-engine-v2";
import { CATALOG_TEMPLATES, getCatalogTemplate, isCatalogTemplatePubliclyListed, type BrowseCatalogOptions } from "@/lib/invitation-mvp/catalogue";
import { getInvitationTheme } from "@/lib/invitation-theme/theme-registry";
import { applyThemeToDesign } from "@/lib/invitation-theme/theme-compat";
import {
  getCreativeExperienceOverrides,
  getCreativeButtonFamily,
} from "@/lib/invitation/template-creative-registry";
import { DEFAULT_WEDDING_BOARD } from "@/lib/invitation/wedding-board";
import { EVENT_TIME_ZONE } from "@/lib/constants";
import {
  FEMMORA_CATALOG_SLUG,
  FEMMORA_HOUSE_DEFAULTS,
  LUXURY_FASHION_LAYOUT_SLUG,
} from "@/lib/experience/luxury-fashion/femmora-preset";
import { LUXURY_FASHION_HOUSE_DEFAULTS, mergeFashionHouse } from "@/lib/experience/luxury-fashion/house-defaults";
import { aureliaFamilyDefaults, isAureliaEditorialLayout, mergeAureliaWedding } from "@/lib/experience/aurelia-editorial";

export interface InvitationTemplatePreset {
  slug: InvitationLayoutSlug;
  name: string;
  description: string;
  category: string;
  preview: {
    gradient: string;
    accent: string;
  };
  config: InvitationDesignConfig;
}

export const INVITATION_TEMPLATE_PRESETS: InvitationTemplatePreset[] = [
  {
    slug: "classic-gold",
    name: "Gilded Opulence",
    description: "Ivory card with hand finished gold frame and serif vows",
    category: "wedding",
    preview: { gradient: "from-stone-100 to-white", accent: "#B89E67" },
    config: {
      layout: "classic-gold",
      colors: { primary: "#1a1a1a", secondary: "#B89E67", accent: "#D4AF37", background: "#FFFFFF", text: "#333333" },
      fonts: { heading: "Playfair Display", script: "Cormorant Garamond", body: "Inter" },
      animation: "fade",
      ornament: "gold-frame",
      introText: "together with their families",
    },
  },
  {
    slug: "arch-green",
    name: "Vine Cathedral",
    description: "Forest arch illustration with cream calligraphy on emerald",
    category: "wedding",
    preview: { gradient: "from-emerald-900 to-emerald-950", accent: "#F5F0E6" },
    config: {
      layout: "arch-green",
      colors: { primary: "#F5F0E6", secondary: "#1B3022", accent: "#C9B896", background: "#1B3022", text: "#F5F0E6" },
      fonts: { heading: "Cinzel", script: "Great Vibes", body: "Cormorant Garamond" },
      animation: "fade",
      ornament: "vine",
      introText: "request the pleasure of your company",
    },
  },
  {
    slug: "rustic-lace",
    name: "Timber & Lace",
    description: "Full bleed photo under ornate lace with warm wood tones",
    category: "wedding",
    preview: { gradient: "from-amber-900 to-amber-950", accent: "#FFFFFF" },
    config: {
      layout: "rustic-lace",
      colors: { primary: "#FFFFFF", secondary: "#3D2314", accent: "#F8F4EF", background: "#3D2314", text: "#FFFFFF" },
      fonts: { heading: "Playfair Display", script: "Great Vibes", body: "Cormorant Garamond" },
      animation: "parallax",
      ornament: "lace",
      introText: "together with our parents, we invite you to share in our happiness",
    },
  },
  {
    slug: "boho-hexagon",
    name: "Hexagon Reverie",
    description: "Soft florals inside a floating gold hexagon frame",
    category: "wedding",
    preview: { gradient: "from-rose-50 to-amber-50", accent: "#B89E67" },
    config: {
      layout: "boho-hexagon",
      colors: { primary: "#4A4A4A", secondary: "#B89E67", accent: "#D4A5A5", background: "#F9F7F2", text: "#4A4A4A" },
      fonts: { heading: "Great Vibes", script: "Great Vibes", body: "Cormorant Garamond" },
      animation: "ken-burns",
      ornament: "hexagon",
      introText: "join us for the wedding of",
    },
  },
  {
    slug: "luxury-rings",
    name: "Onyx & Gold Vows",
    description: "High contrast black stage with interlocking rings spotlight",
    category: "wedding",
    preview: { gradient: "from-neutral-900 to-black", accent: "#D4AF37" },
    config: {
      layout: "luxury-rings",
      colors: { primary: "#FFFFFF", secondary: "#D4AF37", accent: "#C9A227", background: "#0a0a0a", text: "#F5F5F5" },
      fonts: { heading: "Cinzel", script: "Great Vibes", body: "Inter" },
      animation: "fade",
      ornament: "gold-frame",
      introText: "invite you to share this magical moment",
    },
  },
  {
    slug: "custom-media",
    name: "Your Canvas",
    description: "Upload your image, PDF, or video. Framed cinematically",
    category: "custom",
    preview: { gradient: "from-teal-600 to-teal-800", accent: "#FFFFFF" },
    config: {
      layout: "custom-media",
      colors: { primary: "#0D9488", secondary: "#D4AF37", accent: "#14B8A6", background: "#F0FDFA", text: "#134E4A" },
      fonts: { heading: "Playfair Display", script: "Great Vibes", body: "Inter" },
      animation: "ken-burns",
      ornament: "floral",
      buildMode: "inspired",
      introText: "you are cordially invited",
    },
  },
  {
    slug: "passport-luxe",
    name: "Stamped Romance",
    description: "Passport booklet reveal with visa stamps for destination love",
    category: "wedding",
    preview: { gradient: "from-teal-900 to-slate-900", accent: "#D4A63A" },
    config: {
      layout: "passport-luxe",
      colors: { primary: "#0F172A", secondary: "#D4A63A", accent: "#0B8A83", background: "#F8FAFC", text: "#1e293b" },
      fonts: { heading: "Cinzel", script: "Cormorant Garamond", body: "Inter" },
      animation: "fade",
      ornament: "gold-frame",
      introText: "Official invitation",
      studio: { revealMode: "passport", buttonStyle: "gold", fullScreen: true },
    },
  },
  {
    slug: "glass-acrylic",
    name: "Frostlight Dreamscape",
    description: "Frosted acrylic layers with luminous depth",
    category: "wedding",
    preview: { gradient: "from-sky-900 to-teal-800", accent: "#7dd3fc" },
    config: {
      layout: "glass-acrylic",
      colors: { primary: "#f8fafc", secondary: "#7dd3fc", accent: "#38bdf8", background: "rgba(255,255,255,0.08)", text: "#f1f5f9" },
      fonts: { heading: "Inter", script: "Great Vibes", body: "Inter" },
      animation: "ken-burns",
      ornament: "none",
      introText: "You are invited",
      studio: { revealMode: "glass", buttonStyle: "glass", fullScreen: true },
    },
  },
  {
    slug: "floral-garden",
    name: "Secret Garden",
    description: "Botanical borders with blush typography and petal motion",
    category: "wedding",
    preview: { gradient: "from-rose-100 to-pink-50", accent: "#be185d" },
    config: {
      layout: "floral-garden",
      colors: { primary: "#881337", secondary: "#be185d", accent: "#fda4af", background: "#fff1f2", text: "#4c0519" },
      fonts: { heading: "Great Vibes", script: "Great Vibes", body: "Cormorant Garamond" },
      animation: "fade",
      ornament: "floral",
      introText: "Together with their families",
      studio: { revealMode: "scratch", buttonStyle: "pill", fullScreen: true },
    },
  },
  {
    slug: "traditional-marriage-ceremony",
    name: "Peach Silk Ribbon",
    description: "Peach floral vision board invite with ribbon art, live QR, RSVP, seating and ceremony music",
    category: "wedding",
    preview: { gradient: "from-rose-100 via-orange-50 to-amber-100", accent: "#8B6914" },
    config: {
      layout: "traditional-marriage-ceremony",
      colors: {
        primary: "#5C3D2E",
        secondary: "#8B6914",
        accent: "#C4A484",
        background: "#FDF1EC",
        text: "#1a1a1a",
      },
      fonts: { heading: "Cinzel", script: "Great Vibes", body: "Cormorant Garamond" },
      animation: "fade",
      ornament: "floral",
      introText: "",
      media: [
        {
          url: "/templates/traditional-marriage-ceremony.png",
          type: "image",
          role: "background",
          name: "Peach Silk Ribbon art",
        },
        {
          url: "/templates/traditional-marriage-ceremony.png",
          type: "image",
          role: "hero",
          name: "Peach Silk Ribbon art",
        },
      ],
      studio: {
        revealMode: "envelope",
        /** Editorial underline, never magenta ribbon cut-corners on this template */
        buttonStyle: "editorial-underline",
        fullScreen: true,
        headingSize: 28,
        bodySize: 12,
        scriptSize: 28,
        rsvpLabel: "R.S.V.P",
        visionBoard: {
          eyebrow: "TRADITIONAL",
          scriptTitle: "Marriage Ceremony",
          familyInvite:
            "THE AFARI AND OPOKU FAMILIES HUMBLY INVITE YOU TO WITNESS THE TRADITIONAL MARRIAGE CEREMONY BETWEEN THEIR SON AND DAUGHTER",
          coupleName1: "JEFFERY OWURAKU AFARI",
          coupleName2: "FRANCISCA CHELSY SERWAAH OPOKU",
          sealInitials: "C | J",
          weekday: "THURSDAY",
          monthLabel: "AUGUST",
          dayNumber: "13",
          timeLabel: "10:00AM",
          dressCodeLine:
            "DRESS CODE: EMBRACE THE OCCASION WITH AN ELEGANT TRADITIONAL / AFRICAN WEAR",
          sentiment: "Your Presence Will Be Deeply Appreciated!",
          locationCta: "CLICK HERE FOR LOCATION",
          rsvpHeading: "R.S.V.P",
          rsvpContacts: [
            { name: "MAAME YEBOAH", phone: "0242651828" },
            { name: "MABEL OPOKU", phone: "0544956617" },
          ],
          hashtag: "#TheForeverAfaris",
          showArtBackdrop: true,
          liveTypography: false,
        },
      },
    },
  },
  {
    slug: "forever-afaris-wedding",
    name: "The Aurora",
    description:
      "Luxury cinematic wedding invite. Blush floral envelope, champagne wax seal, golden gate reveal, live countdown, RSVP & maps",
    category: "wedding",
    preview: { gradient: "from-rose-100 via-orange-50 to-amber-50", accent: "#C7A35A" },
    config: {
      layout: "forever-afaris-wedding",
      colors: {
        primary: "#3A2A2E",
        secondary: "#C7A35A",
        accent: "#D99A93",
        background: "#FBF6EF",
        text: "#3A2A2E",
      },
      fonts: { heading: "Cinzel", script: "Great Vibes", body: "Cormorant Garamond" },
      animation: "fade",
      ornament: "floral",
      introText: "",
      studio: {
        // The Blush Gate ceremony (envelope → wax seal → gate) runs in the
        // shared reveal pipeline, so the invitation body never repeats it.
        // Announcement phrase lives once on weddingBoard.eyebrow, not introText.
        revealMode: "envelope",
        buttonStyle: "wax-seal",
        fullScreen: true,
        headingSize: 26,
        bodySize: 13,
        scriptSize: 30,
        rsvpLabel: "R.S.V.P",
        weddingBoard: DEFAULT_WEDDING_BOARD,
      },
    },
  },
  ...CINEMATIC_LAYOUT_SLUGS.map((slug) => {
    const t = CINEMATIC_THEMES[slug];
    return {
      slug,
      name: t.name,
      description: t.tagline,
      category: t.category.toLowerCase(),
      preview: { gradient: t.previewGradient, accent: t.config.colors.secondary },
      config: t.config,
    } satisfies InvitationTemplatePreset;
  }),
  {
    slug: "luxury-fashion-flagship",
    name: "Luxury Fashion Flagship",
    description:
      "Silk unveil into a boutique portal, store film and editorial lookbook for a retail opening",
    category: "corporate",
    preview: { gradient: "from-stone-100 via-amber-50 to-stone-200", accent: "#C4A574" },
    config: {
      layout: "luxury-fashion-flagship",
      colors: {
        primary: "#2C211C",
        secondary: "#C4A574",
        accent: "#9A7A48",
        background: "#FBF7F0",
        text: "#2C211C",
      },
      fonts: { heading: "Marcellus", script: "EB Garamond", body: "EB Garamond", eyebrow: "Marcellus", presetId: "editorial-vow" },
      animation: "fade",
      ornament: "gold-frame",
      introText: "SOFT OPENING",
      studio: {
        revealMode: "envelope",
        buttonStyle: "editorial-underline",
        fullScreen: true,
        headingSize: 28,
        bodySize: 15,
        scriptSize: 22,
      },
    },
  },
  {
    slug: "aurelia-editorial-wedding",
    name: "Aurelia Editorial Wedding",
    description:
      "Ivory editorial wedding. Tap the veil to open two ceremony days, dress palettes, RSVP and maps",
    category: "wedding",
    preview: { gradient: "from-stone-50 via-amber-50 to-orange-50", accent: "#B69A63" },
    config: {
      layout: "aurelia-editorial-wedding",
      colors: {
        primary: "#3B2A25",
        secondary: "#B69A63",
        accent: "#B65A37",
        background: "#F8F4EA",
        text: "#3B2A25",
      },
      fonts: {
        heading: "Cinzel",
        script: "Great Vibes",
        body: "Cormorant Garamond",
        eyebrow: "Cinzel",
      },
      animation: "fade",
      ornament: "gold-frame",
      introText: "Together with their families",
      studio: {
        revealMode: "none",
        buttonStyle: "pearl",
        fullScreen: true,
        headingSize: 26,
        bodySize: 15,
        scriptSize: 28,
      },
    },
  },
  {
    slug: "ix3-editorial-wedding",
    name: "Experience 3.0 · Editorial Wedding",
    description:
      "Ivory editorial wedding reference with monogram opening, personalized welcome, RSVP and directions",
    category: "wedding",
    preview: { gradient: "from-stone-100 via-amber-50 to-stone-50", accent: "#8a6a3d" },
    config: {
      layout: "ix3-editorial-wedding",
      layoutVersion: 1,
      colors: {
        primary: "#1c1917",
        secondary: "#8a6a3d",
        accent: "#8a6a3d",
        background: "#f7f2ea",
        text: "#1c1917",
      },
      fonts: {
        heading: "Playfair Display",
        script: "Cormorant Garamond",
        body: "Cormorant Garamond",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "gold-frame",
      introText: "A celebration of marriage",
      studio: {
        revealMode: "none",
        buttonStyle: "editorial-underline",
        fullScreen: true,
        headingSize: 28,
        bodySize: 16,
        scriptSize: 24,
      },
    },
  },
  {
    slug: "ix3-brand-launch",
    name: "Experience 3.0 · Premium Brand Launch",
    description:
      "Dark product-launch reference with cinematic open, VIP welcome, RSVP and venue actions",
    category: "corporate",
    preview: { gradient: "from-neutral-950 via-neutral-900 to-black", accent: "#e7e5e4" },
    config: {
      layout: "ix3-brand-launch",
      layoutVersion: 1,
      colors: {
        primary: "#f5f5f4",
        secondary: "#e7e5e4",
        accent: "#e7e5e4",
        background: "#070708",
        text: "#f5f5f4",
      },
      fonts: {
        heading: "Inter",
        script: "Inter",
        body: "Inter",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "Private launch experience",
      studio: {
        revealMode: "none",
        buttonStyle: "minimal-text",
        fullScreen: true,
        headingSize: 26,
        bodySize: 14,
        scriptSize: 18,
      },
    },
  },
  {
    slug: "ix3-memorial",
    name: "Experience 3.0 · Contemporary Memorial",
    description:
      "Quiet memorial reference with portrait opening, tribute copy, attendance and directions",
    category: "funeral",
    preview: { gradient: "from-stone-200 via-stone-100 to-amber-50", accent: "#57534e" },
    config: {
      layout: "ix3-memorial",
      layoutVersion: 1,
      colors: {
        primary: "#292524",
        secondary: "#57534e",
        accent: "#57534e",
        background: "#efeae3",
        text: "#292524",
      },
      fonts: {
        heading: "Cormorant Garamond",
        script: "Cormorant Garamond",
        body: "Cormorant Garamond",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "A service of remembrance",
      studio: {
        revealMode: "none",
        buttonStyle: "pearl",
        fullScreen: true,
        headingSize: 26,
        bodySize: 16,
        scriptSize: 22,
      },
    },
  },
  {
    slug: "ix3-heritage-marriage",
    name: "Experience 3.0 · Heritage Luxury Marriage",
    description: "Warm parchment ceremonial marriage with envelope opening and programme timeline",
    category: "wedding",
    preview: { gradient: "from-amber-100 via-orange-50 to-stone-100", accent: "#9a5b2e" },
    config: {
      layout: "ix3-heritage-marriage",
      layoutVersion: 1,
      colors: {
        primary: "#2a1c14",
        secondary: "#9a5b2e",
        accent: "#9a5b2e",
        background: "#f3ebe1",
        text: "#2a1c14",
      },
      fonts: {
        heading: "Playfair Display",
        script: "Cormorant Garamond",
        body: "Cormorant Garamond",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "gold-frame",
      introText: "In the tradition of our families",
      studio: {
        revealMode: "none",
        buttonStyle: "pearl",
        fullScreen: true,
        headingSize: 28,
        bodySize: 16,
        scriptSize: 24,
      },
    },
  },
  {
    slug: "ix3-birthday-celebration",
    name: "Experience 3.0 · Contemporary Birthday",
    description: "Night celebration birthday with violet palette, countdown and venue actions",
    category: "birthday",
    preview: { gradient: "from-fuchsia-950 via-purple-950 to-black", accent: "#f0a6ff" },
    config: {
      layout: "ix3-birthday-celebration",
      layoutVersion: 1,
      colors: {
        primary: "#f8f0ff",
        secondary: "#f0a6ff",
        accent: "#f0a6ff",
        background: "#12091a",
        text: "#f8f0ff",
      },
      fonts: {
        heading: "Inter",
        script: "Inter",
        body: "Inter",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "You're invited to celebrate",
      studio: {
        revealMode: "none",
        buttonStyle: "minimal-text",
        fullScreen: true,
        headingSize: 28,
        bodySize: 15,
        scriptSize: 20,
      },
    },
  },
  {
    slug: "ix3-corporate-gala",
    name: "Experience 3.0 · Executive Gala",
    description: "Navy and gold executive gala with programme timeline and VIP welcome",
    category: "corporate",
    preview: { gradient: "from-slate-950 via-blue-950 to-black", accent: "#d4af37" },
    config: {
      layout: "ix3-corporate-gala",
      layoutVersion: 1,
      colors: {
        primary: "#eef3ff",
        secondary: "#d4af37",
        accent: "#d4af37",
        background: "#0b1220",
        text: "#eef3ff",
      },
      fonts: {
        heading: "Inter",
        script: "Inter",
        body: "Inter",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "Executive evening",
      studio: {
        revealMode: "none",
        buttonStyle: "minimal-text",
        fullScreen: true,
        headingSize: 24,
        bodySize: 14,
        scriptSize: 18,
      },
    },
  },
  {
    slug: "ix3-concert-night",
    name: "Experience 3.0 · Immersive Concert",
    description: "Stage-forward concert night with cyan accent glow and set timing",
    category: "concert",
    preview: { gradient: "from-black via-slate-950 to-cyan-950", accent: "#22d3ee" },
    config: {
      layout: "ix3-concert-night",
      layoutVersion: 1,
      colors: {
        primary: "#fafafa",
        secondary: "#22d3ee",
        accent: "#22d3ee",
        background: "#050505",
        text: "#fafafa",
      },
      fonts: {
        heading: "Inter",
        script: "Inter",
        body: "Inter",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "Live performance",
      studio: {
        revealMode: "none",
        buttonStyle: "minimal-text",
        fullScreen: true,
        headingSize: 28,
        bodySize: 14,
        scriptSize: 18,
      },
    },
  },
  {
    slug: "ix3-graduation",
    name: "Experience 3.0 · Academic Prestige",
    description: "Commencement invitation with portrait opening and ceremony order",
    category: "private",
    preview: { gradient: "from-stone-100 via-blue-50 to-stone-200", accent: "#1d4ed8" },
    config: {
      layout: "ix3-graduation",
      layoutVersion: 1,
      colors: {
        primary: "#1f2937",
        secondary: "#1d4ed8",
        accent: "#1d4ed8",
        background: "#f4f1ea",
        text: "#1f2937",
      },
      fonts: {
        heading: "Playfair Display",
        script: "Playfair Display",
        body: "Inter",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "Commencement invitation",
      studio: {
        revealMode: "none",
        buttonStyle: "editorial-underline",
        fullScreen: true,
        headingSize: 28,
        bodySize: 15,
        scriptSize: 22,
      },
    },
  },
  {
    slug: "ix3-baby-shower",
    name: "Experience 3.0 · Modern Baby Shower",
    description: "Soft modern shower with rounded surfaces and gentle schedule",
    category: "private",
    preview: { gradient: "from-rose-50 via-stone-50 to-orange-50", accent: "#c49589" },
    config: {
      layout: "ix3-baby-shower",
      layoutVersion: 1,
      colors: {
        primary: "#3f3a36",
        secondary: "#c49589",
        accent: "#c49589",
        background: "#f7f3ef",
        text: "#3f3a36",
      },
      fonts: {
        heading: "Cormorant Garamond",
        script: "Cormorant Garamond",
        body: "Cormorant Garamond",
        eyebrow: "Inter",
      },
      animation: "fade",
      ornament: "none",
      introText: "A soft gathering",
      studio: {
        revealMode: "none",
        buttonStyle: "pearl",
        fullScreen: true,
        headingSize: 28,
        bodySize: 16,
        scriptSize: 24,
      },
    },
  },
];

export function getTemplatePreset(slug: string): InvitationTemplatePreset | undefined {
  const resolved = getCatalogTemplate(slug)?.layoutSlug ?? slug;
  return (
    INVITATION_TEMPLATE_PRESETS.find((t) => t.slug === resolved) ??
    (isAureliaEditorialLayout(resolved)
      ? INVITATION_TEMPLATE_PRESETS.find((t) => t.slug === "aurelia-editorial-wedding")
      : undefined)
  );
}

/** One picker entry per catalogue template. No duplicate layouts or titles */
export function getUniqueTemplatePresets(options?: BrowseCatalogOptions): InvitationTemplatePreset[] {
  // Wave 1 paged templates (themeId set) reuse legacy layout slugs as static
  // fallbacks; keep them out of the legacy preset picker to avoid duplicates.
  // they surface through the catalogue gallery + preview flow instead.
  return CATALOG_TEMPLATES.filter(
    (catalog) => !catalog.themeId && isCatalogTemplatePubliclyListed(catalog, options)
  ).map((catalog) => {
    const preset = getTemplatePreset(catalog.layoutSlug);
    const gradient = catalog.previewGradient.includes("from-")
      ? catalog.previewGradient
      : `from-slate-100 ${catalog.previewGradient}`;
    if (preset) {
      return {
        ...preset,
        slug: catalog.layoutSlug as InvitationLayoutSlug,
        name: catalog.name,
        description: catalog.description,
        category: catalog.category.toLowerCase(),
        preview: { ...preset.preview, gradient },
      };
    }
    return {
      slug: catalog.layoutSlug as InvitationLayoutSlug,
      name: catalog.name,
      description: catalog.description,
      category: catalog.category.toLowerCase(),
      preview: { gradient, accent: "#0B8A83" },
      config: getDefaultDesignConfig(catalog.slug),
    };
  });
}

export function getDefaultDesignConfig(templateSlug?: string): InvitationDesignConfig {
  const catalogRaw = templateSlug ? getCatalogTemplate(templateSlug) : undefined;
  /** Layout engine slug must not inherit the Femmora SKU when no catalogue id is selected. */
  const catalog =
    templateSlug === LUXURY_FASHION_LAYOUT_SLUG && catalogRaw?.slug !== templateSlug
      ? undefined
      : catalogRaw;
  const layoutSlug = catalog?.layoutSlug ?? templateSlug;
  const preset = layoutSlug ? getTemplatePreset(layoutSlug) : INVITATION_TEMPLATE_PRESETS[0];
  const base = preset?.config ?? INVITATION_TEMPLATE_PRESETS[0].config;
  const { experience: _strip, ...baseWithoutStaleExperience } = base;
  const resolvedLayout = (layoutSlug as InvitationLayoutSlug) ?? base.layout;
  const enriched = enrichDesignWithExperienceDNA({
    ...baseWithoutStaleExperience,
    layout: resolvedLayout,
    studio: { fullScreen: true, ...base.studio },
  });

  // Central Creative Registry (SKU) → catalog experienceOverrides → layout DNA
  const registryOverrides = catalog?.slug ? getCreativeExperienceOverrides(catalog.slug) : undefined;
  const catalogOverrides = catalog?.experienceOverrides;
  const mergedOverrides = {
    ...registryOverrides,
    ...catalogOverrides,
  };
  const hasOverrides = Object.values(mergedOverrides).some(Boolean);

  const identityExperience = hasOverrides
    ? ({ ...enriched.experience, ...mergedOverrides } as InvitationDesignConfig["experience"])
    : enriched.experience;

  const registryButton = catalog?.slug ? getCreativeButtonFamily(catalog.slug) : undefined;
  const buttonStyle = (catalog?.buttonStyle ?? registryButton) as
    | NonNullable<InvitationDesignConfig["studio"]>["buttonStyle"]
    | undefined;
  const identityStudio = buttonStyle
    ? { ...enriched.studio, buttonStyle }
    : enriched.studio;
  const fashionHouse =
    layoutSlug === LUXURY_FASHION_LAYOUT_SLUG
      ? mergeFashionHouse(
          catalog?.slug === FEMMORA_CATALOG_SLUG ? FEMMORA_HOUSE_DEFAULTS : LUXURY_FASHION_HOUSE_DEFAULTS,
          identityExperience?.fashionHouse
        )
      : identityExperience?.fashionHouse;
  const aureliaWedding = isAureliaEditorialLayout(layoutSlug)
    ? mergeAureliaWedding(identityExperience?.aureliaWedding, aureliaFamilyDefaults(layoutSlug))
    : identityExperience?.aureliaWedding;
  const identified: InvitationDesignConfig = {
    ...enriched,
    layout: resolvedLayout,
    experience: {
      ...identityExperience,
      ...(fashionHouse ? { fashionHouse } : {}),
      ...(aureliaWedding ? { aureliaWedding } : {}),
      ...(layoutSlug === LUXURY_FASHION_LAYOUT_SLUG
        ? { viralFooterEnabled: identityExperience?.viralFooterEnabled ?? false }
        : {}),
    },
    studio: identityStudio,
  };

  // Studio 2.0: Wave 1 catalog templates (blueprint + token theme) default to
  // the paged viewer; the catalog's motion profile overrides the theme default
  // (free tier is always still).
  const theme = getInvitationTheme(catalog?.themeId);
  if (theme && layoutSlug === LUXURY_FASHION_LAYOUT_SLUG && !catalog?.blueprintId) {
    return applyThemeToDesign(identified, theme);
  }
  if (theme && catalog?.blueprintId) {
    const motionProfileId = catalog.motionProfileId ?? theme.motion.profileId;
    return applyThemeToDesign(
      {
        ...identified,
        blueprintId: catalog.blueprintId,
        experience: { ...identified.experience, hubMode: "paged" },
      },
      {
        ...theme,
        motion: {
          profileId: motionProfileId,
          intensity: motionProfileId === "still" || motionProfileId === "solemn" ? 0 : theme.motion.intensity,
        },
      }
    );
  }
  return identified;
}

export function mergeDesignConfig(
  base: InvitationDesignConfig,
  overrides?: Partial<InvitationDesignConfig>
): InvitationDesignConfig {
  const merged: InvitationDesignConfig = !overrides
    ? base
    : {
        ...base,
        ...overrides,
        colors: { ...base.colors, ...overrides.colors },
        fonts: { ...base.fonts, ...overrides.fonts },
        media: overrides.media ?? base.media,
      };
  // Studio 2.0: hydrate token theme from the registry when only an id is stored,
  // then keep legacy colors/fonts mirrored to the tokens.
  const theme = merged.theme ?? getInvitationTheme(merged.themeId);
  return theme ? applyThemeToDesign(merged, theme) : merged;
}

/**
 * Apply catalog SKU creative identity onto a stored design at render time.
 * Ceremony DNA (intro / reveal / typography pack / etc.) follows the registry
 * unless the host marked experienceCustomized. Colors, fonts, and media stay
 * as stored. No destructive migration.
 */
/**
 * Experience fields that a catalog SKU owns. While a host has not customized
 * the ceremony DNA these follow the registry, which means any Studio control
 * bound to one of them MUST also flip `experienceCustomized`. Otherwise the
 * host's choice is silently reverted on the live guest page.
 */
export const CATALOG_DNA_EXPERIENCE_KEYS = [
  "introVariant",
  "openingExperience",
  "sceneTransition",
  "outroExperience",
  "typographyPackId",
  "slideshowStyle",
  "countdownStyle",
] as const;

/** Same rule, for the `studio` half of the design config. */
export const CATALOG_DNA_STUDIO_KEYS = ["buttonStyle", "revealMode"] as const;

export function applyCatalogCreativeIdentity(
  design: InvitationDesignConfig,
  catalogSlug?: string | null
): InvitationDesignConfig {
  if (!catalogSlug || design.experience?.experienceCustomized) return design;
  const catalogDefaults = getDefaultDesignConfig(catalogSlug);

  const experience = { ...design.experience };
  for (const key of CATALOG_DNA_EXPERIENCE_KEYS) {
    const fromCatalog = catalogDefaults.experience?.[key];
    if (fromCatalog !== undefined) {
      (experience as Record<string, unknown>)[key] = fromCatalog;
    }
  }

  const studio = { ...design.studio };
  for (const key of CATALOG_DNA_STUDIO_KEYS) {
    const fromCatalog = catalogDefaults.studio?.[key];
    if (fromCatalog !== undefined) {
      (studio as Record<string, unknown>)[key] = fromCatalog;
    }
  }

  return { ...design, experience, studio };
}

export function parseCoupleNames(title: string, hostName: string) {
  // Prefer configured partner names (host) over title prefixes like "The Marriage of …".
  const hostParts = hostName
    .split(/\s*[&+]\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (hostParts.length >= 2) {
    return { name1: hostParts[0]!, name2: hostParts[1]! };
  }

  const cleaned = title
    .replace(/the\s+wedding\s+(and\s+reception\s+)?of\s+/i, "")
    .replace(/the\s+marriage\s+(ceremony\s+)?of\s+/i, "")
    .replace(/wedding\s+of\s+/i, "")
    .replace(/marriage\s+of\s+/i, "")
    .trim();
  const match = cleaned.match(/^(.+?)\s*[&+]\s*(.+)$/i);
  if (match) return { name1: match[1]!.trim(), name2: match[2]!.trim() };
  return { name1: cleaned || hostName, name2: "" };
}

/** First letter of the first given name — safe for monograms. */
export function coupleMonogramInitials(name1: string, name2?: string | null): string {
  const initial = (value: string) => {
    const token = value.trim().split(/\s+/)[0] ?? "";
    return (token[0] ?? "").toUpperCase();
  };
  if (name2?.trim()) return `${initial(name1)}${initial(name2)}`;
  return initial(name1) || "C";
}

export function invitationDateLocaleTag(locale?: string) {
  if (locale === "zh") return "zh-CN";
  if (locale === "fr") return "fr-FR";
  return "en";
}

export function formatInvitationDateParts(dateStr: string, locale = "en") {
  const raw = typeof dateStr === "string" ? dateStr.trim() : "";
  // Studio shows "TBD" when the host has not chosen a day. Parsing that
  // placeholder yields "Invalid Date" on every template that shares this helper.
  if (!raw || /^t\.?b\.?d\.?$/i.test(raw) || Number.isNaN(new Date(raw).getTime())) {
    return {
      day: "TBD",
      month: "",
      monthShort: "",
      year: "",
      time: "",
      weekday: "",
      formatted: "TBD",
    };
  }
  const d = new Date(raw);
  const tag = invitationDateLocaleTag(locale);
  const zone = { timeZone: EVENT_TIME_ZONE } as const;
  const hour12 = locale !== "fr" && locale !== "zh";
  // Numeric day/year must stay digits. Some locales append 日/年, and Number("30日") is NaN.
  const numeric = (part: "day" | "year") => {
    const rawValue =
      new Intl.DateTimeFormat("en-GB", { ...zone, [part]: "numeric" })
        .formatToParts(d)
        .find((item) => item.type === part)?.value ?? "";
    const digits = rawValue.replace(/[^\d]/g, "");
    return digits ? Number(digits) : Number.NaN;
  };
  return {
    day: numeric("day"),
    month: d.toLocaleString(tag, { ...zone, month: "long" }),
    monthShort: d.toLocaleString(tag, { ...zone, month: "short" }),
    year: numeric("year"),
    time: d.toLocaleTimeString(tag, { ...zone, hour: "numeric", minute: "2-digit", hour12 }),
    weekday: d.toLocaleString(tag, { ...zone, weekday: "long" }),
    formatted: new Intl.DateTimeFormat(locale === "zh" ? "zh-CN" : locale === "fr" ? "fr-FR" : "en-GH", {
      ...zone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(d),
  };
}

export function suggestLayoutFromUpload(type: MediaType): InvitationLayoutSlug {
  if (type === "video") return "custom-media";
  if (type === "pdf") return "classic-gold";
  return "custom-media";
}
