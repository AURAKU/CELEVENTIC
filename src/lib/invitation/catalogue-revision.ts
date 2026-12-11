/**
 * Creative approval is bound to one revision fingerprint.
 * The committed snapshot records the catalogue revision that was already public.
 * A thumbnail, composition, opening, typography, motion, or soundtrack change
 * produces a different fingerprint and cannot be activated until it is reviewed.
 */
import { createHash } from "node:crypto";
import approvedRevisions from "@/lib/invitation/catalogue-revision-approvals.json";
import { CATALOG_TEMPLATES, getCatalogTemplate } from "@/lib/invitation-mvp/catalogue";
import { getTemplateCreativeProfile } from "@/lib/invitation/template-creative-registry";
import { catalogueSoundAssignment } from "@/lib/invitation/sound-dna";
import {
  CataloguePublicationBlockedError,
  evaluateCataloguePublication,
} from "@/lib/invitation/publication-gate";

export interface CatalogueRevisionFields {
  slug: string;
  layoutSlug?: string | null;
  previewImageUrl?: string | null;
  previewVideoUrl?: string | null;
  backgroundImageUrl?: string | null;
  motionReferenceUrl?: string | null;
  motionProfileId?: string | null;
  defaultMusicTrackId?: string | null;
}

const sessionApprovals = new Map<string, Set<string>>();

function text(value: string | null | undefined): string {
  return value?.trim() ?? "";
}

export function catalogueRevisionFingerprint(input: CatalogueRevisionFields): string {
  const template = getCatalogTemplate(input.slug);
  const profile = getTemplateCreativeProfile(input.slug);
  const sound = catalogueSoundAssignment(input.slug);
  const codeMotion = template?.motionProfileId ?? "";
  const motionOverride = text(input.motionProfileId);
  const motion =
    motionOverride && motionOverride !== codeMotion
      ? motionOverride
      : text(profile?.motionProfile || codeMotion);
  const trackOverride = text(input.defaultMusicTrackId);
  const material = {
    slug: input.slug,
    layoutSlug: text(input.layoutSlug ?? template?.layoutSlug),
    opening: text(profile?.openingExperience),
    typography: text(profile?.typographySystem),
    composition: text(profile?.sceneArchitecture),
    visualLanguage: text(profile?.visualLanguage),
    motion,
    soundtrack: trackOverride || (sound?.status === "owner" ? sound.recordingKey : ""),
    previewImageUrl: text(input.previewImageUrl),
    previewVideoUrl: text(input.previewVideoUrl),
    backgroundImageUrl: text(input.backgroundImageUrl),
    motionReferenceUrl: text(input.motionReferenceUrl),
  };
  return createHash("sha256").update(JSON.stringify(material)).digest("hex");
}

export function recordCatalogueRevisionApproval(slug: string, fingerprint: string) {
  const approved = sessionApprovals.get(slug) ?? new Set<string>();
  approved.add(fingerprint);
  sessionApprovals.set(slug, approved);
}

export function publicActivationDecision(
  slug: string,
  fingerprint: string,
  humanReviewConfirmed: boolean
): { ok: boolean; blockers: string[]; retained: boolean } {
  const recorded = (approvedRevisions as Record<string, string>)[slug];
  if (recorded && recorded === fingerprint) return { ok: true, blockers: [], retained: true };
  if (sessionApprovals.get(slug)?.has(fingerprint)) return { ok: true, blockers: [], retained: true };
  const creative = evaluateCataloguePublication(slug);
  const blockers = [...creative.blockers];
  if (!humanReviewConfirmed) {
    blockers.push(...creative.reviewRequired);
    blockers.push(
      "This revision is not an approved catalogue revision. A change to the thumbnail, composition, opening, typography, motion, or soundtrack needs review before it can be public."
    );
  }
  return { ok: blockers.length === 0, blockers, retained: false };
}

export function assertPublicCatalogueRevision(
  slug: string,
  fields: CatalogueRevisionFields,
  humanReviewConfirmed: boolean
): { fingerprint: string; retained: boolean } {
  const fingerprint = catalogueRevisionFingerprint(fields);
  const decision = publicActivationDecision(slug, fingerprint, humanReviewConfirmed);
  if (!decision.ok) throw new CataloguePublicationBlockedError(decision.blockers);
  if (!decision.retained) recordCatalogueRevisionApproval(slug, fingerprint);
  return { fingerprint, retained: decision.retained };
}

export function codeRevisionIsApproved(slug: string): boolean {
  if (!CATALOG_TEMPLATES.some((template) => template.slug === slug)) return false;
  const fingerprint = catalogueRevisionFingerprint({ slug });
  return (approvedRevisions as Record<string, string>)[slug] === fingerprint;
}
