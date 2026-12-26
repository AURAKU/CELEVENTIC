/**
 * Public identity for CelePocket.
 *
 * CelePocket is the only product name. CeleAI is a legacy identifier
 * (`celeai`, `celeaiPreview`, `NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW`).
 * Do not rename database columns, routes, or the feature-flag key.
 *
 * Copy lives here so landing i18n catalogs can adopt it later without
 * editing files another workstream owns.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

export const CELEPOCKET_PRODUCT_NAME = "CelePocket";
export const CELEPOCKET_LEGACY_PRODUCT_ID = "celeai" as const;
export const CELEPOCKET_LEGACY_FLAG = "celeaiPreview" as const;
export const CELEPOCKET_LEGACY_ENV = "NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW" as const;

export const CELEPOCKET_COPY = {
  slogan: {
    en: "Your Life. Your Agent. Your Pocket.",
    fr: "Votre vie. Votre agent. Votre poche.",
    zh: "你的生活。你的智能体。你的口袋。",
  },
  gatedTitle: {
    en: "Not enabled yet",
    fr: "Pas encore activé",
    zh: "尚未启用",
  },
  gatedBody: {
    en: "{product} is not enabled on this account yet. You can open the page to see what will be available. Identity, voice preference, language, personality, and privacy can be set once the preview is turned on for your environment. No assistant activity runs while the preview is off.",
    fr: "{product} n'est pas encore activé sur ce compte. Vous pouvez ouvrir la page pour voir ce qui sera disponible. L'identité, la préférence vocale, la langue, la personnalité et la confidentialité pourront être réglées lorsque l'aperçu sera activé pour votre environnement. Aucune activité d'assistant n'est exécutée tant que l'aperçu est désactivé.",
    zh: "{product} 尚未在此账户启用。你可以打开页面查看将提供的功能。身份、语音偏好、语言、个性与隐私可在你的环境开启预览后设置。预览关闭时不会运行任何助手活动。",
  },
  availabilityEarlyAccess: {
    en: "Early access",
    fr: "Accès anticipé",
    zh: "抢先体验",
  },
  availabilityGated: {
    en: "Preview not enabled",
    fr: "Aperçu non activé",
    zh: "预览未开启",
  },
  localReady: {
    en: "CelePocket is the personal intelligence companion for everyday life, work, and business. CelePocket does not require an event. Memory, tasks, and the local calendar are available. Conversation, live voice, and external actions stay off until a provider is verified.",
    fr: "CelePocket est le compagnon d'intelligence personnelle pour la vie quotidienne, le travail et l'activité. CelePocket n'exige pas d'événement. La mémoire, les tâches et le calendrier local sont disponibles. La conversation, la voix en direct et les actions externes restent désactivées tant qu'un fournisseur n'est pas vérifié.",
    zh: "CelePocket 是用于日常生活、工作和业务的个人智能伴侣。CelePocket 不要求你创建或参加活动。记忆、任务和本地日历可用。在供应商得到验证之前，对话、实时语音和外部操作保持关闭。",
  },
  noEventRequired: {
    en: "CelePocket does not require an event. Life, work, and business use does not require an event.",
    fr: "CelePocket n'exige pas d'événement. L'usage pour la vie, le travail et l'activité n'exige pas d'événement.",
    zh: "CelePocket 不要求活动。生活、工作和业务用途不要求活动。",
  },
  noExternalAction: {
    en: "No external action ran.",
    fr: "Aucune action externe n'a été exécutée.",
    zh: "没有运行任何外部操作。",
  },
} as const satisfies Record<string, Record<AppLocale, string>>;

export type CelePocketCopyKey = keyof typeof CELEPOCKET_COPY;

function fill(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    params[key] === undefined ? `{${key}}` : String(params[key])
  );
}

export function resolveCelePocketLocale(locale: string | null | undefined): AppLocale {
  if (!locale) return "en";
  const base = locale.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return isAppLocale(base) ? base : "en";
}

export function celepocketCopy(
  key: CelePocketCopyKey,
  locale?: string | null,
  params?: Record<string, string | number>
): string {
  const resolved = resolveCelePocketLocale(locale);
  return fill(CELEPOCKET_COPY[key][resolved], params);
}

export function celepocketSlogan(locale?: string | null): string {
  return celepocketCopy("slogan", locale);
}

/** Compact token for alias checks: "Cele-AI" and "cele ai" both become "celeai". */
export function compactCelePocketToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isLegacyCeleAiProductName(value: string): boolean {
  return compactCelePocketToken(value) === "celeai";
}

export function isLegacyCeleAiFlag(value: string): boolean {
  const compact = compactCelePocketToken(value);
  return (
    compact === "celeaipreview" ||
    compact === CELEPOCKET_LEGACY_ENV.toLowerCase().replace(/[^a-z0-9]/g, "")
  );
}

/**
 * Map a legacy CeleAI product id, display name, or flag key to CelePocket.
 * Unrelated names, including other Celeventic products, are returned unchanged.
 */
export function resolveCelePocketDisplayName(value: string | null | undefined): string {
  if (value == null || value.trim() === "") return CELEPOCKET_PRODUCT_NAME;
  if (isLegacyCeleAiProductName(value) || isLegacyCeleAiFlag(value)) return CELEPOCKET_PRODUCT_NAME;
  return value.trim();
}

export function celepocketApiProduct(locale?: string | null) {
  return {
    name: CELEPOCKET_PRODUCT_NAME,
    slogan: celepocketSlogan(locale),
    legacyId: CELEPOCKET_LEGACY_PRODUCT_ID,
    legacyFlag: CELEPOCKET_LEGACY_FLAG,
  };
}
