/**
 * Display labels for ticket template categories (EN/FR/zh).
 * Underlying catalog `category` strings stay unchanged — no duplicate records.
 */

export const TICKET_CATEGORY_LABELS: Record<
  string,
  { en: string; fr: string; zh: string }
> = {
  Luxury: { en: "Luxury and VIP", fr: "Luxe et VIP", zh: "奢华与 VIP" },
  Concert: { en: "Concerts and music", fr: "Concerts et musique", zh: "演唱会与音乐" },
  Sports: { en: "Sports and games", fr: "Sports et matchs", zh: "体育与赛事" },
  Cinema: { en: "Cinema and movies", fr: "Cinéma et films", zh: "电影与影院" },
  Festival: { en: "Festivals", fr: "Festivals", zh: "节日活动" },
  Celebration: { en: "Galas and celebrations", fr: "Galas et célébrations", zh: "晚宴与庆典" },
  Conference: { en: "Corporate events", fr: "Événements d'entreprise", zh: "企业活动" },
  Theatre: { en: "Theatre and stage", fr: "Théâtre et scène", zh: "戏剧与舞台" },
  Nightlife: { en: "Nightlife and entertainment", fr: "Vie nocturne et divertissement", zh: "夜生活与娱乐" },
  Exhibition: { en: "Conferences and exhibitions", fr: "Conférences et expositions", zh: "会议与展览" },
  Community: { en: "Community events", fr: "Événements communautaires", zh: "社区活动" },
  Technology: { en: "Technology and experiences", fr: "Technologie et expériences", zh: "科技与体验" },
  Wedding: { en: "Weddings and ceremonies", fr: "Mariages et cérémonies", zh: "婚礼与仪式" },
  "General admission": { en: "General admission", fr: "Accès général", zh: "普通入场" },
  Fashion: { en: "Fashion and lifestyle", fr: "Mode et lifestyle", zh: "时尚与生活" },
  Education: { en: "Education", fr: "Éducation", zh: "教育" },
  Religious: { en: "Religious events", fr: "Événements religieux", zh: "宗教活动" },
  Tours: { en: "Tours and experiences", fr: "Visites et expériences", zh: "游览与体验" },
};

export function ticketCategoryLabel(category: string, locale: string): string {
  const row = TICKET_CATEGORY_LABELS[category];
  if (!row) return category;
  if (locale.startsWith("fr")) return row.fr;
  if (locale.startsWith("zh")) return row.zh;
  return row.en;
}
