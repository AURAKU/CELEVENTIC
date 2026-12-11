/**
 * Publication gate for a catalogue template revision.
 * Automated checks assist review. They do not prove that a thumbnail matches
 * the guest experience or that two designs are creatively original.
 */
import { CATALOG_TEMPLATES } from "@/lib/invitation-mvp/catalogue";
import { canPublishTemplateCreative } from "@/lib/invitation/template-creative-registry";
import { catalogueSoundAssignment } from "@/lib/invitation/sound-dna";
import { assessThumbnailFidelity } from "@/lib/invitation/thumbnail-fidelity";

export interface PublicationGateResult {
  slug: string;
  /** True only when no automated blocker remains. Human review is still required. */
  ok: boolean;
  blockers: string[];
  reviewRequired: string[];
  automatedOriginalityGuarantee: false;
  automatedFidelityGuarantee: false;
}

export function evaluateCataloguePublication(slug: string): PublicationGateResult {
  const creative = canPublishTemplateCreative(slug);
  const sound = catalogueSoundAssignment(slug);
  const blockers: string[] = [];
  if (!creative.ok) blockers.push(...creative.reasons);
  if (sound?.status === "withheld") blockers.push(sound.reason);
  const fidelity = assessThumbnailFidelity(slug);
  if (fidelity.openingId && !fidelity.openingRegistered) {
    blockers.push(`Opening "${fidelity.openingId}" is not a guest experience the renderer can play.`);
  }
  return {
    slug,
    ok: blockers.length === 0,
    blockers,
    reviewRequired: [
      "Compare the thumbnail, opening, guest invitation, and Studio draft side by side before publication.",
    ],
    automatedOriginalityGuarantee: false,
    automatedFidelityGuarantee: false,
  };
}

/** Existing code-defined catalogue rows stay editable. A new slug needs a clean gate and a human confirmation. */
export function allowNewCatalogueActivation(slug: string, humanReviewConfirmed: boolean) {
  if (CATALOG_TEMPLATES.some((template) => template.slug === slug)) {
    return { ok: true, blockers: [] as string[] };
  }
  const gate = evaluateCataloguePublication(slug);
  const blockers = [...gate.blockers];
  if (!humanReviewConfirmed) blockers.push(...gate.reviewRequired);
  return { ok: blockers.length === 0, blockers };
}

export class CataloguePublicationBlockedError extends Error {
  readonly blockers: string[];

  constructor(blockers: string[]) {
    super("Publication blocked");
    this.name = "CataloguePublicationBlockedError";
    this.blockers = blockers;
  }
}
