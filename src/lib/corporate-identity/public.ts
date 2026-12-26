import type { AppLocale } from "@/lib/i18n/constants";
import { pickLocalized } from "@/lib/i18n/pick-localized";
import { getCorporateIdentityStore } from "@/lib/corporate-identity/store";
import type {
  CorporateLeadershipProfile,
  PublicCorporateIdentity,
} from "@/lib/corporate-identity/types";

export function getCorporateIdentityDocument() {
  return getCorporateIdentityStore().read();
}

function scrubProfile(profile: CorporateLeadershipProfile): CorporateLeadershipProfile {
  return {
    ...profile,
    professionalLinks: profile.professionalLinks.filter((l) => l.verified),
  };
}

export function toPublicCorporateIdentity(doc = getCorporateIdentityDocument()): PublicCorporateIdentity {
  const published = doc.leadership
    .filter((p) => p.published)
    .map(scrubProfile)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const founder =
    published.find((p) => p.id === doc.founderProfileId) ??
  published.find((p) => p.slug === "owuraku-afari") ??
    null;

  return {
    confirmation: {
      legalRelationshipConfirmed: doc.confirmation.legalRelationshipConfirmed,
      founderAppointmentsConfirmed: doc.confirmation.founderAppointmentsConfirmed,
    },
    parentCompany: doc.parentCompany,
    celeventic: doc.celeventic,
    pressKit: doc.pressKit,
    founder,
    leadership: published,
    officialSocialLinks: doc.officialSocialLinks.filter((l) => l.verified),
  };
}

export function getPublicLeadershipBySlug(slug: string) {
  const pub = toPublicCorporateIdentity();
  return pub.leadership.find((p) => p.slug === slug) ?? null;
}

export function localizedCorporate(
  bundle: { en: string; fr: string; zh: string },
  locale: AppLocale
): string {
  return pickLocalized(locale, bundle, bundle.en);
}

export type FooterAttributionMode = "none" | "independent" | "parent_confirmed";

/** Honest footer line — never asserts AGI ownership unless legally confirmed in admin. */
export function resolveFooterAttribution(
  pub = toPublicCorporateIdentity()
): { mode: FooterAttributionMode; parentShortName?: string; parentLegalName?: string } {
  if (pub.confirmation.legalRelationshipConfirmed) {
    return {
      mode: "parent_confirmed",
      parentShortName: pub.parentCompany.proposedShortName,
      parentLegalName: pub.parentCompany.proposedLegalName,
    };
  }
  return { mode: "independent" };
}