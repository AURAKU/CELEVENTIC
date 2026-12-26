/**
 * Celeventic universal icon registry.
 * One 24×24 definition per id. Components, nav, and SVG exports all read this.
 * Silhouettes stay fixed. Duotone, mono, and inherit change paint only.
 */

import { ECOSYSTEM_DESIGN_TOKENS } from "@/components/ecosystem/ecosystem-tokens";

const A = ECOSYSTEM_DESIGN_TOKENS.iconAccents;

export const ICON_SIZES = [16, 20, 24, 32, 40, 48, 64] as const;
export type IconSize = (typeof ICON_SIZES)[number];

export const ICON_VARIANTS = ["duotone", "mono", "inherit"] as const;
export type IconVariant = (typeof ICON_VARIANTS)[number];

export type IconFill = "none" | "soft" | "solid";
export type IconCategory = "service" | "navigation" | "action" | "status";

export interface IconMark {
  d?: string;
  cx?: number;
  cy?: number;
  r?: number;
  x?: number;
  y?: number;
  w?: number;
  h?: number;
  rx?: number;
  fill: IconFill;
  stroke?: boolean;
  dash?: boolean;
  /** Scan corners only. The renderer adds motion when the icon asks for it. */
  motion?: boolean;
}

export interface IconDefinition {
  serviceId: string | null;
  en: string;
  fr: string;
  zh: string;
  accent: string;
  category: IconCategory;
  marks: readonly IconMark[];
  motion?: "scan";
  /**
   * Founder-locked production asset. The renderer must show this file.
   * Marks remain for registry uniqueness only and must never replace the asset.
   */
  lockedAsset?: string;
}

const P = (d: string, fill: IconFill = "none", extra?: Partial<IconMark>): IconMark => ({
  d,
  fill,
  ...extra,
});
const C = (cx: number, cy: number, r: number, fill: IconFill = "none", extra?: Partial<IconMark>): IconMark => ({
  cx,
  cy,
  r,
  fill,
  ...extra,
});
const R = (
  x: number,
  y: number,
  w: number,
  h: number,
  rx: number,
  fill: IconFill = "none",
  extra?: Partial<IconMark>
): IconMark => ({ x, y, w, h, rx, fill, ...extra });

export const CELEVENTIC_ICONS = {
  "brand-logo": {
    serviceId: "celeventic",
    en: "Celeventic",
    fr: "Celeventic",
    zh: "Celeventic",
    accent: A.brand,
    category: "service",
    marks: [
      P("M17.2 6.6A7.4 7.4 0 1 0 17.2 17.4", "none"),
      P("M14.4 9.2A3.6 3.6 0 1 0 14.4 14.8", "soft"),
      C(17.6, 12, 1.35, "solid", { stroke: false }),
    ],
  },
  "identity-shield": {
    serviceId: "celeid",
    en: "CeleID",
    fr: "CeleID",
    zh: "CeleID",
    accent: A.brand,
    category: "service",
    marks: [
      P("M12 3.2 5.2 6.1v5.2c0 4.2 2.8 7.4 6.8 8.8 4-1.4 6.8-4.6 6.8-8.8V6.1L12 3.2Z", "soft"),
      P("m9.1 12.1 1.9 1.9 3.9-4.2"),
    ],
  },
  "contact-card": {
    serviceId: "celeyou",
    en: "CeleYou",
    fr: "CeleYou",
    zh: "CeleYou",
    accent: A.emerald,
    category: "service",
    lockedAsset: "/digital-cards/brands/celeyou-mark.png",
    marks: [
      R(3, 6.2, 18, 11.6, 2.2, "soft"),
      C(8, 10.3, 1.7),
      P("M5.6 15.4c.55-1.45 1.55-2.15 2.4-2.15s1.85.7 2.4 2.15"),
      P("M14.2 9.3c1.15.75 1.15 2.2 0 2.95"),
      P("M16.15 8.2c1.9 1.25 1.9 3.7 0 4.95"),
      P("M18.05 7.3c2.5 1.65 2.5 5 0 6.65"),
    ],
  },
  "celeme-bubble": {
    serviceId: "celeme",
    en: "CeleMe",
    fr: "CeleMe",
    zh: "CeleMe",
    accent: A.cyan,
    category: "service",
    // MessageCircle + reply lines: CeleMe is inbox/threads, not contacts.
    marks: [
      P("M12 3.3c4.7 0 8.4 3.15 8.4 7.05 0 3.9-3.7 7.05-8.4 7.05-1.15 0-2.25-.22-3.25-.68L4.1 19.1l.95-3.05A6.6 6.6 0 0 1 3.6 10.35C3.6 6.45 7.3 3.3 12 3.3Z", "soft"),
      P("M8.35 9.05h7.3"),
      P("M8.35 12.05h5.1"),
    ],
  },
  wallet: {
    serviceId: "celewallet",
    en: "CelePay wallet",
    fr: "Portefeuille CelePay",
    zh: "CelePay 钱包",
    accent: A.deepGreen,
    category: "service",
    marks: [
      R(7.2, 3.2, 9.2, 5.4, 1.2, "solid"),
      R(3, 7.2, 18, 12.2, 2.3, "soft"),
      P("M3 11.3h18"),
      C(16.4, 14.6, 1.15, "solid", { stroke: false }),
    ],
  },
  "pay-qr": {
    serviceId: "celepay",
    en: "CelePay",
    fr: "CelePay",
    zh: "CelePay",
    accent: A.royalBlue,
    category: "service",
    marks: [
      R(3.2, 6.2, 17.6, 11.6, 2.2, "soft"),
      P("M3.2 10.2h17.6"),
      P("M6.6 14.4 12.4 10.8"),
      P("M9.6 10.2h3.2v3.2"),
    ],
  },
  "find-radar": {
    serviceId: "celefind",
    en: "CeleFind",
    fr: "CeleFind",
    zh: "CeleFind",
    accent: A.sky,
    category: "service",
    marks: [
      C(12, 12, 8.2),
      C(12, 12, 4.8, "soft"),
      C(12, 12, 1.7, "solid", { stroke: false }),
      P("M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4"),
    ],
  },
  "ai-spark": {
    serviceId: "celepocket",
    en: "CelePocket",
    fr: "CelePocket",
    zh: "CelePocket",
    accent: A.turquoise,
    category: "service",
    // Personal agent in a pocket — antenna head + pocket body (launcher-readable).
    marks: [
      P("M12 2.5v2"),
      C(12, 2.1, 0.85, "solid", { stroke: false }),
      R(5.6, 5.1, 12.8, 8.4, 3.1, "soft"),
      R(3.9, 7.7, 1.7, 3, 0.85, "soft"),
      R(18.4, 7.7, 1.7, 3, 0.85, "soft"),
      C(9.5, 9.1, 1.05, "solid", { stroke: false }),
      C(14.5, 9.1, 1.05, "solid", { stroke: false }),
      P("M9.7 11.4c.85.8 3.75.8 4.6 0"),
      R(5.2, 14.1, 13.6, 7.4, 2.4, "soft"),
      P("M6.6 14.1c1.35 1.5 9.45 1.5 10.8 0"),
    ],
  },
  "nfc-usb": {
    serviceId: "celeyou-connect",
    en: "CeleYou Connect",
    fr: "CeleYou Connect",
    zh: "CeleYou Connect",
    accent: A.slate,
    category: "service",
    marks: [
      R(3.4, 12.2, 10.2, 7.2, 1.6, "soft"),
      P("M6.6 12.2V8.6h3.6v3.6"),
      C(8.4, 15.8, 0.9, "solid", { stroke: false }),
      P("M15.2 14.6a3.4 3.4 0 0 0 0-4.8"),
      P("M17.6 16.4a6.2 6.2 0 0 0 0-8.4"),
    ],
  },
  storefront: {
    serviceId: "celebusiness",
    en: "CeleBusiness",
    fr: "CeleBusiness",
    zh: "CeleBusiness",
    accent: A.amber,
    category: "service",
    marks: [
      R(4, 4.8, 16, 15.2, 1.6, "soft"),
      R(6.2, 7.4, 3.1, 3.1, 0.4),
      R(10.45, 7.4, 3.1, 3.1, 0.4),
      R(14.7, 7.4, 3.1, 3.1, 0.4),
      R(10.2, 13.6, 3.6, 6.4, 0.4),
    ],
  },
  "reward-star": {
    serviceId: "celerewards",
    en: "CeleRewards",
    fr: "CeleRewards",
    zh: "CeleRewards",
    accent: A.gold,
    category: "service",
    marks: [
      R(5.4, 11.2, 13.2, 8, 1.2, "soft"),
      R(4.6, 8.2, 14.8, 3.2, 1, "none"),
      P("M12 8.2v11"),
      P("M12 8.2c-1.5-2.5-4.2-2.1-4.2.3"),
      P("M12 8.2c1.5-2.5 4.2-2.1 4.2.3"),
      P("M16.4 14.2 17.1 15.7 18.7 15.9 17.5 17.1 17.8 18.7 16.4 17.9 15 18.7 15.3 17.1 14.1 15.9 15.7 15.7Z", "solid"),
    ],
  },
  "digital-ticket": {
    serviceId: "celepass",
    en: "CelePass",
    fr: "CelePass",
    zh: "CelePass",
    accent: A.indigo,
    category: "service",
    marks: [
      R(4.6, 3.2, 14.8, 17.6, 2.4, "soft"),
      C(12, 8.2, 2.15, "solid"),
      P("M7.6 13.2h8.8"),
      P("M8.2 16h7.6"),
      P("M7.4 19.2 9.6 21.2 16.2 15.4"),
    ],
  },
  "studio-pen": {
    serviceId: "studio",
    en: "Studio",
    fr: "Studio",
    zh: "工作室",
    accent: A.electricBlue,
    category: "service",
    marks: [
      R(3.2, 3.4, 13.4, 12.2, 1.6, "soft"),
      P("M13.4 12.8 20.4 19.8"),
      P("M11.8 14.2 16.6 9.4"),
      C(15.4, 10.2, 1.15, "solid", { stroke: false }),
    ],
  },
  "marketplace-bag": {
    serviceId: "marketplace",
    en: "Marketplace",
    fr: "Marketplace",
    zh: "市集",
    accent: A.orange,
    category: "service",
    marks: [
      P("M6.2 10.2h11.6l-.9 8.8a1.5 1.5 0 0 1-1.5 1.3H8.6a1.5 1.5 0 0 1-1.5-1.3l-.9-8.8Z", "soft"),
      P("M8 10.2C8 5.6 12 5.2 12 8.2c0 2.6 4 2.2 4-2.4"),
      C(12, 7.3, 0.85, "solid", { stroke: false }),
    ],
  },
  "memory-vault": {
    serviceId: "memory-vault",
    en: "Memory Vault",
    fr: "Coffre à souvenirs",
    zh: "记忆库",
    accent: A.rose,
    category: "service",
    marks: [
      R(3.2, 4, 17.6, 16, 2.2),
      R(5.3, 6.1, 13.4, 11.8, 1.3, "soft"),
      C(14.6, 9.1, 1.15, "solid", { stroke: false }),
      P("M6.6 16.2 9.8 12.8 12.1 15 14.2 12.7 17.4 16.2"),
    ],
  },
  celepalm: {
    serviceId: "celepalm",
    en: "CelePalm",
    fr: "CelePalm",
    zh: "CelePalm",
    accent: A.teal,
    category: "service",
    motion: "scan",
    marks: [
      R(8.15, 8.5, 1.55, 4.5, 0.75),
      R(10.3, 6.5, 1.55, 6.3, 0.75),
      R(12.45, 7.2, 1.55, 5.6, 0.75),
      R(14.6, 8.9, 1.5, 4.1, 0.75),
      R(7.7, 11.5, 9.4, 6.7, 2.8, "soft"),
      P("M8 13.5c-1.9.1-3.1 1.3-3 2.8.1 1.2 1.2 2 2.4 1.7"),
      P("M4.2 4.2h3.4M4.2 4.2v3.4", "none", { motion: true }),
      P("M19.8 4.2h-3.4M19.8 4.2v3.4", "none", { motion: true }),
    ],
  },
  "events-calendar": {
    serviceId: "events",
    en: "Events",
    fr: "Événements",
    zh: "活动",
    accent: A.coral,
    category: "service",
    marks: [
      R(3.4, 5.6, 13.6, 14.2, 2, "soft"),
      P("M3.4 9.4h13.6"),
      P("M7.2 4.1v2.8"),
      P("M13 4.1v2.8"),
      P("M18.6 3.6 19.3 5.3 21 6 19.3 6.7 18.6 8.4 17.9 6.7 16.2 6 17.9 5.3Z", "solid"),
    ],
  },
  "invitation-envelope": {
    serviceId: "invitations",
    en: "Invitations",
    fr: "Invitations",
    zh: "请柬",
    accent: A.burgundy,
    category: "service",
    marks: [
      R(7.2, 3.6, 9.4, 6.4, 1, "solid"),
      P("M3.4 10.4h17.2V19.4H3.4Z", "soft"),
      P("M3.4 10.4 12 16.2 20.6 10.4"),
    ],
  },
  "ticketing-ticket": {
    serviceId: "ticketing",
    en: "Ticketing",
    fr: "Billetterie",
    zh: "票务",
    accent: A.cobalt,
    category: "service",
    marks: [
      P("M3.2 8.2h17.6v2.5a1.55 1.55 0 0 0 0 3.1v2.4H3.2v-2.4a1.55 1.55 0 0 0 0-3.1V8.2Z", "soft"),
      P("M13.2 8.2v8", "none", { dash: true }),
      R(15.2, 10.2, 1.5, 1.5, 0.2, "solid", { stroke: false }),
      R(17.2, 10.2, 1.5, 1.5, 0.2, "solid", { stroke: false }),
      R(15.2, 12.4, 1.5, 1.5, 0.2, "solid", { stroke: false }),
      R(17.2, 12.4, 1.5, 1.5, 0.2, "solid", { stroke: false }),
    ],
  },
  "workspace-board": {
    serviceId: "event-workspace",
    en: "Event workspace",
    fr: "Espace événement",
    zh: "活动工作台",
    accent: A.slate,
    category: "service",
    marks: [
      R(3, 3.4, 18, 17.2, 2, "soft"),
      P("M8.2 3.4v17.2"),
      R(10.2, 6.2, 8.2, 4.2, 0.8),
      R(10.2, 12.2, 4.6, 5.2, 0.8),
      R(15.6, 12.2, 2.8, 5.2, 0.7),
    ],
  },
  "venues-building": {
    serviceId: "venues",
    en: "Venues",
    fr: "Lieux",
    zh: "场地",
    accent: A.forest,
    category: "service",
    marks: [
      P("M4.2 11.2 12 4.4l7.8 6.8"),
      P("M6.2 11.2V20h11.6v-8.8"),
      P("M10.6 20v-4.2h2.8V20"),
      C(17.6, 15.6, 2.35, "solid"),
      P("M17.6 17.7v2.5"),
    ],
  },
  "vendors-badge": {
    serviceId: "vendors",
    en: "Vendors",
    fr: "Prestataires",
    zh: "供应商",
    accent: A.amberDeep,
    category: "service",
    marks: [
      R(4.2, 7.4, 15.6, 2, 0.4),
      P("M5.4 9.4V13"),
      P("M18.6 9.4V13"),
      R(3.2, 13, 17.6, 6.4, 1.2, "soft"),
      C(17.4, 6.6, 3, "solid"),
      P("M16 6.6 17.1 7.7 19 5.6"),
    ],
  },
  "seating-rows": {
    serviceId: "seating",
    en: "Seating",
    fr: "Placement",
    zh: "座位",
    accent: A.navy,
    category: "service",
    marks: [
      P("M3.2 16.2V10.6a1.8 1.8 0 0 1 1.8-1.8h1.3a1.8 1.8 0 0 1 1.8 1.8v5.6"),
      P("M9.3 16.2V9.2a1.8 1.8 0 0 1 1.8-1.8h1.6a1.8 1.8 0 0 1 1.8 1.8v7"),
      P("M15.6 16.2v-5.2a1.8 1.8 0 0 1 1.8-1.8h1.2a1.8 1.8 0 0 1 1.8 1.8v5.2"),
      P("M3 18.4h18"),
    ],
  },
  "rsvp-reply": {
    serviceId: "rsvp",
    en: "RSVP",
    fr: "Réponse",
    zh: "回复",
    accent: A.rsvpGreen,
    category: "service",
    marks: [
      P("M3.6 6.4h11.6L19.6 11v7.6H3.6V6.4Z", "soft"),
      P("M15.2 6.4V11h4.4"),
      P("M7 13.2 8.8 15.1 12.6 11"),
    ],
  },
  "analytics-chart": {
    serviceId: "analytics",
    en: "Analytics",
    fr: "Analyses",
    zh: "分析",
    accent: A.chartBlue,
    category: "service",
    marks: [
      P("M4.4 19V4.8"),
      P("M4.4 19H20"),
      P("M6.6 15.2 10.2 12.4 13.4 13.6 18.2 7.4"),
      C(6.6, 15.2, 1.05, "solid"),
      C(10.2, 12.4, 1.05, "solid"),
      C(13.4, 13.6, 1.05, "solid"),
      C(18.2, 7.4, 1.05, "solid"),
    ],
  },
  "nav-home": {
    serviceId: null,
    en: "Home",
    fr: "Accueil",
    zh: "首页",
    accent: A.brand,
    category: "navigation",
    marks: [
      P("M4 11.2 12 4.2l8 7V20H15.2v-5.2H8.8V20H4v-8.8Z", "soft"),
      C(12, 11.2, 1.15),
    ],
  },
  "nav-discover": {
    serviceId: "discover",
    en: "Discover",
    fr: "Découvrir",
    zh: "发现",
    accent: A.sky,
    category: "navigation",
    marks: [
      C(12, 12, 7.4, "soft"),
      P("M12 12 16.4 7.6"),
      P("M12 6.4 13.3 12 12 17.6 10.7 12Z"),
      P("M12 3.4v1.5M12 19.1v1.5M3.4 12h1.5M19.1 12h1.5"),
    ],
  },
  "scan-qr": {
    serviceId: "scan",
    en: "Scan",
    fr: "Scanner",
    zh: "扫描",
    accent: A.brand,
    category: "navigation",
    motion: "scan",
    marks: [
      P("M8 4.6H5.2A.8.8 0 0 0 4.4 5.4V8", "none", { motion: true }),
      P("M16 4.6h2.8a.8.8 0 0 1 .8.8V8", "none", { motion: true }),
      P("M8 19.4H5.2a.8.8 0 0 1-.8-.8V16", "none", { motion: true }),
      P("M16 19.4h2.8a.8.8 0 0 0 .8-.8V16", "none", { motion: true }),
      R(9.2, 9.2, 2.2, 2.2, 0.3, "solid", { stroke: false }),
      R(12.6, 9.2, 2.2, 2.2, 0.3, "solid", { stroke: false }),
      R(9.2, 12.6, 2.2, 2.2, 0.3, "solid", { stroke: false }),
      R(12.6, 12.6, 2.2, 2.2, 0.3, "solid", { stroke: false }),
    ],
  },
  "nav-you": {
    serviceId: "profile",
    en: "You",
    fr: "Vous",
    zh: "我的",
    accent: A.emerald,
    category: "navigation",
    marks: [
      R(4, 3.4, 16, 17.2, 4, "soft"),
      C(12, 9.2, 2.15),
      P("M7.8 16.6c.8-2.15 2.15-3.2 4.2-3.2s3.4 1.05 4.2 3.2"),
    ],
  },
  "action-pay": {
    serviceId: null,
    en: "Pay",
    fr: "Payer",
    zh: "付款",
    accent: A.royalBlue,
    category: "action",
    marks: [
      C(7.4, 16.6, 2.7, "soft"),
      P("M8.6 15.4 17.2 6.8"),
      P("M13.2 6.8h4v4"),
    ],
  },
  "action-receive": {
    serviceId: null,
    en: "Receive",
    fr: "Recevoir",
    zh: "收款",
    accent: A.deepGreen,
    category: "action",
    marks: [
      C(16.6, 7.2, 2.7, "soft"),
      P("M15.4 8.4 6.8 17"),
      P("M6.8 13v4h4"),
    ],
  },
  "action-search": {
    serviceId: null,
    en: "Search",
    fr: "Rechercher",
    zh: "搜索",
    accent: A.slate,
    category: "action",
    marks: [C(10.6, 10.6, 5.3), P("M14.6 14.6 19.4 19.4")],
  },
  "action-create": {
    serviceId: null,
    en: "Create",
    fr: "Créer",
    zh: "创建",
    accent: A.gold,
    category: "action",
    marks: [R(4, 4, 16, 16, 3.6, "soft"), P("M12 8v8"), P("M8 12h8")],
  },
  "action-notifications": {
    serviceId: null,
    en: "Notifications",
    fr: "Notifications",
    zh: "通知",
    accent: A.coral,
    category: "action",
    marks: [
      P("M6.2 16.2h11.6l-1.15-1.5V11a4.65 4.65 0 0 0-9.3 0v3.7l-1.15 1.5Z", "soft"),
      P("M10 16.4a2 2 0 0 0 4 0"),
      P("M12 4.1v1.7"),
    ],
  },
  "action-share": {
    serviceId: null,
    en: "Share",
    fr: "Partager",
    zh: "分享",
    accent: A.sky,
    category: "action",
    marks: [
      C(6.2, 12, 2.1),
      C(17.2, 6.6, 2.1),
      C(17.2, 17.4, 2.1),
      P("M8.1 11.1 15.2 7.4"),
      P("M8.1 12.9 15.2 16.6"),
    ],
  },
  "action-download": {
    serviceId: null,
    en: "Download",
    fr: "Télécharger",
    zh: "下载",
    accent: A.slate,
    category: "action",
    marks: [R(4, 14.6, 16, 5, 1.2, "soft"), P("M12 4.2v8.2"), P("M8.6 9.4 12 12.8 15.4 9.4")],
  },
  "action-upload": {
    serviceId: null,
    en: "Upload",
    fr: "Importer",
    zh: "上传",
    accent: A.slate,
    category: "action",
    marks: [R(4, 15.2, 16, 4.6, 1.2, "soft"), P("M12 13.4V4.4"), P("M8.6 7.6 12 4.2 15.4 7.6")],
  },
  "action-edit": {
    serviceId: null,
    en: "Edit",
    fr: "Modifier",
    zh: "编辑",
    accent: A.electricBlue,
    category: "action",
    marks: [P("M13.6 4.4 19.6 10.4 9.2 20.2H3.8v-5.2L13.6 4.4Z", "soft"), P("M12 6.2 17.8 12")],
  },
  "action-save": {
    serviceId: null,
    en: "Save",
    fr: "Enregistrer",
    zh: "保存",
    accent: A.deepGreen,
    category: "action",
    marks: [
      R(4, 3.4, 16, 17.2, 2, "soft"),
      P("M8 3.4v5h8v-5"),
      P("M8.4 14.4 10.6 16.6 15.4 11.8"),
    ],
  },
  "action-settings": {
    serviceId: "settings",
    en: "Settings",
    fr: "Réglages",
    zh: "设置",
    accent: A.slate,
    category: "action",
    marks: [
      C(12, 12, 3),
      C(12, 12, 7.6),
      P("M12 3.1v2.1M12 18.8v2.1M3.1 12h2.1M18.8 12h2.1M5.6 5.6l1.5 1.5M16.9 16.9l1.5 1.5M18.4 5.6l-1.5 1.5M7.1 16.9 5.6 18.4"),
    ],
  },
  "action-help": {
    serviceId: null,
    en: "Help",
    fr: "Aide",
    zh: "帮助",
    accent: A.brand,
    category: "action",
    marks: [
      C(12, 12, 8.2, "soft"),
      P("M9.3 9.7a2.8 2.8 0 1 1 3.5 2.6c-.8.45-1.15 1-1.15 1.8"),
      C(11.7, 16.8, 0.75, "solid", { stroke: false }),
    ],
  },
  "action-mail": {
    serviceId: null,
    en: "Mail",
    fr: "Courriel",
    zh: "邮件",
    accent: A.burgundy,
    category: "action",
    marks: [R(3.4, 5.8, 17.2, 12.2, 1.6, "soft"), P("M3.6 7 12 12.6 20.4 7")],
  },
  "action-people": {
    serviceId: null,
    en: "People",
    fr: "Personnes",
    zh: "人员",
    accent: A.sky,
    category: "action",
    marks: [
      C(9, 8.8, 2),
      P("M5.2 16.6c.6-2 1.8-3 3.8-3s3.2 1 3.8 3"),
      C(15.6, 9.6, 1.65),
      P("M13.2 16.8c.35-1.4 1.15-2.15 2.4-2.15 1.3 0 2.1.75 2.5 2.15"),
    ],
  },
  "action-megaphone": {
    serviceId: null,
    en: "Campaigns",
    fr: "Campagnes",
    zh: "活动宣传",
    accent: A.orange,
    category: "action",
    marks: [
      P("M4 10.2h3.4l8.2-3.4v10.4l-8.2-3.4H4V10.2Z", "soft"),
      P("M7.2 13.6v3.3"),
      P("M17.4 9.2c1.3 1.15 1.3 4.45 0 5.6"),
    ],
  },
  "action-gift": {
    serviceId: "gifts",
    en: "Gifts",
    fr: "Cadeaux",
    zh: "礼物",
    accent: A.coral,
    category: "action",
    marks: [
      R(5, 11, 14, 8.2, 1.2, "soft"),
      R(4.2, 8, 15.6, 3.2, 0.8),
      P("M12 8v11.2"),
      P("M12 8.2C10.2 5.4 7.4 6.2 7.8 8.2"),
      P("M12 8.2c1.8-2.8 4.6-2 4.2 0"),
    ],
  },
  "action-lock": {
    serviceId: "privacy",
    en: "Privacy",
    fr: "Confidentialité",
    zh: "隐私",
    accent: A.slate,
    category: "action",
    marks: [P("M8 11V8.2a4 4 0 0 1 8 0V11"), R(5.8, 11, 12.4, 8.4, 1.6, "soft")],
  },
  "action-inspiration": {
    serviceId: "inspiration",
    en: "Inspiration",
    fr: "Inspiration",
    zh: "灵感",
    accent: A.gold,
    category: "action",
    marks: [
      P("M8.2 12.2 9.4 15.2 12.4 16.4 9.4 17.6 8.2 20.6 7 17.6 4 16.4 7 15.2Z", "solid"),
      P("M16.2 3.4 17 5.6 19.2 6.4 17 7.2 16.2 9.4 15.4 7.2 13.2 6.4 15.4 5.6Z", "soft"),
      P("M17.4 13.2 18 14.6 19.4 15.2 18 15.8 17.4 17.2 16.8 15.8 15.4 15.2 16.8 14.6Z", "solid"),
    ],
  },
  "action-admission": {
    serviceId: "admission",
    en: "QR admission",
    fr: "Admission QR",
    zh: "二维码入场",
    accent: A.cobalt,
    category: "action",
    marks: [
      R(5.2, 3.8, 9.2, 16.4, 1.2, "soft"),
      C(12.4, 12.2, 0.7, "solid", { stroke: false }),
      P("M16.2 6.2V4.4h1.8", "none", { motion: true }),
      P("M16.2 17.8v1.8h1.8", "none", { motion: true }),
      P("M20.4 6.2V4.4H18.6", "none", { motion: true }),
      P("M20.4 17.8v1.8H18.6", "none", { motion: true }),
    ],
  },
  "action-bookings": {
    serviceId: "bookings",
    en: "Bookings",
    fr: "Réservations",
    zh: "预订",
    accent: A.forest,
    category: "action",
    marks: [
      R(4, 5.2, 16, 14.4, 2, "soft"),
      P("M4 9.2h16"),
      P("M8 3.8v2.6"),
      P("M16 3.8v2.6"),
      P("M8.2 13.4 10.2 15.4 14.6 11"),
    ],
  },
  "action-receipt": {
    serviceId: null,
    en: "Receipt",
    fr: "Reçu",
    zh: "收据",
    accent: A.amber,
    category: "action",
    marks: [
      P("M7 3.4h10v16.4l-1.7-1.2-1.7 1.2-1.6-1.2-1.7 1.2-1.6-1.2L7 19.8V3.4Z", "soft"),
      P("M9.2 8h5.6"),
      P("M9.2 11h5.6"),
      P("M9.2 14h3.6"),
    ],
  },
  "action-package": {
    serviceId: null,
    en: "Orders",
    fr: "Commandes",
    zh: "订单",
    accent: A.orange,
    category: "action",
    marks: [
      P("M12 3.8 20 8 12 12.2 4 8 12 3.8Z", "soft"),
      P("M4 8v7.6l8 4.2 8-4.2V8"),
      P("M12 12.2v7.6"),
    ],
  },
  "action-flame": {
    serviceId: "funeral",
    en: "Memorial",
    fr: "Hommage",
    zh: "纪念",
    accent: A.burgundy,
    category: "action",
    marks: [
      P("M12 20.6c3.3 0 5.6-2.5 5.6-5.8 0-2.5-1.5-4.1-2.7-6-.2 1.6-1.5 2.3-2.2 1.2.5-2.2-.5-4.4-2.7-6.4-2.2 2.6-3.6 5-3.6 7.8 0 3.7 2.5 9.2 5.6 9.2Z", "soft"),
    ],
  },
  "action-close": {
    serviceId: null,
    en: "Close",
    fr: "Fermer",
    zh: "关闭",
    accent: A.slate,
    category: "action",
    marks: [P("M7 7 17 17"), P("M17 7 7 17")],
  },
  "action-menu": {
    serviceId: null,
    en: "Menu",
    fr: "Menu",
    zh: "菜单",
    accent: A.slate,
    category: "action",
    marks: [P("M5 7.2h14"), P("M5 12h14"), P("M5 16.8h14")],
  },
  "action-logout": {
    serviceId: null,
    en: "Sign out",
    fr: "Déconnexion",
    zh: "退出",
    accent: A.coral,
    category: "action",
    marks: [R(4.2, 4.2, 8.4, 15.6, 1.4, "soft"), P("M12.2 12h7.2"), P("M16.4 8.8 19.6 12 16.4 15.2")],
  },
  "action-warning": {
    serviceId: null,
    en: "Warning",
    fr: "Avertissement",
    zh: "警告",
    accent: A.amber,
    category: "status",
    marks: [P("M12 3.6 21.2 19.4H2.8L12 3.6Z", "soft"), P("M12 9.2v5"), C(12, 16.6, 0.7, "solid", { stroke: false })],
  },
  "action-refresh": {
    serviceId: null,
    en: "Retry",
    fr: "Réessayer",
    zh: "重试",
    accent: A.brand,
    category: "status",
    marks: [P("M19.2 12a7.2 7.2 0 1 1-2.1-5.1"), P("M17.2 3.2v4.3h-4.3")],
  },
  "action-inbox": {
    serviceId: null,
    en: "Empty",
    fr: "Vide",
    zh: "空",
    accent: A.slate,
    category: "status",
    marks: [P("M4 13 6.4 5.2h11.2L20 13v6.2H4V13Z", "soft"), P("M4 13h5.1l1.3 2.1h3.2l1.3-2.1H20")],
  },
  "qr-hub": {
    serviceId: "qr-hub",
    en: "QR hub",
    fr: "Centre QR",
    zh: "二维码中心",
    accent: A.cobalt,
    category: "service",
    marks: [
      R(4, 4, 16, 16, 2.2, "soft"),
      R(7, 7, 2.3, 2.3, 0.2, "solid", { stroke: false }),
      R(10.8, 7, 2.3, 2.3, 0.2, "solid", { stroke: false }),
      R(14.6, 7, 2.3, 2.3, 0.2, "solid", { stroke: false }),
      R(7, 10.8, 2.3, 2.3, 0.2, "solid", { stroke: false }),
      R(14.6, 10.8, 2.3, 2.3, 0.2, "solid", { stroke: false }),
      R(7, 14.6, 2.3, 2.3, 0.2, "solid", { stroke: false }),
      R(10.8, 14.6, 2.3, 2.3, 0.2, "solid", { stroke: false }),
    ],
  },
  "action-heart": {
    serviceId: null,
    en: "Saved",
    fr: "Enregistrés",
    zh: "已保存",
    accent: A.rose,
    category: "action",
    marks: [P("M12 19.2s-6.1-3.7-6.1-8A3.35 3.35 0 0 1 12 8.4a3.35 3.35 0 0 1 6.1 2.8c0 4.3-6.1 8-6.1 8Z", "soft")],
  },
  "action-card": {
    serviceId: "contributions",
    en: "Contributions",
    fr: "Contributions",
    zh: "贡献",
    accent: A.indigo,
    category: "action",
    marks: [R(3.2, 6, 17.6, 12, 2, "soft"), P("M3.2 9.6h17.6"), R(6.2, 12.2, 3.4, 2.5, 0.4, "solid")],
  },
  "action-banknote": {
    serviceId: null,
    en: "Payouts",
    fr: "Versements",
    zh: "付款",
    accent: A.deepGreen,
    category: "action",
    marks: [R(3.2, 6.4, 17.6, 11.2, 1.6, "soft"), C(12, 12, 2.3), P("M6.2 9.2h.1M17.6 14.8h.1")],
  },
  "action-archive": {
    serviceId: null,
    en: "Archive",
    fr: "Archives",
    zh: "归档",
    accent: A.slate,
    category: "action",
    marks: [R(3.2, 6.2, 17.6, 3, 0.6), R(4.2, 9.2, 15.6, 10.2, 1.2, "soft"), P("M9.6 13.2h4.8")],
  },
  "action-book": {
    serviceId: null,
    en: "Guide",
    fr: "Guide",
    zh: "指南",
    accent: A.burgundy,
    category: "action",
    marks: [
      P("M12 6.2c-.8-.8-2-1.4-3.6-1.4H5v13.4h3.6c1.5 0 2.6.4 3.4 1.2", "soft"),
      P("M12 6.2c.8-.8 2-1.4 3.6-1.4H19v13.4h-3.6c-1.5 0-2.6.4-3.4 1.2"),
    ],
  },
  "action-bloom": {
    serviceId: null,
    en: "Tribute",
    fr: "Hommage floral",
    zh: "致敬",
    accent: A.rose,
    category: "action",
    marks: [
      C(12, 12, 1.7, "solid", { stroke: false }),
      C(12, 7.2, 1.7, "soft"),
      C(12, 16.8, 1.7, "soft"),
      C(7.6, 9.6, 1.7, "soft"),
      C(16.4, 9.6, 1.7, "soft"),
      C(7.6, 14.4, 1.7, "soft"),
      C(16.4, 14.4, 1.7, "soft"),
    ],
  },
  "action-org": {
    serviceId: null,
    en: "Organization",
    fr: "Organisation",
    zh: "组织",
    accent: A.forest,
    category: "action",
    marks: [
      P("M4.4 20V9.2L12 4.6l7.6 4.6V20"),
      P("M10 20v-5h4v5"),
      P("M7.2 12.2h2.2M14.6 12.2h2.2"),
    ],
  },
  "action-plug": {
    serviceId: null,
    en: "Integrations",
    fr: "Intégrations",
    zh: "集成",
    accent: A.slate,
    category: "action",
    marks: [R(8.6, 4.6, 6.8, 6.2, 1, "soft"), P("M10.6 4.6V2.4"), P("M13.4 4.6V2.4"), P("M12 10.8v3.4c0 2.6 4.2 2.2 4.2 5")],
  },
  "action-clock": {
    serviceId: null,
    en: "Availability",
    fr: "Disponibilité",
    zh: "可用时间",
    accent: A.sky,
    category: "action",
    marks: [C(12, 12, 7.6, "soft"), P("M12 8v4.4l2.8 1.8")],
  },
  "action-star": {
    serviceId: null,
    en: "Reviews",
    fr: "Avis",
    zh: "评价",
    accent: A.gold,
    category: "action",
    marks: [P("m12 3.6 2.2 4.6 5.1.7-3.7 3.5.9 5-4.5-2.4-4.5 2.4.9-5-3.7-3.5 5.1-.7L12 3.6Z", "soft")],
  },
  "action-video": {
    serviceId: null,
    en: "Livestream",
    fr: "Direct",
    zh: "直播",
    accent: A.cobalt,
    category: "action",
    marks: [R(3.2, 6.4, 12.2, 11.2, 1.6, "soft"), P("M15.4 9.2 20.6 6.8v10.4L15.4 14.8V9.2Z")],
  },
  "action-layers": {
    serviceId: null,
    en: "Library",
    fr: "Bibliothèque",
    zh: "资料库",
    accent: A.electricBlue,
    category: "action",
    marks: [
      P("M12 4.2 20 8.4 12 12.6 4 8.4 12 4.2Z", "soft"),
      P("M6.2 12.2 12 15.2 17.8 12.2"),
      P("M6.2 15.6 12 18.6 17.8 15.6"),
    ],
  },
  "action-flyer": {
    serviceId: null,
    en: "Flyers",
    fr: "Prospectus",
    zh: "传单",
    accent: A.orange,
    category: "action",
    marks: [P("M6 3.6h8.2L18.4 7.8V20.4H6V3.6Z", "soft"), P("M14.2 3.6V7.8h4.2"), P("M8.4 12.2h7.2M8.4 15.2h5")],
  },
  "action-swatch": {
    serviceId: null,
    en: "Branding",
    fr: "Image de marque",
    zh: "品牌",
    accent: A.brand,
    category: "action",
    marks: [C(8.2, 10, 3.3, "soft"), C(14.4, 8.4, 3.3), C(13.6, 14.6, 3.3, "solid")],
  },
  "action-music": {
    serviceId: "music",
    en: "Music",
    fr: "Musique",
    zh: "音乐",
    accent: A.indigo,
    category: "action",
    marks: [
      P("M9 17.6V6.4l9-2v9.4"),
      C(7.2, 17.6, 1.9, "soft"),
      C(16.2, 13.8, 1.9, "soft"),
    ],
  },
  "action-mic": {
    serviceId: null,
    en: "Microphone",
    fr: "Micro",
    zh: "话筒",
    accent: A.slate,
    category: "action",
    marks: [R(9, 3.4, 6, 9.2, 3, "soft"), P("M7.4 10.2a4.6 4.6 0 0 0 9.2 0"), P("M12 14.8v3.4"), P("M8.6 18.4h6.8")],
  },
} as const satisfies Record<string, IconDefinition>;

export type CeleventicIconId = keyof typeof CELEVENTIC_ICONS;

export const CELEVENTIC_ICON_IDS = Object.keys(CELEVENTIC_ICONS) as CeleventicIconId[];

export function getCeleventicIcon(id: CeleventicIconId): IconDefinition {
  return CELEVENTIC_ICONS[id];
}

export function iconMessageKey(id: CeleventicIconId): string {
  return `icons.${id.replace(/-/g, "_")}`;
}

export function iconTranslationRows(): Array<{
  namespace: "icons";
  key: string;
  enValue: string;
  frValue: string;
}> {
  return CELEVENTIC_ICON_IDS.map((id) => {
    const icon = CELEVENTIC_ICONS[id];
    return {
      namespace: "icons" as const,
      key: id.replace(/-/g, "_"),
      enValue: icon.en,
      frValue: icon.fr,
    };
  });
}

export function iconZhMessages(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const id of CELEVENTIC_ICON_IDS) {
    out[iconMessageKey(id)] = CELEVENTIC_ICONS[id].zh;
  }
  return out;
}

/** Shell catalog and You-hub ids. One icon each. Unknown ids are omitted by callers. */
export const SURFACE_ICON: Record<string, CeleventicIconId> = {
  events: "events-calendar",
  invitations: "invitation-envelope",
  tickets: "ticketing-ticket",
  rsvp: "rsvp-reply",
  admission: "action-admission",
  studio: "studio-pen",
  marketplace: "marketplace-bag",
  venues: "venues-building",
  memory: "memory-vault",
  inspiration: "action-inspiration",
  workspace: "workspace-board",
  celeyou: "contact-card",
  "celeyou-nfc": "nfc-usb",
  celewallet: "wallet",
  celepay: "pay-qr",
  celeme: "celeme-bubble",
  celepocket: "ai-spark",
  privacy: "action-lock",
  settings: "action-settings",
  ticketing: "ticketing-ticket",
  vendors: "vendors-badge",
  seating: "seating-rows",
  analytics: "analytics-chart",
  celepalm: "celepalm",
  "celeyou-palm": "celepalm",
  celepass: "digital-ticket",
  celefind: "find-radar",
  celebusiness: "storefront",
  celerewards: "reward-star",
};

export function iconSilhouette(id: CeleventicIconId): string {
  return CELEVENTIC_ICONS[id].marks
    .map((mark) => {
      if (mark.d) return `p:${mark.d}`;
      if (mark.r != null) return `c:${mark.cx},${mark.cy},${mark.r}`;
      return `r:${mark.x},${mark.y},${mark.w},${mark.h},${mark.rx ?? 0}`;
    })
    .join("|");
}

const PROVENANCE =
  "Celeventic original icon. Drawn for the Celeventic visual identity. This file does not claim trademark registration and is not copied from a third-party icon library.";

export function renderIconSvg(
  id: CeleventicIconId,
  size: IconSize = 24,
  options?: { variant?: IconVariant; dark?: boolean }
): string {
  const icon = CELEVENTIC_ICONS[id];
  const variant = options?.variant ?? "duotone";
  const paint = options?.dark ? "#F8FAFC" : icon.accent;
  const body = icon.marks
    .map((mark) => {
      const color = variant === "mono" || variant === "inherit" ? "currentColor" : paint;
      const fill = mark.fill === "none" ? "none" : color;
      const opacity = mark.fill === "soft" && variant === "duotone" ? ' fill-opacity="0.34"' : "";
      const stroke = mark.stroke === false ? ' stroke="none"' : ' stroke="currentColor"';
      const dash = mark.dash ? ' stroke-dasharray="1.6 1.6"' : "";
      if (mark.d) {
        return `<path d="${mark.d}" fill="${fill}"${opacity}${stroke}${dash}/>`;
      }
      if (mark.r != null) {
        return `<circle cx="${mark.cx}" cy="${mark.cy}" r="${mark.r}" fill="${fill}"${opacity}${stroke}/>`;
      }
      return `<rect x="${mark.x}" y="${mark.y}" width="${mark.w}" height="${mark.h}" rx="${mark.rx ?? 0}" fill="${fill}"${opacity}${stroke}/>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<!-- ${PROVENANCE} -->\n<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" color="${icon.accent}" role="img" aria-label="${icon.en}">${body}</svg>\n`;
}
