/**
 * User-configurable CelePocket assistance. Sensitive actions still require
 * explicit confirmation. This does not enable a remote model or hidden mic.
 */

export const CELEPOCKET_ASSISTANCE_LEVELS = [
  "on_demand",
  "contextual",
  "proactive",
  "approved_automation",
] as const;

export type CelePocketAssistanceLevel = (typeof CELEPOCKET_ASSISTANCE_LEVELS)[number];

export const CELEPOCKET_ASSISTANCE_DEFAULT: CelePocketAssistanceLevel = "contextual";

export const CELEPOCKET_ASSISTANCE_LABELS: Record<
  CelePocketAssistanceLevel,
  { en: string; fr: string; zh: string }
> = {
  on_demand: {
    en: "On demand — only when you ask",
    fr: "À la demande — seulement quand vous demandez",
    zh: "按需 — 仅在你提出时",
  },
  contextual: {
    en: "Contextual — help on the screen you are using",
    fr: "Contextuel — aide sur l’écran en cours",
    zh: "情境 — 在当前页面提供帮助",
  },
  proactive: {
    en: "Proactive — recommendations, never silent money or identity changes",
    fr: "Proactif — recommandations, jamais d’argent ni d’identité en silence",
    zh: "主动 — 建议，绝不会悄悄动资金或身份",
  },
  approved_automation: {
    en: "Approved routines — only automations you already confirmed",
    fr: "Routines approuvées — uniquement les automatisations déjà confirmées",
    zh: "已批准的例行 — 仅限你已确认的自动化",
  },
};

export function parseAssistanceLevel(value: unknown): CelePocketAssistanceLevel {
  if (typeof value === "string" && (CELEPOCKET_ASSISTANCE_LEVELS as readonly string[]).includes(value)) {
    return value as CelePocketAssistanceLevel;
  }
  return CELEPOCKET_ASSISTANCE_DEFAULT;
}

export function assistanceAllowsContextDock(level: CelePocketAssistanceLevel): boolean {
  return level !== "on_demand";
}

export function assistanceAllowsProactive(level: CelePocketAssistanceLevel): boolean {
  return level === "proactive" || level === "approved_automation";
}
