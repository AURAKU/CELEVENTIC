/**
 * Static public URLs eligible for sitemap.xml.
 * Tokenized, authenticated, and checkout flows are excluded by design.
 */
export type SitemapEntry = {
  path: string;
  changeFrequency: "daily" | "weekly" | "monthly";
  priority: number;
  lastModified?: Date;
};

const WEEKLY = "weekly" as const;
const DAILY = "daily" as const;
const MONTHLY = "monthly" as const;

export function getPublicSitemapEntries(now = new Date()): SitemapEntry[] {
  const paths: Omit<SitemapEntry, "lastModified">[] = [
    { path: "/", changeFrequency: DAILY, priority: 1 },
    { path: "/discover", changeFrequency: DAILY, priority: 0.9 },
    { path: "/invitations", changeFrequency: WEEKLY, priority: 0.9 },
    { path: "/invitations/catalogue", changeFrequency: WEEKLY, priority: 0.85 },
    { path: "/invitations/create/start", changeFrequency: WEEKLY, priority: 0.8 },
    { path: "/tickets/catalogue", changeFrequency: WEEKLY, priority: 0.85 },
    { path: "/templates", changeFrequency: WEEKLY, priority: 0.8 },
    { path: "/pricing", changeFrequency: WEEKLY, priority: 0.75 },
    { path: "/experience", changeFrequency: WEEKLY, priority: 0.7 },
    { path: "/digital-cards", changeFrequency: WEEKLY, priority: 0.8 },
    { path: "/celeyou/shop", changeFrequency: WEEKLY, priority: 0.75 },
    { path: "/celemarket", changeFrequency: WEEKLY, priority: 0.8 },
    { path: "/marketplace", changeFrequency: WEEKLY, priority: 0.75 },
    { path: "/products", changeFrequency: WEEKLY, priority: 0.7 },
    { path: "/guide", changeFrequency: WEEKLY, priority: 0.75 },
    { path: "/guide/how-celeventic-works", changeFrequency: WEEKLY, priority: 0.7 },
    { path: "/legal", changeFrequency: MONTHLY, priority: 0.4 },
    { path: "/legal/about", changeFrequency: MONTHLY, priority: 0.55 },
    { path: "/legal/leadership", changeFrequency: MONTHLY, priority: 0.5 },
    { path: "/legal/leadership/owuraku-afari", changeFrequency: MONTHLY, priority: 0.48 },
    { path: "/legal/press", changeFrequency: MONTHLY, priority: 0.48 },
    { path: "/legal/contact", changeFrequency: MONTHLY, priority: 0.5 },
    { path: "/legal/faq", changeFrequency: WEEKLY, priority: 0.65 },
    { path: "/legal/privacy", changeFrequency: MONTHLY, priority: 0.35 },
    { path: "/legal/terms", changeFrequency: MONTHLY, priority: 0.35 },
    { path: "/legal/cookie", changeFrequency: MONTHLY, priority: 0.3 },
    { path: "/legal/refund", changeFrequency: MONTHLY, priority: 0.3 },
    { path: "/legal/revision-policy", changeFrequency: MONTHLY, priority: 0.3 },
    { path: "/legal/intellectual-property", changeFrequency: MONTHLY, priority: 0.3 },
    { path: "/legal/data-rights", changeFrequency: MONTHLY, priority: 0.3 },
    { path: "/vendor/onboarding", changeFrequency: WEEKLY, priority: 0.55 },
  ];

  for (const product of PRODUCT_SITEMAP_SLUGS) {
    paths.push({
      path: `/products/${product}`,
      changeFrequency: WEEKLY,
      priority: 0.65,
    });
  }

  return paths.map((entry) => ({ ...entry, lastModified: now }));
}

export const PRODUCT_SITEMAP_SLUGS = [
  "celeyou",
  "celemarket",
  "celepay",
  "celeme",
  "celepocket",
  "celefind",
  "celepalm",
  "eventos",
  "studio",
  "memory-vault",
] as const;