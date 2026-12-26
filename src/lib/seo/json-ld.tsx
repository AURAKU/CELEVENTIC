import { SEO_HOME_DESCRIPTION, SEO_ORG_DESCRIPTION, SEO_ORG_LEGAL_NAME, SEO_SITE_NAME, absoluteCanonical } from "@/lib/seo/constants";
import { CANONICAL_PUBLIC_ORIGIN } from "@/lib/app-url";
import type { PublicCorporateIdentity } from "@/lib/corporate-identity/types";

type JsonLdProps = {
  data: Record<string, unknown> | Array<Record<string, unknown>>;
};

export function JsonLd({ data }: JsonLdProps) {
  const payload = Array.isArray(data) ? data : [data];
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(payload.length === 1 ? payload[0] : payload) }}
    />
  );
}

export function organizationJsonLd() {
  return organizationJsonLdFromCorporate();
}

function absoluteBrandUrl(path: string): string {
  if (path.startsWith("http")) return path;
  return `${CANONICAL_PUBLIC_ORIGIN}${path.startsWith("/") ? path : `/${path}`}`;
}

/**
 * Organization schema — parent legalName / sameAs only when admin confirms legal relationship.
 * Verified official social URLs may be listed in sameAs; never invent profiles.
 */
export function organizationJsonLdFromCorporate(identity?: PublicCorporateIdentity | null) {
  const sameAs = identity?.officialSocialLinks.map((l) => l.url).filter((u) => u.startsWith("https://")) ?? [];
  const logoPath = identity?.pressKit.iconLogoPath ?? "/brand/icon.png";

  const org: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: SEO_SITE_NAME,
    url: CANONICAL_PUBLIC_ORIGIN,
    logo: absoluteBrandUrl(logoPath),
    description: SEO_ORG_DESCRIPTION,
    sameAs,
  };

  if (identity?.confirmation.legalRelationshipConfirmed) {
    org.legalName = identity.parentCompany.proposedLegalName || SEO_ORG_LEGAL_NAME;
    if (identity.parentCompany.proposedPublicWebsiteUrl) {
      const parent = {
        "@type": "Organization",
        name: identity.parentCompany.proposedLegalName,
        url: identity.parentCompany.proposedPublicWebsiteUrl,
      };
      org.parentOrganization = parent;
    }
  } else {
    org.legalName = SEO_SITE_NAME;
  }

  return org;
}

/** Person schema for leadership/founder pages — no private fields; jobTitle only when appointments confirmed. */
export function personJsonLd(params: {
  identity: PublicCorporateIdentity;
  profile: {
    fullName: string;
    biographyEn: string;
    portraitUrl?: string | null;
    professionalLinks: { url: string }[];
    profilePath: string;
    roleTitleEn?: string;
  };
}) {
  const { identity, profile } = params;
  const sameAs = profile.professionalLinks.map((l) => l.url).filter((u) => u.startsWith("https://"));

  const person: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.fullName,
    description: profile.biographyEn.slice(0, 5000),
    url: absoluteCanonical(profile.profilePath),
    sameAs,
  };

  if (profile.portraitUrl) {
    person.image = absoluteBrandUrl(profile.portraitUrl);
  }

  if (identity.confirmation.founderAppointmentsConfirmed && profile.roleTitleEn?.trim()) {
    person.jobTitle = profile.roleTitleEn.trim();
  }

  person.worksFor = {
    "@type": "Organization",
    name: SEO_SITE_NAME,
    url: CANONICAL_PUBLIC_ORIGIN,
  };

  return person;
}

export function profilePageJsonLd(params: {
  name: string;
  description: string;
  path: string;
  mainEntity?: Record<string, unknown>;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ProfilePage",
    name: params.name,
    description: params.description,
    url: absoluteCanonical(params.path),
    isPartOf: { "@type": "WebSite", name: SEO_SITE_NAME, url: CANONICAL_PUBLIC_ORIGIN },
    mainEntity: params.mainEntity,
  };
}

export function webSiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: SEO_SITE_NAME,
    url: CANONICAL_PUBLIC_ORIGIN,
    description: SEO_HOME_DESCRIPTION,
    publisher: { "@type": "Organization", name: SEO_SITE_NAME },
  };
}

export function webPageJsonLd(params: { name: string; description: string; path: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "WebPage",
    name: params.name,
    description: params.description,
    url: absoluteCanonical(params.path),
    isPartOf: { "@type": "WebSite", name: SEO_SITE_NAME, url: CANONICAL_PUBLIC_ORIGIN },
  };
}

export function breadcrumbJsonLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteCanonical(item.path),
    })),
  };
}

export function softwareApplicationJsonLd(params: {
  name: string;
  description: string;
  path: string;
  applicationCategory?: string;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: params.name,
    description: params.description,
    url: absoluteCanonical(params.path),
    applicationCategory: params.applicationCategory ?? "BusinessApplication",
    operatingSystem: "Web",
    offers: {
      "@type": "Offer",
      price: "0",
      priceCurrency: "GHS",
      description: "Free account creation; paid invitation packages and ticketing as listed on pricing pages.",
    },
  };
}

export type PublicEventSchemaInput = {
  name: string;
  description?: string | null;
  startDate: string;
  endDate?: string | null;
  url: string;
  locationName?: string | null;
  city?: string | null;
  image?: string | null;
};

/** Event schema from real public fields only — no fabricated attendance or ratings. */
export function eventJsonLd(input: PublicEventSchemaInput) {
  const location =
    input.locationName || input.city
      ? {
          "@type": "Place",
          name: input.locationName ?? input.city ?? undefined,
          address: input.city
            ? { "@type": "PostalAddress", addressLocality: input.city }
            : undefined,
        }
      : undefined;

  return {
    "@context": "https://schema.org",
    "@type": "Event",
    name: input.name,
    description: input.description ?? undefined,
    startDate: input.startDate,
    endDate: input.endDate ?? undefined,
    eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
    eventStatus: "https://schema.org/EventScheduled",
    url: input.url,
    image: input.image ?? undefined,
    location,
    organizer: { "@type": "Organization", name: SEO_SITE_NAME, url: CANONICAL_PUBLIC_ORIGIN },
  };
}