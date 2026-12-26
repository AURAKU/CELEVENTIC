/**
 * Landing footer link architecture (public marketing shell).
 * Routes align with product-boundaries and shell-catalog — no duplicate product tiles.
 */

import {
  CELEFIND_CUSTOMER_PATH,
  CELEMARKET_CUSTOMER_PATH,
  CELEME_CUSTOMER_PATH,
  CELEPALM_CUSTOMER_PATH,
  CELEPAY_CUSTOMER_PATH,
  CELEPOCKET_CUSTOMER_PATH,
} from "@/lib/ecosystem/product-boundaries";

export type FooterCatalogEntry = {
  labelKey: string;
  href: string;
};

/** Ecosystem products & services — public explore paths where available. */
export const FOOTER_PRODUCT_LINKS: readonly FooterCatalogEntry[] = [
  { labelKey: "landing.pill_cards", href: "/digital-cards" },
  { labelKey: "landing.eco_celepalm", href: CELEPALM_CUSTOMER_PATH },
  { labelKey: "landing.eco_celepay", href: CELEPAY_CUSTOMER_PATH },
  { labelKey: "landing.eco_celeme", href: CELEME_CUSTOMER_PATH },
  { labelKey: "landing.eco_celepocket", href: CELEPOCKET_CUSTOMER_PATH },
  { labelKey: "landing.pill_marketplace", href: CELEMARKET_CUSTOMER_PATH },
  { labelKey: "footer.link_eventos", href: "/invitations" },
  { labelKey: "landing.eco_celefind", href: CELEFIND_CUSTOMER_PATH },
  { labelKey: "landing.eco_celerewards", href: "/dashboard/celerewards" },
] as const;

/** Audience entry points — real public or onboarding routes only. */
export const FOOTER_SOLUTION_LINKS: readonly FooterCatalogEntry[] = [
  { labelKey: "footer.solution_organizers", href: "/guide/how-celeventic-works" },
  { labelKey: "footer.solution_guests", href: "/discover" },
  { labelKey: "footer.solution_merchants", href: "/dashboard/vendor-portal/signup" },
  { labelKey: "footer.solution_venues", href: "/venues" },
] as const;

/** Company & support — admin-safe public pages. */
export const FOOTER_COMPANY_LINKS: readonly FooterCatalogEntry[] = [
  { labelKey: "footer.about", href: "/legal/about" },
  { labelKey: "corporate.nav_leadership", href: "/legal/leadership" },
  { labelKey: "corporate.nav_press", href: "/legal/press" },
  { labelKey: "landing.eco_guide", href: "/guide" },
  { labelKey: "footer.contact", href: "/legal/contact" },
  { labelKey: "footer.faq", href: "/legal/faq" },
] as const;