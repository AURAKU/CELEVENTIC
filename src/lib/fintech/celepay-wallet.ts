/**
 * CelePay product identity.
 *
 * CelePay is the financial product. CeleWallet is its wallet feature:
 * the existing double-entry ledger, not a second ecosystem service.
 * Internal routes, tables, and flag keys stay on the celewallet namespace.
 * This module only maps public names and legacy entry points.
 * It does not post journals, invent balances, or enable live money.
 */

import { isAppLocale, type AppLocale } from "@/lib/i18n/constants";

export const CELEPAY_PRODUCT_NAME = "CelePay";
export const CELEPAY_PRODUCT_ID = "celepay" as const;
export const CELEWALLET_LEGACY_PRODUCT_ID = "celewallet" as const;
export const CELEPAY_CANONICAL_DASHBOARD_PATH = "/dashboard/celepay";
export const CELEWALLET_LEGACY_DASHBOARD_PATH = "/dashboard/celewallet";

/** Live-money flags already defined in the ecosystem registry. Defaults stay off. */
export const CELEPAY_LIVE_MONEY_FLAGS = [
  { key: "liveWallet", envVar: "ECOSYSTEM_LIVE_WALLET_ENABLED", defaultEnabled: false },
  {
    key: "liveInternalTransfers",
    envVar: "ECOSYSTEM_LIVE_INTERNAL_TRANSFERS_ENABLED",
    defaultEnabled: false,
  },
  {
    key: "liveExternalRails",
    envVar: "ECOSYSTEM_LIVE_EXTERNAL_RAILS_ENABLED",
    defaultEnabled: false,
  },
  {
    key: "liveMerchantCollections",
    envVar: "ECOSYSTEM_LIVE_MERCHANT_COLLECTIONS_ENABLED",
    defaultEnabled: false,
  },
] as const;

/** Sandbox flags. Default off. Turning them on is an environment decision, not this module. */
export const CELEPAY_SANDBOX_FLAGS = [
  { key: "sandboxWallet", envVar: "NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET", defaultEnabled: false },
  {
    key: "sandboxInternalTransfers",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P",
    defaultEnabled: false,
  },
  {
    key: "sandboxPaymentQr",
    envVar: "NEXT_PUBLIC_ECOSYSTEM_SANDBOX_PAY_QR",
    defaultEnabled: false,
  },
] as const;

export const CELEPAY_GATED_CAPABILITIES = [
  { id: "kyc", name: "KYC", status: "gated" },
  { id: "kyb", name: "KYB", status: "gated" },
  { id: "aml", name: "AML", status: "gated" },
  { id: "cards", name: "Cards", status: "gated" },
  { id: "cross_border", name: "Cross-border", status: "gated" },
  { id: "savings", name: "Savings", status: "gated" },
  { id: "investments", name: "Investments", status: "gated" },
  { id: "insurance", name: "Insurance", status: "gated" },
  { id: "credit", name: "Credit", status: "gated" },
  { id: "pos", name: "POS", status: "gated" },
  { id: "mobile_money", name: "Mobile Money", status: "gated" },
  { id: "bank_rails", name: "Bank rails", status: "gated" },
] as const;

export const CELEPAY_INTEGRATIONS = [
  {
    id: "celeyou",
    name: "CeleYou",
    role: "Recipient lookup by CeleYou handle, CeleID, verified phone, or receive QR. A profile is not a payment confirmation.",
    status: "identity_lookup",
    movesMoney: false,
  },
  {
    id: "celepalm",
    name: "CelePalm",
    role: "Eligible biometric inside CeleYou. Camera preview and enrollment stay gated. A palm scan is not debit authority.",
    status: "gated",
    movesMoney: false,
  },
  {
    id: "celepocket",
    name: "CelePocket",
    role: "Intelligence layer. Financial summaries are specified as read-only. CelePocket does not post journals.",
    status: "specified_not_a_rail",
    movesMoney: false,
  },
  {
    id: "celebusiness",
    name: "CeleBusiness",
    role: "Vendor booking status uses the existing vendor portal models. Payroll and live merchant collections stay gated.",
    status: "vendor_booking_status",
    movesMoney: false,
  },
  {
    id: "celerewards",
    name: "CeleRewards",
    role: "Non-cash points with a zero opening balance. Points do not post to this wallet journal, and redemption does not move GHS.",
    status: "points_ledger",
    movesMoney: false,
  },
  {
    id: "eventos",
    name: "EventOS",
    role: "Ticketing and invitation payments use the existing Payment records and event gift wallets. Those books stay separate from the CelePay wallet ledger.",
    status: "segregated",
    movesMoney: false,
  },
  {
    id: "marketplace",
    name: "Marketplace",
    role: "Settlement account types and fee contracts exist on the ledger. There is no live marketplace settlement rail in this release.",
    status: "gated",
    movesMoney: false,
  },
] as const;

export const CELEPAY_COPY = {
  walletProductLabel: {
    en: "{product} wallet",
    fr: "Portefeuille {product}",
    zh: "{product} 钱包",
  },
  dashboardIntro: {
    en: "{product} is the financial product. This page is its wallet: balances and transfers use the existing ledger. Live collections stay closed until regulatory clearance. This screen does not invent a balance.",
    fr: "{product} est le produit financier. Cette page est son portefeuille : les soldes et les virements utilisent le grand livre existant. Les encaissements réels restent fermés jusqu'à l'autorisation réglementaire. Cet écran n'invente aucun solde.",
    zh: "{product} 是金融产品。本页是它的钱包：余额与转账使用现有分类账。在获得监管许可之前，真实收款保持关闭。此页面不会编造余额。",
  },
  sandboxQrStatus: {
    en: "Sandbox payment QR: {state}",
    fr: "QR de paiement bac à sable : {state}",
    zh: "沙盒收款码：{state}",
  },
  liveCollectionsStatus: {
    en: "Live {product} collections: {state}",
    fr: "Encaissements réels {product} : {state}",
    zh: "{product} 真实收款：{state}",
  },
  flagOff: {
    en: "off",
    fr: "désactivé",
    zh: "关闭",
  },
  sandboxQrOn: {
    en: "enabled (namespaced QR only)",
    fr: "activé (QR à espace de noms uniquement)",
    zh: "已开启（仅限命名空间二维码）",
  },
  failClosed: {
    en: "fail-closed",
    fr: "fermé par défaut",
    zh: "故障关闭",
  },
  liveUnexpected: {
    en: "on — investigate",
    fr: "activé — à examiner",
    zh: "已开启 — 需核查",
  },
  phaseNote: {
    en: "Phase 10.3 collections stay gated. This page does not move real money.",
    fr: "Les encaissements de la phase 10.3 restent sous contrôle. Cette page ne déplace pas d'argent réel.",
    zh: "第 10.3 阶段收款保持受限。本页不会划转真实资金。",
  },
  openScan: {
    en: "Open Scan",
    fr: "Ouvrir le scan",
    zh: "打开扫描",
  },
  sandboxBannerTitle: {
    en: "{product} wallet — sandbox (no real money)",
    fr: "Portefeuille {product} — bac à sable (aucun argent réel)",
    zh: "{product} 钱包 — 沙盒（无真实资金）",
  },
  serviceStatusLabel: {
    en: "{product} wallet status",
    fr: "État du portefeuille {product}",
    zh: "{product} 钱包状态",
  },
  unavailableTitle: {
    en: "{product} wallet is temporarily unavailable",
    fr: "Le portefeuille {product} est temporairement indisponible",
    zh: "{product} 钱包暂时不可用",
  },
  loadErrorTitle: {
    en: "{product} wallet could not load",
    fr: "Le portefeuille {product} n'a pas pu se charger",
    zh: "{product} 钱包无法加载",
  },
  personalWallet: {
    en: "{name} · {product} wallet",
    fr: "{name} · Portefeuille {product}",
    zh: "{name} · {product} 钱包",
  },
  summaryError: {
    en: "Unable to load the {product} wallet",
    fr: "Impossible de charger le portefeuille {product}",
    zh: "无法加载 {product} 钱包",
  },
  networkError: {
    en: "Network error while connecting to the {product} wallet ledger.",
    fr: "Erreur réseau lors de la connexion au grand livre du portefeuille {product}.",
    zh: "连接 {product} 钱包分类账时出现网络错误。",
  },
  payoutsGated: {
    en: "External bank and Mobile Money payouts stay off while the {product} wallet runs in sandbox.",
    fr: "Les virements vers une banque ou le Mobile Money restent désactivés tant que le portefeuille {product} est en bac à sable.",
    zh: "在 {product} 钱包处于沙盒时，外部银行与移动支付出款保持关闭。",
  },
  internalTransfers: {
    en: "Sandbox transfers inside the {product} wallet, posted as one double-entry journal with a receipt.",
    fr: "Virements bac à sable dans le portefeuille {product}, inscrits en une écriture en partie double avec reçu.",
    zh: "{product} 钱包内的沙盒转账，以一笔复式分录入账并出具收据。",
  },
  emptyTransfers: {
    en: "No {product} wallet transfers yet",
    fr: "Aucun virement du portefeuille {product} pour le moment",
    zh: "尚无 {product} 钱包转账",
  },
  pinDisclosure: {
    en: "Every outgoing {product} wallet transfer requires an explicit 4–6 digit Payment PIN bound to the recipient, amount, and session.",
    fr: "Chaque virement sortant du portefeuille {product} exige un code PIN de paiement de 4 à 6 chiffres lié au destinataire, au montant et à la session.",
    zh: "每笔 {product} 钱包转出都需要一个与收款人、金额和会话绑定的 4–6 位支付 PIN。",
  },
  platformFee: {
    en: "{product} wallet platform fee",
    fr: "Frais de plateforme du portefeuille {product}",
    zh: "{product} 钱包平台费",
  },
  receiveTitle: {
    en: "Receive {product} wallet funds (sandbox)",
    fr: "Recevoir des fonds du portefeuille {product} (bac à sable)",
    zh: "接收 {product} 钱包资金（沙盒）",
  },
  receiptDescription: {
    en: "Generated from the existing {product} wallet ledger. This screen does not create a second balance.",
    fr: "Produit à partir du grand livre existant du portefeuille {product}. Cet écran ne crée pas un second solde.",
    zh: "由现有 {product} 钱包分类账生成。此界面不会创建第二套余额。",
  },
  sectionsLabel: {
    en: "{product} wallet sections",
    fr: "Sections du portefeuille {product}",
    zh: "{product} 钱包分区",
  },
  adminTitle: {
    en: "{product} wallet command centre",
    fr: "Centre de commande du portefeuille {product}",
    zh: "{product} 钱包指挥中心",
  },
  adminUnavailable: {
    en: "The {product} wallet ledger is not reachable. The regulatory gate remains locked; this panel is readiness-only.",
    fr: "Le grand livre du portefeuille {product} est injoignable. Le verrou réglementaire reste fermé ; ce panneau sert uniquement à la préparation.",
    zh: "无法连接 {product} 钱包分类账。监管闸门保持锁定；此面板仅用于就绪检查。",
  },
  adminNavPayments: {
    en: "{product} payments",
    fr: "Paiements {product}",
    zh: "{product} 付款",
  },
  ledgerUnavailable: {
    en: "The {product} wallet ledger is currently unavailable.",
    fr: "Le grand livre du portefeuille {product} est actuellement indisponible.",
    zh: "{product} 钱包分类账当前不可用。",
  },
  internalFeeDisclosure: {
    en: "Eligible internal {product} wallet transfer: 0.00 platform transfer fee.",
    fr: "Virement interne admissible du portefeuille {product} : frais de plateforme 0,00.",
    zh: "符合条件的 {product} 钱包内部转账：平台转账费 0.00。",
  },
  operatorLedgerLine: {
    en: "The {product} wallet ledger (internal namespace celewallet) requires an isolated PostgreSQL 16 database (CELEWALLET_DATABASE_URL).",
    fr: "Le grand livre du portefeuille {product} (espace de noms interne celewallet) exige une base PostgreSQL 16 isolée (CELEWALLET_DATABASE_URL).",
    zh: "{product} 钱包分类账（内部命名空间 celewallet）需要独立的 PostgreSQL 16 数据库（CELEWALLET_DATABASE_URL）。",
  },
  operatorKeepLocked: {
    en: "Keep the regulatory / live-money gate locked until written BoG/PSP approval.",
    fr: "Gardez le verrou réglementaire et l'argent réel fermés jusqu'à une approbation écrite de la BoG ou d'un PSP.",
    zh: "在获得加纳央行或支付服务商的书面批准之前，监管与真实资金闸门保持锁定。",
  },
  operatorRedis: {
    en: "High-risk PIN and transfer rate limits require Redis (REDIS_URL) in production.",
    fr: "Les limites de débit du PIN et des virements à haut risque exigent Redis (REDIS_URL) en production.",
    zh: "生产环境中，高风险 PIN 与转账限流需要 Redis（REDIS_URL）。",
  },
  operatorNoSqlite: {
    en: "Do not point the {product} wallet ledger at the Hostinger SQLite production.db file.",
    fr: "Ne pointez pas le grand livre du portefeuille {product} vers le fichier SQLite production.db d'Hostinger.",
    zh: "不要将 {product} 钱包分类账指向 Hostinger 的 SQLite production.db 文件。",
  },
  operatorPreferStaging: {
    en: "Prefer AWS staging / AWS-1 for {product} wallet sandbox operations before any live enablement.",
    fr: "Préférez le préproduction AWS / AWS-1 pour le bac à sable du portefeuille {product} avant toute activation réelle.",
    zh: "在启用真实资金之前，请优先使用 AWS 预发 / AWS-1 进行 {product} 钱包沙盒操作。",
  },
  hostingerLedgerCheck: {
    en: "SEPARATE — does not host the {product} wallet ledger",
    fr: "SÉPARÉ — n'héberge pas le grand livre du portefeuille {product}",
    zh: "独立 — 不托管 {product} 钱包分类账",
  },
  draftsHeading: {
    en: "Drafts",
    fr: "Brouillons",
    zh: "草稿",
  },
  draftsNoMoney: {
    en: "No money has moved.",
    fr: "Aucun argent n'a été déplacé.",
    zh: "没有资金发生变动。",
  },
  draftsEmpty: {
    en: "No payment drafts yet.",
    fr: "Aucun brouillon de paiement pour le moment.",
    zh: "尚无付款草稿。",
  },
  draftsPageEmpty: {
    en: "No drafts on this page.",
    fr: "Aucun brouillon sur cette page.",
    zh: "此页没有草稿。",
  },
  draftStatus: {
    en: "Draft",
    fr: "Brouillon",
    zh: "草稿",
  },
  draftAmountUnset: {
    en: "Amount not set",
    fr: "Montant non défini",
    zh: "未设置金额",
  },
  draftAmount: {
    en: "{amount} {currency}",
    fr: "{amount} {currency}",
    zh: "{amount} {currency}",
  },
  draftRecipient: {
    en: "Recipient {recipient}",
    fr: "Destinataire {recipient}",
    zh: "收款人 {recipient}",
  },
  draftExpires: {
    en: "Expires {expires}",
    fr: "Expire {expires}",
    zh: "到期 {expires}",
  },
  draftCancel: {
    en: "Cancel draft",
    fr: "Annuler le brouillon",
    zh: "取消草稿",
  },
  draftCancelFailed: {
    en: "The draft could not be cancelled. No money has moved.",
    fr: "Le brouillon n'a pas pu être annulé. Aucun argent n'a été déplacé.",
    zh: "草稿无法取消。没有资金发生变动。",
  },
} as const satisfies Record<string, Record<AppLocale, string>>;

export type CelePayCopyKey = keyof typeof CELEPAY_COPY;

function fill(template: string, params?: Record<string, string | number>): string {
  if (!params) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    params[key] === undefined ? `{${key}}` : String(params[key])
  );
}

export function resolveCelePayLocale(locale: string | null | undefined): AppLocale {
  if (!locale) return "en";
  const base = locale.trim().toLowerCase().split(/[-_]/)[0] ?? "";
  return isAppLocale(base) ? base : "en";
}

export function celepayCopy(
  key: CelePayCopyKey,
  locale?: string | null,
  params?: Record<string, string | number>
): string {
  const resolved = resolveCelePayLocale(locale);
  return fill(CELEPAY_COPY[key][resolved], params);
}

/** Compact token for alias checks: "Cele Wallet" and "cele-wallet" both become "celewallet". */
export function compactCelePayToken(value: string): string {
  return value.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function isLegacyCeleWalletName(value: string): boolean {
  return compactCelePayToken(value) === CELEWALLET_LEGACY_PRODUCT_ID;
}

/**
 * Map a legacy CeleWallet product id or display name to CelePay.
 * Unrelated names are returned unchanged. Blank input resolves to CelePay.
 */
export function resolveCelePayDisplayName(value: string | null | undefined): string {
  if (value == null || value.trim() === "") return CELEPAY_PRODUCT_NAME;
  const compact = compactCelePayToken(value);
  if (compact === CELEWALLET_LEGACY_PRODUCT_ID || compact === CELEPAY_PRODUCT_ID) {
    return CELEPAY_PRODUCT_NAME;
  }
  return value.trim();
}

export function resolveCelePayProductId(value: string | null | undefined): string {
  if (value == null || value.trim() === "") return CELEPAY_PRODUCT_ID;
  const compact = compactCelePayToken(value);
  if (compact === CELEWALLET_LEGACY_PRODUCT_ID || compact === CELEPAY_PRODUCT_ID) {
    return CELEPAY_PRODUCT_ID;
  }
  return value.trim();
}

function applyQuery(
  params: URLSearchParams,
  query: Record<string, string | string[] | undefined> | undefined
) {
  if (!query) return;
  for (const [key, value] of Object.entries(query)) {
    if (value === undefined) continue;
    params.delete(key);
    const values = Array.isArray(value) ? value : [value];
    for (const item of values) params.append(key, item);
  }
}

/**
 * Alias the legacy CeleWallet dashboard onto the CelePay dashboard.
 * Query strings such as action=receive are preserved. Other paths are unchanged.
 */
export function resolveCelePayDashboardPath(
  input: string,
  query?: Record<string, string | string[] | undefined>
): string {
  const trimmed = input.trim();
  if (!trimmed) return CELEPAY_CANONICAL_DASHBOARD_PATH;

  let hash = "";
  let withoutHash = trimmed;
  const hashAt = trimmed.indexOf("#");
  if (hashAt >= 0) {
    hash = trimmed.slice(hashAt);
    withoutHash = trimmed.slice(0, hashAt);
  }

  let pathname = withoutHash;
  let inlineQuery = "";
  const queryAt = withoutHash.indexOf("?");
  if (queryAt >= 0) {
    pathname = withoutHash.slice(0, queryAt);
    inlineQuery = withoutHash.slice(queryAt + 1);
  }

  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");

  const isFinancialDashboard =
    pathname === CELEWALLET_LEGACY_DASHBOARD_PATH ||
    pathname === CELEPAY_CANONICAL_DASHBOARD_PATH;

  if (!isFinancialDashboard) return trimmed;

  const params = new URLSearchParams(inlineQuery);
  applyQuery(params, query);
  const qs = params.toString();
  return `${CELEPAY_CANONICAL_DASHBOARD_PATH}${qs ? `?${qs}` : ""}${hash}`;
}

export function celepayApiProduct(locale?: string | null) {
  return {
    name: CELEPAY_PRODUCT_NAME,
    feature: "wallet" as const,
    featureLabel: celepayCopy("walletProductLabel", locale, { product: CELEPAY_PRODUCT_NAME }),
    legacyProductId: CELEWALLET_LEGACY_PRODUCT_ID,
    legacyRoute: CELEWALLET_LEGACY_DASHBOARD_PATH,
    canonicalRoute: CELEPAY_CANONICAL_DASHBOARD_PATH,
    liveMoney: "gated" as const,
  };
}
