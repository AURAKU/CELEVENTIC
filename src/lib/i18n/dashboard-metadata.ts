import type { Metadata } from "next";
import { getSafeServerI18nState } from "@/lib/i18n/server-locale";
import { resolveTranslation } from "@/lib/i18n/translate";

export async function dashboardPageMetadata(
  titleKey: string,
  descriptionKey?: string
): Promise<Metadata> {
  const { locale, messages } = await getSafeServerI18nState();
  const title = resolveTranslation(titleKey, locale, messages[locale]);
  if (!descriptionKey) return { title };
  return {
    title,
    description: resolveTranslation(descriptionKey, locale, messages[locale]),
  };
}

export async function dashboardPageCopy(key: string): Promise<string> {
  const { locale, messages } = await getSafeServerI18nState();
  return resolveTranslation(key, locale, messages[locale]);
}
