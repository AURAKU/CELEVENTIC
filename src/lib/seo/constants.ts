import { APP_NAME, COMPANY_FULL_NAME } from "@/lib/constants";
import { CANONICAL_PUBLIC_ORIGIN } from "@/lib/app-url";

/** Founder-approved homepage search identity (EN). Localized overrides use i18n keys where shown on-page. */
export const SEO_SITE_NAME = APP_NAME;

export const SEO_HOME_TITLE =
  "Celeventic – Digital Invitations, Ticketing & Event Management";

export const SEO_HOME_DESCRIPTION =
  "Create stunning digital invitations, sell event tickets, manage RSVPs, seating and smart QR entry. Discover event services and celebrate with Celeventic.";

export const SEO_HOME_H1 =
  "Every Event. Every Celebration. One Intelligent Platform.";

/** Consistent org description for About, JSON-LD, and AI-readable surfaces. */
export const SEO_ORG_DESCRIPTION =
  "Celeventic helps organizers create digital invitations, sell tickets, manage guests and RSVPs, seating, QR admission, vendors, and CeleYou digital identity — one intelligent event platform.";

export const SEO_ORG_LEGAL_NAME = COMPANY_FULL_NAME;

export const SEO_DEFAULT_OG_IMAGE_PATH = "/brand/icon.png";

export const SEO_LOCALE_ALTERNATES = ["en", "fr", "zh"] as const;

export function absoluteCanonical(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${CANONICAL_PUBLIC_ORIGIN}${normalized}`;
}