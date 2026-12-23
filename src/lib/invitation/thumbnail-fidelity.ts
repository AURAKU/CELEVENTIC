/**
 * Checks that a catalogue opening name is one the guest renderer actually knows.
 * This does not compare pixels and does not prove a thumbnail matches the invitation.
 */
import { OPENING_EXPERIENCES } from "@/lib/experience/opening-experiences";
import { getTemplateCreativeProfile } from "@/lib/invitation/template-creative-registry";

export interface ThumbnailFidelityReport {
  slug: string;
  openingId: string | null;
  openingRegistered: boolean;
  automatedFidelityGuarantee: false;
}

export function assessThumbnailFidelity(slug: string): ThumbnailFidelityReport {
  const profile = getTemplateCreativeProfile(slug);
  const openingId = profile?.openingExperience?.trim() || null;
  const openingRegistered =
    !openingId ||
    openingId === "none" ||
    OPENING_EXPERIENCES.some((entry) => entry.id === openingId);
  return {
    slug,
    openingId,
    openingRegistered,
    automatedFidelityGuarantee: false,
  };
}
