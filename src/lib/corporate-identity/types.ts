import type { AppLocale } from "@/lib/i18n/constants";

export type LocalizedCorporateText = Record<AppLocale, string>;

export type CorporateProfessionalLink = {
  id: string;
  label: string;
  url: string;
  /** When false, link is stored for admin draft only — never shown publicly or in JSON-LD. */
  verified: boolean;
};

export type CorporateSocialLink = {
  id: string;
  platform: string;
  url: string;
  /** Only verified links may appear in Organization/Person sameAs. */
  verified: boolean;
};

export type CorporateLeadershipProfile = {
  id: string;
  slug: string;
  fullName: string;
  roleTitle: LocalizedCorporateText;
  biography: LocalizedCorporateText;
  portraitMediaUrl: string | null;
  professionalLinks: CorporateProfessionalLink[];
  /** Public leadership page when true (founder may be primary). */
  published: boolean;
  sortOrder: number;
};

export type CorporateIdentityConfirmation = {
  /** Formal legal parent relationship (e.g. AGI ownership) — public claims gated on this. */
  legalRelationshipConfirmed: boolean;
  /** Formal founder / executive appointments — Person schema and titles gated on this. */
  founderAppointmentsConfirmed: boolean;
  legalRelationshipConfirmedAt: string | null;
  founderAppointmentsConfirmedAt: string | null;
  legalRelationshipConfirmedByUserId: string | null;
  founderAppointmentsConfirmedByUserId: string | null;
};

export type CorporateIdentityDocument = {
  version: 1;
  updatedAt: string;
  confirmation: CorporateIdentityConfirmation;
  parentCompany: {
    proposedLegalName: string;
    proposedShortName: string;
    proposedPublicWebsiteUrl: string | null;
  };
  celeventic: {
    mission: LocalizedCorporateText;
    vision: LocalizedCorporateText;
    servicesOverview: LocalizedCorporateText;
    corporateBackground: LocalizedCorporateText;
  };
  pressKit: {
    shortDescription: LocalizedCorporateText;
    longDescription: LocalizedCorporateText;
    /** Upload paths or static brand paths — never hotlink arbitrary URLs as official logos. */
    primaryLogoPath: string;
    iconLogoPath: string;
    mediaContactEmail: string | null;
    brandGuidelinesNote: LocalizedCorporateText;
  };
  founderProfileId: string;
  leadership: CorporateLeadershipProfile[];
  officialSocialLinks: CorporateSocialLink[];
  auditTrail: CorporateAuditEntry[];
};

export type CorporateAuditEntry = {
  at: string;
  userId: string;
  action: string;
  summary: string;
};

export type PublicCorporateIdentity = {
  confirmation: Pick<
    CorporateIdentityConfirmation,
    "legalRelationshipConfirmed" | "founderAppointmentsConfirmed"
  >;
  parentCompany: CorporateIdentityDocument["parentCompany"];
  celeventic: CorporateIdentityDocument["celeventic"];
  pressKit: CorporateIdentityDocument["pressKit"];
  founder: CorporateLeadershipProfile | null;
  leadership: CorporateLeadershipProfile[];
  officialSocialLinks: CorporateSocialLink[];
};