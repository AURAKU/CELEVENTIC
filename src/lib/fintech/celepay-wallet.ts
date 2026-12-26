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
    en: "Scan & Pay, send, receive, add money, balances, and drafts — in one CelePay place.",
    fr: "Scanner et payer, envoyer, recevoir, recharger, soldes et brouillons — au même endroit CelePay.",
    zh: "扫码支付、转账、收款、充值、余额与草稿，集中在 CelePay。",
  },
  sandboxQrStatus: {
    en: "Payment QR: {state}",
    fr: "QR de paiement : {state}",
    zh: "收款码：{state}",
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
    en: "locked",
    fr: "verrouillé",
    zh: "已锁定",
  },
  liveUnexpected: {
    en: "on — investigate",
    fr: "activé — à examiner",
    zh: "已开启 — 需核查",
  },
  phaseNote: {
    en: "Bank deposits and withdrawals open when your account is approved.",
    fr: "Les dépôts et retraits bancaires s'ouvrent lorsque votre compte est approuvé.",
    zh: "账户获批后即可使用银行充值与提现。",
  },
  openScan: {
    en: "Scan to pay",
    fr: "Scanner pour payer",
    zh: "扫码支付",
  },
  openReceive: {
    en: "Receive",
    fr: "Recevoir",
    zh: "收款",
  },
  openSend: {
    en: "Send",
    fr: "Envoyer",
    zh: "转账",
  },
  openAddMoney: {
    en: "Add money",
    fr: "Ajouter de l’argent",
    zh: "充值",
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
    en: "Couldn't reach your {product} wallet. Check your connection and try again.",
    fr: "Impossible de joindre votre portefeuille {product}. Vérifiez votre connexion et réessayez.",
    zh: "无法连接您的 {product} 钱包。请检查网络后重试。",
  },
  payoutsGated: {
    en: "Withdrawals to bank or Mobile Money open when your account is approved for payouts.",
    fr: "Les retraits vers une banque ou le Mobile Money s'ouvrent lorsque votre compte est approuvé pour les paiements sortants.",
    zh: "账户获批出款后，即可提现至银行或移动支付。",
  },
  internalTransfers: {
    en: "Send to other Celeventic members. Every transfer comes with a receipt.",
    fr: "Envoyez à d'autres membres Celeventic. Chaque virement génère un reçu.",
    zh: "向其他 Celeventic 成员转账。每笔转账都会出具收据。",
  },
  emptyTransfers: {
    en: "No {product} transfers yet",
    fr: "Aucun virement {product} pour le moment",
    zh: "尚无 {product} 转账",
  },
  pinDisclosure: {
    en: "Outgoing transfers need your 4–6 digit payment PIN.",
    fr: "Les virements sortants nécessitent votre code PIN de paiement à 4–6 chiffres.",
    zh: "转出需要您的 4–6 位支付 PIN。",
  },
  platformFee: {
    en: "{product} platform fee",
    fr: "Frais de plateforme {product}",
    zh: "{product} 平台费",
  },
  receiveTitle: {
    en: "Receive with {product}",
    fr: "Recevoir avec {product}",
    zh: "使用 {product} 收款",
  },
  receiptDescription: {
    en: "Official {product} transfer receipt.",
    fr: "Reçu officiel de virement {product}.",
    zh: "{product} 官方转账收据。",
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
    en: "Payment drafts",
    fr: "Brouillons de paiement",
    zh: "付款草稿",
  },
  draftsNoMoney: {
    en: "Drafts you've started. Complete a payment from Send or Scan.",
    fr: "Brouillons que vous avez commencés. Finalisez un paiement via Envoyer ou Scanner.",
    zh: "您已开始的草稿。请通过转账或扫码完成付款。",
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
    en: "Couldn't cancel this draft. Please try again.",
    fr: "Impossible d'annuler ce brouillon. Veuillez réessayer.",
    zh: "无法取消此草稿。请重试。",
  },
  payableHeading: {
    en: "Requests to pay",
    fr: "Demandes à payer",
    zh: "待支付请求",
  },
  payableEmpty: {
    en: "No payment requests waiting for you.",
    fr: "Aucune demande de paiement en attente.",
    zh: "没有待您支付的请求。",
  },
  payableOwner: {
    en: "From {owner}",
    fr: "De {owner}",
    zh: "来自 {owner}",
  },
  payablePin: {
    en: "PIN",
    fr: "PIN",
    zh: "PIN",
  },
  payablePay: {
    en: "Pay from sandbox wallet",
    fr: "Payer depuis le portefeuille bac à sable",
    zh: "从沙盒钱包支付",
  },
  payableFailed: {
    en: "This sandbox payment could not be completed.",
    fr: "Ce paiement bac à sable n’a pas pu être effectué.",
    zh: "无法完成此次沙盒付款。",
  },
  payableSandbox: {
    en: "Sandbox only. Live money stays off. A PIN authorizes the wallet transfer.",
    fr: "Bac à sable uniquement. L’argent réel reste désactivé. Un PIN autorise le virement.",
    zh: "仅限沙盒。真实资金保持关闭。PIN 用于授权钱包转账。",
  },
  gatedUnavailable: {
    en: "Unavailable",
    fr: "Indisponible",
    zh: "不可用",
  },
  depositsGated: {
    en: "MoMo / Bank Deposit",
    fr: "Dépôt MoMo / banque",
    zh: "MoMo / 银行充值",
  },
  withdrawalsGated: {
    en: "Withdraw Funds",
    fr: "Retirer des fonds",
    zh: "提现",
  },
  pageOf: {
    en: "Page {page} of {pages}",
    fr: "Page {page} sur {pages}",
    zh: "第 {page} 页，共 {pages} 页",
  },
  pagePrevious: {
    en: "Previous",
    fr: "Précédent",
    zh: "上一页",
  },
  pageNext: {
    en: "Next",
    fr: "Suivant",
    zh: "下一页",
  },
  receiveQrTitle: {
    en: "Receive code",
    fr: "Code de réception",
    zh: "收款码",
  },
  merchantQrTitle: {
    en: "Merchant collection code",
    fr: "Code d’encaissement marchand",
    zh: "商家收款码",
  },
  requestQrTitle: {
    en: "Payment request",
    fr: "Demande de paiement",
    zh: "付款请求",
  },
  invoiceQrTitle: {
    en: "Invoice code",
    fr: "Code de facture",
    zh: "发票码",
  },
  receiveQrBody: {
    en: "This code identifies a recipient. It does not take money. Confirm the person in CelePay if you choose to send an eligible transfer.",
    fr: "Ce code identifie un destinataire. Il ne prélève pas d’argent. Confirmez la personne dans CelePay si vous choisissez d’envoyer un virement éligible.",
    zh: "此代码仅标识收款人，不会扣款。如需发送符合条件的转账，请在 CelePay 中确认对方。",
  },
  receiveQrInvalid: {
    en: "This receive code is not valid",
    fr: "Ce code de réception n’est pas valide",
    zh: "此收款码无效",
  },
  receiveQrInvalidBody: {
    en: "It does not authorize a payment.",
    fr: "Il n’autorise aucun paiement.",
    zh: "它不能授权付款。",
  },
  receiveQrContinue: {
    en: "Continue in CelePay",
    fr: "Continuer dans CelePay",
    zh: "在 CelePay 中继续",
  },
  receiveQrHome: {
    en: "Go to Celeventic",
    fr: "Aller sur Celeventic",
    zh: "前往 Celeventic",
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
