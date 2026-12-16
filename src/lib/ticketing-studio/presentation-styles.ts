/**
 * Collection → guest presentation style proposals (Assignment 01 concepts A–F).
 * Styles guide reveal / layout emphasis. They do not mint credentials or
 * replace TemplateCanvas rendering. Founder approval required before applying
 * one style across the full catalogue.
 */

export type TicketPresentationStyleId =
  | "classic"
  | "cinematic"
  | "luxury"
  | "sporting"
  | "professional"
  | "collectible";

export type TicketPresentationStyle = {
  id: TicketPresentationStyleId;
  label: { en: string; fr: string; zh: string };
  summary: { en: string; fr: string; zh: string };
  reveal: "subtle" | "cinematic" | "elegant" | "bold" | "clean" | "keepsake";
  emphasize: Array<"qr" | "seat" | "artwork" | "identity" | "countdown" | "class">;
};

export const TICKET_PRESENTATION_STYLES: Record<TicketPresentationStyleId, TicketPresentationStyle> = {
  classic: {
    id: "classic",
    label: { en: "Classic Digital Ticket", fr: "Billet numérique classique", zh: "经典数字门票" },
    summary: {
      en: "Traditional proportions, clear info hierarchy, immediate QR access.",
      fr: "Proportions classiques, hiérarchie claire, accès QR immédiat.",
      zh: "传统比例、清晰信息层级、即时二维码入场。",
    },
    reveal: "subtle",
    emphasize: ["qr", "artwork"],
  },
  cinematic: {
    id: "cinematic",
    label: { en: "Cinematic Ticket", fr: "Billet cinématique", zh: "电影感门票" },
    summary: {
      en: "Fullscreen artwork and a controlled reveal before the admission strip.",
      fr: "Visuel plein écran et révélation contrôlée avant la bande d'admission.",
      zh: "全屏主视觉与受控揭示，随后显示入场凭证条。",
    },
    reveal: "cinematic",
    emphasize: ["artwork", "qr", "countdown"],
  },
  luxury: {
    id: "luxury",
    label: { en: "Luxury Digital Pass", fr: "Pass numérique luxe", zh: "奢华数字通行证" },
    summary: {
      en: "Refined typography and elegant reveal for VIP and gala experiences.",
      fr: "Typographie raffinée et révélation élégante pour VIP et galas.",
      zh: "精致字体与优雅揭示，适合 VIP 与晚宴。",
    },
    reveal: "elegant",
    emphasize: ["class", "identity", "qr"],
  },
  sporting: {
    id: "sporting",
    label: { en: "Sporting Ticket", fr: "Billet sportif", zh: "体育门票" },
    summary: {
      en: "Bold identity with section, row, seat, gate and match countdown.",
      fr: "Identité forte avec section, rangée, siège, porte et compte à rebours.",
      zh: "鲜明风格，突出区、排、座、入口与赛事倒计时。",
    },
    reveal: "bold",
    emphasize: ["seat", "countdown", "qr"],
  },
  professional: {
    id: "professional",
    label: { en: "Professional Event Pass", fr: "Pass événement professionnel", zh: "专业活动通行证" },
    summary: {
      en: "Clean corporate hierarchy for conferences, sessions and access class.",
      fr: "Hiérarchie corporate claire pour conférences, sessions et accès.",
      zh: "清晰企业信息层级，适合会议、场次与通行级别。",
    },
    reveal: "clean",
    emphasize: ["identity", "class", "qr"],
  },
  collectible: {
    id: "collectible",
    label: { en: "Collectible Ticket", fr: "Billet collection", zh: "收藏级门票" },
    summary: {
      en: "Commemorative artwork with clear separation from active admission.",
      fr: "Visuel commémoratif, clairement séparé de l'admission active.",
      zh: "纪念性视觉，与有效入场凭证明确分离。",
    },
    reveal: "keepsake",
    emphasize: ["artwork", "qr"],
  },
};

/** Default style proposals by collection — reviewable, not a silent global rollout. */
export const COLLECTION_PRESENTATION_DEFAULTS: Record<string, TicketPresentationStyleId> = {
  atelier: "cinematic",
  elite: "luxury",
  live: "cinematic",
  arena: "sporting",
  cinema: "cinematic",
  festival: "cinematic",
  signature: "luxury",
  summit: "professional",
  theatre: "classic",
  nightlife: "cinematic",
  expo: "professional",
  community: "classic",
  future: "collectible",
  vows: "luxury",
  gate: "classic",
};

export function presentationStyleForCollection(collectionId: string): TicketPresentationStyle {
  const id = COLLECTION_PRESENTATION_DEFAULTS[collectionId] ?? "classic";
  return TICKET_PRESENTATION_STYLES[id];
}

export function presentationStyleLabel(style: TicketPresentationStyle, locale: string): string {
  if (locale.startsWith("fr")) return style.label.fr;
  if (locale.startsWith("zh")) return style.label.zh;
  return style.label.en;
}

export function presentationStyleSummary(style: TicketPresentationStyle, locale: string): string {
  if (locale.startsWith("fr")) return style.summary.fr;
  if (locale.startsWith("zh")) return style.summary.zh;
  return style.summary.en;
}
