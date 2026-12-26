/**
 * Customer-facing product boundaries.
 *
 * These names are the public product identities. Internal namespaces,
 * ledgers, and historical URLs stay in place. This module does not merge
 * financial books or rewrite identity records.
 */

export const CELEPAY_CUSTOMER_PATH = "/dashboard/celepay";
export const CELEWALLET_LEGACY_PATH = "/dashboard/celewallet";
export const CELEYOU_CUSTOMER_PATH = "/dashboard/business-card";
export const CELEID_LEGACY_ROOT = "/dashboard/celeid";
export const CELEPALM_CUSTOMER_PATH = "/dashboard/celeid/celepalm";
export const CELEME_CUSTOMER_PATH = "/dashboard/messages";
export const CELEPOCKET_CUSTOMER_PATH = "/dashboard/celepocket";
export const CELEFIND_CUSTOMER_PATH = "/dashboard/celefind";
export const CELEMARKET_CUSTOMER_PATH = "/celemarket";
export const CELEMARKET_WORKSPACE_PATH = "/dashboard/celemarket";
export const CELEMARKET_MARKETPLACE_ALIAS = "/marketplace";
export const CELEBUSINESS_LEGACY_PATH = "/dashboard/celebusiness";

export const PRODUCT_BOUNDARIES = {
  celeme: {
    id: "celeme",
    displayName: "CeleMe",
    role: "messenger",
    summary:
      "Celeventic’s intelligent communication, messaging, and social connectivity application (CeleMessenger).",
    customerPath: CELEME_CUSTOMER_PATH,
    aliases: [],
    owns: ["private_messages", "groups", "voice_notes", "receipts", "calls_gated"],
    doesNotOwn: ["account_login", "digital_cards", "payments", "government_id"],
  },
  celepocket: {
    id: "celepocket",
    displayName: "CelePocket",
    role: "personal_intelligence",
    summary:
      "Embedded personal intelligence for the Celeventic ecosystem — companion, context, and permitted actions. Not a separate CeleAI product.",
    customerPath: CELEPOCKET_CUSTOMER_PATH,
    aliases: ["/dashboard/ai-planner"],
    owns: ["briefing", "habits", "reminders", "local_memory"],
    doesNotOwn: ["payments", "account_lifecycle", "digital_cards"],
  },
  celepay: {
    id: "celepay",
    displayName: "CelePay",
    role: "payments_wallet",
    summary:
      "Unified payments and wallet. CeleWallet is the integrated balance, stored-value, and ledger capability.",
    customerPath: CELEPAY_CUSTOMER_PATH,
    aliases: [CELEWALLET_LEGACY_PATH],
    ledgerNamespace: "celewallet",
    owns: [
      "scan_pay",
      "send",
      "receive",
      "add_money",
      "balances",
      "requests",
      "merchant_payments",
      "history",
      "insights",
      "eligible_withdrawals",
      "refunds",
    ],
    doesNotOwn: ["event_gift_wallets", "rewards_points"],
  },
  celeyou: {
    id: "celeyou",
    displayName: "CeleYou",
    role: "digital_card_nfc_id",
    summary:
      "Unified digital card, NFC, QR, and platform identification. Not a government identity credential.",
    customerPath: CELEYOU_CUSTOMER_PATH,
    aliases: [CELEID_LEGACY_ROOT],
    owns: ["digital_cards", "nfc", "qr_share", "credentials", "platform_identification"],
    doesNotOwn: ["government_id", "payments", "account_login"],
    governmentCredential: false,
  },
  celefind: {
    id: "celefind",
    displayName: "CeleFind",
    role: "finding",
    summary: "Intelligent finding, recovery marks, and accessory discovery.",
    customerPath: CELEFIND_CUSTOMER_PATH,
    aliases: [],
    owns: ["device_registry", "lost_mode", "recovery"],
    doesNotOwn: ["live_tracking_until_certified"],
  },
  celepalm: {
    id: "celepalm",
    displayName: "CelePalm",
    role: "biometric",
    summary: "Biometric authentication and authorization inside CeleYou.",
    customerPath: CELEPALM_CUSTOMER_PATH,
    aliases: [],
    parent: "celeyou",
    owns: ["palm_enrollment", "palm_consent"],
    doesNotOwn: ["debit_authority", "government_id"],
  },
  celemarket: {
    id: "celemarket",
    displayName: "CeleMarket",
    role: "commerce",
    summary:
      "Unified commerce and business ecosystem. Marketplace, shop, vendor portal, and CeleBusiness remain aliases. Business Workspace is the merchant OS inside CeleMarket.",
    customerPath: CELEMARKET_CUSTOMER_PATH,
    aliases: [CELEMARKET_MARKETPLACE_ALIAS, "/shop", CELEBUSINESS_LEGACY_PATH, "/dashboard/vendor-portal"],
    owns: ["discovery", "storefronts", "workspace", "wholesale_rfq", "group_buy"],
    doesNotOwn: ["event_gift_wallets", "ticketing_ledgers", "celepay_ledger", "celeyou_hardware_engine"],
  },
} as const;

export type ProductBoundaryId = keyof typeof PRODUCT_BOUNDARIES;

const STANDALONE_LAUNCHER_EXCLUSIONS = new Set(["celewallet", "celeid", "celebusiness"]);

/** Products that must not appear as a second customer app tile. */
export function isStandaloneLauncherExclusion(productId: string): boolean {
  return STANDALONE_LAUNCHER_EXCLUSIONS.has(productId);
}

function splitPath(input: string): { pathname: string; search: string; hash: string } {
  const trimmed = input.trim();
  let hash = "";
  let withoutHash = trimmed;
  const hashAt = trimmed.indexOf("#");
  if (hashAt >= 0) {
    hash = trimmed.slice(hashAt);
    withoutHash = trimmed.slice(0, hashAt);
  }
  let pathname = withoutHash;
  let search = "";
  const queryAt = withoutHash.indexOf("?");
  if (queryAt >= 0) {
    pathname = withoutHash.slice(0, queryAt);
    search = withoutHash.slice(queryAt);
  }
  if (!pathname.startsWith("/")) pathname = `/${pathname}`;
  if (pathname.length > 1) pathname = pathname.replace(/\/+$/, "");
  return { pathname, search, hash };
}

/**
 * Map a legacy CeleID root onto CeleYou. Nested CelePalm URLs stay put.
 * Query strings are preserved.
 */
export function resolveCeleYouDashboardPath(input: string): string {
  const { pathname, search, hash } = splitPath(input);
  if (pathname === CELEID_LEGACY_ROOT) {
    return `${CELEYOU_CUSTOMER_PATH}${search}${hash}`;
  }
  return `${pathname}${search}${hash}` || input;
}

export function isCelePalmHistoricalPath(input: string): boolean {
  return splitPath(input).pathname === CELEPALM_CUSTOMER_PATH || splitPath(input).pathname.startsWith(`${CELEPALM_CUSTOMER_PATH}/`);
}
