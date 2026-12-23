/**
 * Ticket class design families — coordinated variations within one original template.
 * Class labels and prices always come from campaign configuration; this module only
 * describes approved visual treatments (color, material, typography emphasis).
 */

export type TicketClassKey =
  | "regular"
  | "general_admission"
  | "early_bird"
  | "student"
  | "vip"
  | "vvip"
  | "premium"
  | "front_row"
  | "backstage"
  | "corporate"
  | "custom";

export type ClassVisualTreatment = {
  key: TicketClassKey;
  label: string;
  accent: string;
  surface?: string;
  ink?: string;
  markOverride?: string;
  typographyEmphasis?: "standard" | "bold" | "editorial";
  materialNote: string;
};

export type ClassFamily = {
  templateId: string;
  description: string;
  variations: ClassVisualTreatment[];
};

const STANDARD_CLASSES: Array<Omit<ClassVisualTreatment, "accent" | "materialNote"> & { accent?: string }> = [
  { key: "regular", label: "Regular", typographyEmphasis: "standard" },
  { key: "general_admission", label: "General Admission", typographyEmphasis: "standard" },
  { key: "early_bird", label: "Early Bird", typographyEmphasis: "standard" },
  { key: "student", label: "Student", typographyEmphasis: "standard" },
  { key: "vip", label: "VIP", typographyEmphasis: "bold" },
  { key: "vvip", label: "VVIP", typographyEmphasis: "editorial" },
  { key: "premium", label: "Premium", typographyEmphasis: "bold" },
  { key: "front_row", label: "Front Row", typographyEmphasis: "bold" },
  { key: "backstage", label: "Backstage", typographyEmphasis: "bold" },
  { key: "corporate", label: "Corporate", typographyEmphasis: "standard" },
];

function family(
  templateId: string,
  description: string,
  accents: Partial<Record<TicketClassKey, { accent: string; surface?: string; ink?: string; markOverride?: string; materialNote: string }>>,
): ClassFamily {
  const variations: ClassVisualTreatment[] = STANDARD_CLASSES.map((base) => {
    const override = accents[base.key] ?? accents.regular ?? {
      accent: "#888888",
      materialNote: "Default family accent",
    };
    return {
      key: base.key,
      label: base.label,
      typographyEmphasis: base.typographyEmphasis,
      accent: override.accent,
      surface: override.surface,
      ink: override.ink,
      markOverride: override.markOverride,
      materialNote: override.materialNote,
    };
  });
  return { templateId, description, variations };
}

export const ATELIER_CLASS_FAMILIES: ClassFamily[] = [
  family("atelier-headliner-billboard", "Concert billboard class rail colors", {
    regular: { accent: "#ff5c39", materialNote: "Warm orange rail" },
    vip: { accent: "#f4efe6", surface: "#1a1524", markOverride: "VIP", materialNote: "Ivory rail on night stock" },
    vvip: { accent: "#e8c97a", surface: "#0c0a12", markOverride: "VVIP", materialNote: "Reserved brass rail" },
    backstage: { accent: "#f4f4f5", surface: "#141414", markOverride: "BACKSTAGE", materialNote: "Laminate credential" },
    front_row: { accent: "#ff5c39", markOverride: "FRONT ROW", materialNote: "Emphasized orange" },
  }),
  family("atelier-type-riot", "Type riot ink accents", {
    regular: { accent: "#2d6cff", materialNote: "Bauhaus blue bar" },
    vip: { accent: "#e11d48", markOverride: "VIP", materialNote: "Signal red bar" },
    premium: { accent: "#f5f2ea", surface: "#111111", markOverride: "PREMIUM", materialNote: "Ivory on black" },
  }),
  family("atelier-premiere-strip", "Premiere brass vs silver", {
    regular: { accent: "#c4a574", materialNote: "Brass letterbox" },
    vip: { accent: "#d9d2c6", markOverride: "VIP SCREENING", materialNote: "Silver premiere" },
    corporate: { accent: "#8aa4b8", markOverride: "PRESS", materialNote: "Press pass cool metal" },
  }),
  family("atelier-match-collectible", "Matchday home/away class fields", {
    regular: { accent: "#f6c453", materialNote: "Home gold" },
    vip: { accent: "#0e7a4b", markOverride: "VIP", materialNote: "Club green field" },
    premium: { accent: "#f4f7fb", surface: "#07111c", markOverride: "HOSPITALITY", materialNote: "Hospitality white" },
  }),
  family("atelier-race-lane", "Lane color coding", {
    regular: { accent: "#ff6b2c", materialNote: "Lane orange" },
    vip: { accent: "#49e0ff", markOverride: "PIT", materialNote: "Cyan pit lane" },
    student: { accent: "#8fb4d9", markOverride: "STUDENT", materialNote: "Cool lane" },
  }),
  family("atelier-editorial-vip", "Editorial coral / teal class inks", {
    regular: { accent: "#e07a5f", materialNote: "Coral rule" },
    vip: { accent: "#0d3d4a", markOverride: "VIP", materialNote: "Deep teal masthead" },
    vvip: { accent: "#e07a5f", surface: "#0d3d4a", ink: "#f6f1e8", markOverride: "VVIP", materialNote: "Teal panel + coral" },
  }),
  family("atelier-runway-minimal", "Fashion season class marks", {
    regular: { accent: "#161616", materialNote: "Graphite rule" },
    vip: { accent: "#9a8f84", markOverride: "FRONT ROW", materialNote: "Warm taupe" },
    corporate: { accent: "#161616", markOverride: "BUYER", materialNote: "Buyer pass" },
  }),
  family("atelier-ankara-field", "Cultural festival class bands", {
    regular: { accent: "#c45c26", materialNote: "Earth accent" },
    vip: { accent: "#2f5d50", markOverride: "VIP", materialNote: "Indigo-green band" },
    early_bird: { accent: "#f3e6c8", surface: "#1b1630", markOverride: "EARLY", materialNote: "Cream early band" },
  }),
  family("atelier-carnival-ink", "Carnival ink class blocks", {
    regular: { accent: "#ff4d6d", materialNote: "Ink pink" },
    vip: { accent: "#ffd166", markOverride: "VIP", materialNote: "Ink gold" },
    premium: { accent: "#06d6a0", markOverride: "PREMIUM", materialNote: "Ink mint" },
  }),
  family("atelier-delegate-grid", "Conference access classes", {
    regular: { accent: "#0c4a5e", materialNote: "Delegate teal" },
    vip: { accent: "#12343c", markOverride: "SPEAKER", materialNote: "Speaker deep teal" },
    corporate: { accent: "#0c4a5e", markOverride: "SPONSOR", materialNote: "Sponsor badge" },
    student: { accent: "#5a7a88", markOverride: "STUDENT", materialNote: "Student badge" },
  }),
  family("atelier-vinyl-retro", "Retro stub class stamps", {
    regular: { accent: "#b33a3a", materialNote: "Admit red stamp" },
    vip: { accent: "#2c4a6e", markOverride: "VIP", materialNote: "Navy stamp" },
    early_bird: { accent: "#b33a3a", markOverride: "EARLY BIRD", materialNote: "Early red" },
  }),
  family("atelier-gallery-slash", "Gallery admit classes", {
    regular: { accent: "#6b5b95", materialNote: "Gallery violet slash" },
    vip: { accent: "#111111", markOverride: "PATRON", materialNote: "Patron graphite" },
    student: { accent: "#6b5b95", markOverride: "STUDENT", materialNote: "Student violet" },
  }),
];

export function classFamilyFor(templateId: string): ClassFamily | null {
  return ATELIER_CLASS_FAMILIES.find((item) => item.templateId === templateId) ?? null;
}

/** Resolve a visual treatment for a campaign ticket class label (best-effort match). */
export function resolveClassTreatment(templateId: string, classLabel: string): ClassVisualTreatment | null {
  const family = classFamilyFor(templateId);
  if (!family) return null;
  const needle = classLabel.trim().toLowerCase().replace(/\s+/g, "_");
  return (
    family.variations.find((item) => item.key === needle || item.label.toLowerCase() === classLabel.trim().toLowerCase()) ??
    family.variations.find((item) => item.key === "regular") ??
    null
  );
}
