import { CELEVENTIC_GUIDE_CATALOG } from "@/lib/celeventic-guide/catalog";
import type { GuideStoryboard } from "@/lib/celeventic-guide/storyboards";
import type { AppLocale } from "@/lib/i18n/constants";
import { resolveTranslation } from "@/lib/i18n/translate";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const PENDING_BODY =
  "VIDEO PRODUCTION REQUIRED. Ship motion/storyboard steps until a real MP4 exists.";

export type GuestGuideArticleSeed = {
  slug: string;
  title: string;
  summary: string;
  body?: string;
  steps: Array<{ title: string; body: string }>;
};

function seedFromCatalog(entry: {
  slug: string;
  title: string;
  summary: string;
  body?: string;
  steps: Array<{ title: string; body: string }>;
}): GuestGuideArticleSeed {
  return {
    slug: entry.slug,
    title: entry.title,
    summary: entry.summary,
    body: entry.body,
    steps: entry.steps.map((step) => ({ title: step.title, body: step.body })),
  };
}

function isPublicPublished(entry: {
  adminOnly?: boolean;
  status?: string;
}): boolean {
  return !entry.adminOnly && (entry.status ?? "PUBLISHED") === "PUBLISHED";
}

export const GUEST_GUIDE_ARTICLE_SEEDS: GuestGuideArticleSeed[] = CELEVENTIC_GUIDE_CATALOG.filter(
  (entry) => entry.role === "GUEST" && isPublicPublished(entry)
).map(seedFromCatalog);

export const PUBLIC_GUIDE_ARTICLE_SEEDS: GuestGuideArticleSeed[] = CELEVENTIC_GUIDE_CATALOG.filter(
  (entry) => isPublicPublished(entry)
).map(seedFromCatalog);

export const ADMIN_GUIDE_ARTICLE_SEEDS: GuestGuideArticleSeed[] = CELEVENTIC_GUIDE_CATALOG.filter(
  (entry) => entry.adminOnly
).map(seedFromCatalog);

const GUEST_ARTICLE_SLUGS = new Set(GUEST_GUIDE_ARTICLE_SEEDS.map((entry) => entry.slug));
const PUBLIC_ARTICLE_SLUGS = new Set(PUBLIC_GUIDE_ARTICLE_SEEDS.map((entry) => entry.slug));
const LOCALIZED_ARTICLE_SEEDS = [...PUBLIC_GUIDE_ARTICLE_SEEDS, ...ADMIN_GUIDE_ARTICLE_SEEDS];
const PUBLIC_ARTICLE_EN = new Map(LOCALIZED_ARTICLE_SEEDS.map((entry) => [entry.slug, entry]));

export function guestArticleI18nId(slug: string): string {
  return slug.replace(/-/g, "_");
}

export function isGuestGuideArticle(slug: string): boolean {
  return GUEST_ARTICLE_SLUGS.has(slug);
}

export function isPublicLocalizedGuideArticle(slug: string): boolean {
  return PUBLIC_ARTICLE_SLUGS.has(slug);
}

export function publicGuideArticleNamespace(slug: string): "guest_article" | "guide_article" {
  return isGuestGuideArticle(slug) ? "guest_article" : "guide_article";
}

export function guestArticleI18nKeys(slug: string): string[] {
  const entry = PUBLIC_ARTICLE_EN.get(slug);
  if (!entry) return [];
  const id = guestArticleI18nId(slug);
  const ns = publicGuideArticleNamespace(slug);
  const keys = [`${ns}.${id}_title`, `${ns}.${id}_summary`];
  if (entry.body?.trim() && entry.body !== PENDING_BODY) keys.push(`${ns}.${id}_body`);
  entry.steps.forEach((_, index) => {
    keys.push(`${ns}.${id}_step${index + 1}_title`, `${ns}.${id}_step${index + 1}_body`);
  });
  return keys;
}

export function allGuestArticleI18nKeys(): string[] {
  return [...LOCALIZED_ARTICLE_SEEDS.flatMap((entry) => guestArticleI18nKeys(entry.slug)), "guest_article.pending_body"];
}

/** Previous catalog defaults still stored in some Guide databases. */
export const STALE_GUIDE_DEFAULTS: Record<string, readonly string[]> = {
  "guest-gifts:summary": [
    "How guests send cash gifts or registry contributions from the invitation.",
  ],
  "guest-gifts:body": [
    "How guests send cash gifts or registry contributions from the invitation.",
  ],
  "guest-gifts:step1": [
    "From your invitation, choose the gifts or contribute action.",
  ],
  "guest-gifts:step3": [
    "You'll see a receipt when payment succeeds.",
  ],
  "organizer-gifts:step1": ["Turn on gifts for your event."],
  "organizer-gifts:step2": ["Guests find gifts on the invitation."],
  "create-an-event:summary": ["Start a new event workspace with type, details, and package."],
  "create-an-event:body": ["Start a new event workspace with type, details, and package."],
  "event-guide-guest:summary": [
    "Programme, seating, menu, and day-of essentials in one guest companion.",
  ],
  "event-guide-guest:body": [
    "Programme, seating, menu, and day-of essentials in one guest companion.",
  ],
};

export function isCatalogOwnedGuideCopy(
  current: string,
  englishSeed: string | undefined,
  staleKey?: string
): boolean {
  if (!englishSeed) return false;
  if (current === englishSeed) return true;
  const stale = staleKey ? STALE_GUIDE_DEFAULTS[staleKey] ?? [] : [];
  return stale.includes(current);
}

function localizeIfSeeded(
  current: string,
  englishSeed: string | undefined,
  key: string,
  t: Translate,
  staleKey?: string
): string {
  if (!englishSeed) return current;
  const stale = staleKey ? STALE_GUIDE_DEFAULTS[staleKey] ?? [] : [];
  if (current !== englishSeed && !stale.includes(current)) return current;
  return t(key);
}

/** Server/API localization using static zh/fr guide_article.* bundles. */
export function guideArticleTranslate(locale: AppLocale) {
  return (key: string, params?: Record<string, string | number>) =>
    resolveTranslation(key, locale, {}, params);
}

export function localizeGuestGuideCardForLocale<T extends { slug: string; title: string; summary: string }>(
  guide: T,
  locale: AppLocale | null | undefined
): T {
  if (!locale || locale === "en") return guide;
  return localizeGuestGuideCard(guide, guideArticleTranslate(locale));
}

export function localizeGuestGuideCard<T extends { slug: string; title: string; summary: string }>(
  guide: T,
  t: Translate
): T {
  const seed = PUBLIC_ARTICLE_EN.get(guide.slug);
  if (!seed) return guide;
  const id = guestArticleI18nId(guide.slug);
  const ns = publicGuideArticleNamespace(guide.slug);
  return {
    ...guide,
    title: localizeIfSeeded(guide.title, seed.title, `${ns}.${id}_title`, t),
    summary: localizeIfSeeded(guide.summary, seed.summary, `${ns}.${id}_summary`, t, `${guide.slug}:summary`),
  };
}

export function localizeGuestGuideArticle<
  T extends {
    slug: string;
    title: string;
    summary: string;
    body?: string | null;
    steps: Array<{ title: string; body: string }>;
    related?: Array<{ slug: string; title: string; summary: string }>;
  },
>(guide: T, t: Translate): T {
  const seed = PUBLIC_ARTICLE_EN.get(guide.slug);
  const id = guestArticleI18nId(guide.slug);
  const ns = publicGuideArticleNamespace(guide.slug);
  const localized = seed
    ? {
        ...guide,
        title: localizeIfSeeded(guide.title, seed.title, `${ns}.${id}_title`, t),
        summary: localizeIfSeeded(guide.summary, seed.summary, `${ns}.${id}_summary`, t, `${guide.slug}:summary`),
        body:
          typeof guide.body === "string"
            ? guide.body === PENDING_BODY
              ? localizeIfSeeded(guide.body, PENDING_BODY, "guest_article.pending_body", t)
              : seed.body?.trim() && seed.body !== PENDING_BODY
                ? localizeIfSeeded(guide.body, seed.body, `${ns}.${id}_body`, t, `${guide.slug}:body`)
                : localizeIfSeeded(guide.body, seed.summary, `${ns}.${id}_summary`, t, `${guide.slug}:body`)
            : guide.body,
        steps: guide.steps.map((step, index) => {
          const seedStep = seed.steps[index];
          return {
            ...step,
            title: localizeIfSeeded(step.title, seedStep?.title, `${ns}.${id}_step${index + 1}_title`, t),
            body: localizeIfSeeded(
              step.body,
              seedStep?.body,
              `${ns}.${id}_step${index + 1}_body`,
              t,
              `${guide.slug}:step${index + 1}`
            ),
          };
        }),
      }
    : guide;
  if (!localized.related) return localized;
  return {
    ...localized,
    related: localized.related.map((item) => localizeGuestGuideCard(item, t)),
  };
}

/** Keep motion walkthrough beats aligned with localized catalog steps. */
export function localizeGuideStoryboard(
  storyboard: GuideStoryboard,
  localized: { title: string; steps: Array<{ title: string; body: string }> }
): GuideStoryboard {
  if (storyboard.beats.length !== localized.steps.length) {
    return { ...storyboard, title: localized.title };
  }
  return {
    ...storyboard,
    title: localized.title,
    beats: storyboard.beats.map((beat, index) => {
      const step = localized.steps[index];
      return {
        ...beat,
        title: step.title,
        captionEn: step.title,
        narration: step.body,
      };
    }),
  };
}
