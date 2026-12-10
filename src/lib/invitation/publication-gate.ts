/**
 * Publication gate for a catalogue template revision.
 * Automated checks assist review. They do not prove that a thumbnail matches
 * the guest experience or that two designs are creatively original.
 */
import { canPublishTemplateCreative } from "@/lib/invitation/template-creative-registry";
import { catalogueSoundAssignment } from "@/lib/invitation/sound-dna";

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
