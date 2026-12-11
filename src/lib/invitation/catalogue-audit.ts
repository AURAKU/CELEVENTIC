/**
 * Metadata audit of the invitation catalogue.
 * This does not inspect rendered pixels and does not claim visual originality.
 */
import { CATALOG_TEMPLATES } from "@/lib/invitation-mvp/catalogue";
import {
  getTemplateCreativeProfile,
  scoreTemplateUniqueness,
} from "@/lib/invitation/template-creative-registry";
import { exclusiveCatalogMusicProfile, catalogueSoundAssignment } from "@/lib/invitation/sound-dna";
import { codeRevisionIsApproved } from "@/lib/invitation/catalogue-revision";
import { musicProfileUrl } from "@/lib/invitation/layout-music-identity";

export type TemplateAuditFlag =
  | "signature-quality"
  | "requires-visual-refinement"
  | "requires-structural-redesign"
  | "requires-functional-improvements"
  | "duplicate-or-near-duplicate"
  | "legacy-compatibility-required";

export interface CatalogueAuditRow {
  slug: string;
  name: string;
  category: string;
  layoutSlug: string;
  concept: string;
  opening: string;
  typography: string;
  motion: string;
  recordingKey: string | null;
  soundStatus: "owner" | "withheld" | "unassigned";
  creativeUniverse: string;
  visualLanguage: string;
  composition: string;
  /** No extracted swatch list exists for the catalogue. */
  measuredPalette: null;
  thumbnailPublished: false;
  motionPreviewPublished: false;
  audioPreviewUrl: string | null;
  provenance: "none";
  codeRevisionApproved: boolean;
  flags: TemplateAuditFlag[];
  note: string;
}

export function buildInvitationCatalogueAudit(): CatalogueAuditRow[] {
  const layoutCounts = new Map<string, number>();
  for (const template of CATALOG_TEMPLATES) {
    layoutCounts.set(template.layoutSlug, (layoutCounts.get(template.layoutSlug) ?? 0) + 1);
  }

  return CATALOG_TEMPLATES.map((template) => {
    const profile = getTemplateCreativeProfile(template.slug);
    const sound = catalogueSoundAssignment(template.slug);
    const ownedMusic = exclusiveCatalogMusicProfile(template.slug);
    const uniqueness = scoreTemplateUniqueness(template.slug);
    const flags: TemplateAuditFlag[] = ["legacy-compatibility-required", "requires-visual-refinement"];
    if ((layoutCounts.get(template.layoutSlug) ?? 0) > 1 || template.slug !== template.layoutSlug) {
      flags.push("duplicate-or-near-duplicate");
    }
    if (sound?.status === "withheld") flags.push("requires-functional-improvements");
    if (uniqueness.overlapping.length > 0) flags.push("requires-structural-redesign");
    return {
      slug: template.slug,
      name: template.name,
      category: template.category,
      layoutSlug: template.layoutSlug,
      concept: profile?.creativeConcept ?? template.creativeBrief?.creativeConcept ?? template.description,
      opening: profile?.openingExperience ?? template.experienceOverrides?.openingExperience ?? "unspecified",
      typography: profile?.typographySystem ?? template.experienceOverrides?.typographyPackId ?? "unspecified",
      motion: profile?.motionProfile ?? template.motionProfileId ?? "unspecified",
      recordingKey: sound?.recordingKey ?? null,
      soundStatus: sound?.status ?? "unassigned",
      creativeUniverse: profile?.creativeUniverse ?? "unspecified",
      visualLanguage: profile?.visualLanguage ?? "unspecified",
      composition: profile?.sceneArchitecture ?? "unspecified",
      measuredPalette: null,
      thumbnailPublished: false,
      motionPreviewPublished: false,
      audioPreviewUrl: ownedMusic ? musicProfileUrl(ownedMusic) : null,
      provenance: "none",
      codeRevisionApproved: codeRevisionIsApproved(template.slug),
      flags: [...new Set(flags)],
      note: "Metadata only. A rendered guest pass was not accepted in this audit, so signature quality is not granted.",
    };
  });
}

export function compareCatalogueTemplates(leftSlug: string, rightSlug: string) {
  const rows = buildInvitationCatalogueAudit();
  const left = rows.find((row) => row.slug === leftSlug) ?? null;
  const right = rows.find((row) => row.slug === rightSlug) ?? null;
  const shared: string[] = [];
  if (left && right) {
    if (left.layoutSlug === right.layoutSlug) shared.push("layout");
    if (left.opening === right.opening) shared.push("opening");
    if (left.typography === right.typography) shared.push("typography");
    if (left.motion === right.motion) shared.push("motion");
    if (left.composition === right.composition) shared.push("composition");
    if (left.visualLanguage === right.visualLanguage) shared.push("visual language");
    if (left.creativeUniverse === right.creativeUniverse) shared.push("creative universe");
    if (left.recordingKey && left.recordingKey === right.recordingKey) shared.push("recording");
  }
  return {
    left,
    right,
    shared,
    automatedGuarantee: false as const,
  };
}
