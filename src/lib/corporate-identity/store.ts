import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { defaultCorporateIdentityDocument } from "@/lib/corporate-identity/defaults";
import type {
  CorporateAuditEntry,
  CorporateIdentityDocument,
  CorporateLeadershipProfile,
  CorporateProfessionalLink,
  CorporateSocialLink,
  LocalizedCorporateText,
} from "@/lib/corporate-identity/types";
import type { AppLocale } from "@/lib/i18n/constants";

const LOCALES: AppLocale[] = ["en", "fr", "zh"];

function defaultFile(): string {
  return path.join(process.cwd(), ".data", "corporate-identity.json");
}

function sanitizeLocalized(raw: unknown, fallback: string): LocalizedCorporateText {
  const base: LocalizedCorporateText = { en: fallback, fr: fallback, zh: fallback };
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return base;
  const o = raw as Record<string, unknown>;
  for (const loc of LOCALES) {
    if (typeof o[loc] === "string") base[loc] = o[loc].slice(0, 12000);
  }
  return base;
}

function sanitizeLink(raw: unknown): CorporateProfessionalLink | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.url !== "string" || !o.url.startsWith("https://")) return null;
  return {
    id: o.id.slice(0, 64),
    label: typeof o.label === "string" ? o.label.slice(0, 120) : "Link",
    url: o.url.slice(0, 500),
    verified: Boolean(o.verified),
  };
}

function sanitizeSocial(raw: unknown): CorporateSocialLink | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.url !== "string" || !o.url.startsWith("https://")) return null;
  return {
    id: o.id.slice(0, 64),
    platform: typeof o.platform === "string" ? o.platform.slice(0, 80) : "Website",
    url: o.url.slice(0, 500),
    verified: Boolean(o.verified),
  };
}

function sanitizeProfile(raw: unknown): CorporateLeadershipProfile | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.slug !== "string" || !/^[a-z0-9-]+$/.test(o.slug)) return null;
  if (typeof o.fullName !== "string" || !o.fullName.trim()) return null;
  const links = Array.isArray(o.professionalLinks)
    ? o.professionalLinks.flatMap((l) => {
        const clean = sanitizeLink(l);
        return clean ? [clean] : [];
      })
    : [];
  return {
    id: o.id.slice(0, 64),
    slug: o.slug.slice(0, 80),
    fullName: o.fullName.slice(0, 120),
    roleTitle: sanitizeLocalized(o.roleTitle, ""),
    biography: sanitizeLocalized(o.biography, ""),
    portraitMediaUrl: typeof o.portraitMediaUrl === "string" ? o.portraitMediaUrl.slice(0, 500) : null,
    professionalLinks: links,
    published: Boolean(o.published),
    sortOrder: typeof o.sortOrder === "number" ? o.sortOrder : 0,
  };
}

function sanitizeAudit(raw: unknown): CorporateAuditEntry | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const o = raw as Record<string, unknown>;
  if (typeof o.at !== "string" || typeof o.userId !== "string") return null;
  return {
    at: o.at,
    userId: o.userId,
    action: typeof o.action === "string" ? o.action.slice(0, 80) : "UPDATE",
    summary: typeof o.summary === "string" ? o.summary.slice(0, 500) : "",
  };
}

export function sanitizeCorporateIdentityDocument(raw: unknown): CorporateIdentityDocument {
  const defaults = defaultCorporateIdentityDocument();
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return defaults;
  const o = raw as Record<string, unknown>;

  const confirmationRaw =
    o.confirmation && typeof o.confirmation === "object" && !Array.isArray(o.confirmation)
      ? (o.confirmation as Record<string, unknown>)
      : {};

  const parentRaw =
    o.parentCompany && typeof o.parentCompany === "object" && !Array.isArray(o.parentCompany)
      ? (o.parentCompany as Record<string, unknown>)
      : {};

  const celeventicRaw =
    o.celeventic && typeof o.celeventic === "object" && !Array.isArray(o.celeventic)
      ? (o.celeventic as Record<string, unknown>)
      : {};

  const pressRaw =
    o.pressKit && typeof o.pressKit === "object" && !Array.isArray(o.pressKit)
      ? (o.pressKit as Record<string, unknown>)
      : {};

  const leadership = Array.isArray(o.leadership)
    ? o.leadership.flatMap((p) => {
        const clean = sanitizeProfile(p);
        return clean ? [clean] : [];
      })
    : defaults.leadership;

  const officialSocialLinks = Array.isArray(o.officialSocialLinks)
    ? o.officialSocialLinks.flatMap((l) => {
        const clean = sanitizeSocial(l);
        return clean ? [clean] : [];
      })
    : [];

  const auditTrail = Array.isArray(o.auditTrail)
    ? o.auditTrail
        .flatMap((a) => {
          const clean = sanitizeAudit(a);
          return clean ? [clean] : [];
        })
        .slice(-80)
    : [];

  return {
    version: 1,
    updatedAt: typeof o.updatedAt === "string" ? o.updatedAt : defaults.updatedAt,
    confirmation: {
      legalRelationshipConfirmed: Boolean(confirmationRaw.legalRelationshipConfirmed),
      founderAppointmentsConfirmed: Boolean(confirmationRaw.founderAppointmentsConfirmed),
      legalRelationshipConfirmedAt:
        typeof confirmationRaw.legalRelationshipConfirmedAt === "string"
          ? confirmationRaw.legalRelationshipConfirmedAt
          : null,
      founderAppointmentsConfirmedAt:
        typeof confirmationRaw.founderAppointmentsConfirmedAt === "string"
          ? confirmationRaw.founderAppointmentsConfirmedAt
          : null,
      legalRelationshipConfirmedByUserId:
        typeof confirmationRaw.legalRelationshipConfirmedByUserId === "string"
          ? confirmationRaw.legalRelationshipConfirmedByUserId
          : null,
      founderAppointmentsConfirmedByUserId:
        typeof confirmationRaw.founderAppointmentsConfirmedByUserId === "string"
          ? confirmationRaw.founderAppointmentsConfirmedByUserId
          : null,
    },
    parentCompany: {
      proposedLegalName:
        typeof parentRaw.proposedLegalName === "string"
          ? parentRaw.proposedLegalName.slice(0, 200)
          : defaults.parentCompany.proposedLegalName,
      proposedShortName:
        typeof parentRaw.proposedShortName === "string"
          ? parentRaw.proposedShortName.slice(0, 40)
          : defaults.parentCompany.proposedShortName,
      proposedPublicWebsiteUrl:
        typeof parentRaw.proposedPublicWebsiteUrl === "string" &&
        parentRaw.proposedPublicWebsiteUrl.startsWith("https://")
          ? parentRaw.proposedPublicWebsiteUrl.slice(0, 500)
          : null,
    },
    celeventic: {
      mission: sanitizeLocalized(celeventicRaw.mission, defaults.celeventic.mission.en),
      vision: sanitizeLocalized(celeventicRaw.vision, defaults.celeventic.vision.en),
      servicesOverview: sanitizeLocalized(
        celeventicRaw.servicesOverview,
        defaults.celeventic.servicesOverview.en
      ),
      corporateBackground: sanitizeLocalized(
        celeventicRaw.corporateBackground,
        defaults.celeventic.corporateBackground.en
      ),
    },
    pressKit: {
      shortDescription: sanitizeLocalized(
        pressRaw.shortDescription,
        defaults.pressKit.shortDescription.en
      ),
      longDescription: sanitizeLocalized(pressRaw.longDescription, defaults.pressKit.longDescription.en),
      primaryLogoPath:
        typeof pressRaw.primaryLogoPath === "string"
          ? pressRaw.primaryLogoPath.slice(0, 300)
          : defaults.pressKit.primaryLogoPath,
      iconLogoPath:
        typeof pressRaw.iconLogoPath === "string"
          ? pressRaw.iconLogoPath.slice(0, 300)
          : defaults.pressKit.iconLogoPath,
      mediaContactEmail:
        typeof pressRaw.mediaContactEmail === "string" && pressRaw.mediaContactEmail.includes("@")
          ? pressRaw.mediaContactEmail.slice(0, 200)
          : null,
      brandGuidelinesNote: sanitizeLocalized(
        pressRaw.brandGuidelinesNote,
        defaults.pressKit.brandGuidelinesNote.en
      ),
    },
    founderProfileId:
      typeof o.founderProfileId === "string" ? o.founderProfileId.slice(0, 64) : defaults.founderProfileId,
    leadership: leadership.length ? leadership : defaults.leadership,
    officialSocialLinks,
    auditTrail,
  };
}

export interface CorporateIdentityStore {
  read(): CorporateIdentityDocument;
  write(doc: CorporateIdentityDocument): void;
}

let cached: CorporateIdentityStore | null = null;

export function getCorporateIdentityStore(): CorporateIdentityStore {
  if (cached) return cached;
  const filePath = process.env.CORPORATE_IDENTITY_FILE || defaultFile();
  mkdirSync(path.dirname(filePath), { recursive: true });
  cached = {
    read() {
      try {
        const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
        return sanitizeCorporateIdentityDocument(parsed);
      } catch {
        const seed = defaultCorporateIdentityDocument();
        writeFileSync(filePath, `${JSON.stringify(seed, null, 2)}\n`, "utf8");
        return seed;
      }
    },
    write(doc) {
      const clean = sanitizeCorporateIdentityDocument(doc);
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
  return cached;
}

export function createMemoryCorporateIdentityStore(seed?: CorporateIdentityDocument): CorporateIdentityStore {
  let doc = seed ?? defaultCorporateIdentityDocument();
  return {
    read: () => doc,
    write(next) {
      doc = sanitizeCorporateIdentityDocument(next);
    },
  };
}

export function setCorporateIdentityStoreForTests(store: CorporateIdentityStore | null) {
  cached = store;
}