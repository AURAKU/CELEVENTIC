import { STATIC_MESSAGE_DICTIONARIES } from "@/lib/i18n/static-messages";
import { DEFAULT_LOCALE, isAppLocale, type AppLocale } from "@/lib/i18n/constants";
import { resolveTranslation } from "@/lib/i18n/translate";
import { GUIDE_SUPPORT_CONTACT } from "@/lib/celeventic-guide/support-contact";
import { localizeGuestGuideArticle } from "@/lib/celeventic-guide/guest-article-i18n";

export function resolveGuideAssistantLocale(value: string | null | undefined): AppLocale {
  return value && isAppLocale(value) ? value : DEFAULT_LOCALE;
}

export function guideAssistantTranslate(locale: AppLocale) {
  const dicts = STATIC_MESSAGE_DICTIONARIES;
  return (key: string, params?: Record<string, string | number>) => {
    const dictionary = locale === "zh" ? dicts.zh : locale === "fr" ? dicts.fr : dicts.en;
    return resolveTranslation(key, locale, dictionary, params);
  };
}

export function localizeGuideAssistantHandoff(
  locale: AppLocale,
  reason?: string
): string {
  const t = guideAssistantTranslate(locale);
  const lead = reason?.trim() ? `${reason.trim()} ` : t("guide.asst_handoff_default");
  return `${lead}${t("guide.asst_handoff_please", {
    phone: GUIDE_SUPPORT_CONTACT.displayPhone,
    email: GUIDE_SUPPORT_CONTACT.email,
  })}`;
}

export function localizeGuideAssistantHit<
  T extends {
    slug: string;
    title: string;
    summary: string;
    body?: string | null;
    steps: Array<{ title: string; body: string }>;
  },
>(hit: T, locale: AppLocale): T {
  if (locale === "en") return hit;
  const t = guideAssistantTranslate(locale);
  return localizeGuestGuideArticle(hit, t);
}
