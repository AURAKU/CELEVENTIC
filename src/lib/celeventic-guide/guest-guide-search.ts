import type { AppLocale } from "@/lib/i18n/constants";
import { STATIC_MESSAGE_DICTIONARIES } from "@/lib/i18n/static-messages";
import {
  PUBLIC_GUIDE_ARTICLE_SEEDS,
  guestArticleI18nId,
  isPublicLocalizedGuideArticle,
  publicGuideArticleNamespace,
} from "@/lib/celeventic-guide/guest-article-i18n";

function normalizeSearchHay(value: string): string {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function guestGuideLocalizedHay(slug: string, locale: AppLocale | null | undefined): string {
  if (!locale || locale === "en" || !isPublicLocalizedGuideArticle(slug)) return "";
  const dict = STATIC_MESSAGE_DICTIONARIES[locale];
  const id = guestArticleI18nId(slug);
  const ns = publicGuideArticleNamespace(slug);
  const entry = PUBLIC_GUIDE_ARTICLE_SEEDS.find((item) => item.slug === slug);
  if (!entry) return "";
  const parts = [
    dict[`${ns}.${id}_title`] ?? "",
    dict[`${ns}.${id}_summary`] ?? "",
    dict[`${ns}.${id}_body`] ?? "",
  ];
  entry.steps.forEach((_, index) => {
    parts.push(dict[`${ns}.${id}_step${index + 1}_title`] ?? "");
    parts.push(dict[`${ns}.${id}_step${index + 1}_body`] ?? "");
  });
  return normalizeSearchHay(parts.join(" "));
}

export function localizedGuestSearchSlugs(
  query: string,
  locale: AppLocale | null | undefined,
  tokens: string[]
): string[] {
  if (!locale || locale === "en" || !query.trim() || tokens.length === 0) return [];
  return PUBLIC_GUIDE_ARTICLE_SEEDS.filter((entry) => {
    const hay = guestGuideLocalizedHay(entry.slug, locale);
    return tokens.some((token) => token && hay.includes(normalizeSearchHay(token)));
  }).map((entry) => entry.slug);
}
