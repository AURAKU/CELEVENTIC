/**
 * Unified Celeventic seller economy — business categories and account roles.
 *
 * One Celeventic account. Specialized workspaces reuse existing Vendor,
 * CommerceMerchant, DesignerProfile, and Event organizer records.
 * Do not create a second storefront, template registry, wallet, or ledger.
 */

export const SELLER_BUSINESS_CATEGORIES = [
  "CREATOR_TEMPLATE",
  "VENDOR_SERVICE",
  "MERCHANT_PRODUCT",
  "WHOLESALE",
  "SERVICE_BOOKING",
  "EVENT_TICKET",
] as const;

export type SellerBusinessCategory = (typeof SELLER_BUSINESS_CATEGORIES)[number];

export const SELLER_ACCOUNT_ROLES = [
  "CREATOR",
  "VENDOR",
  "MERCHANT",
  "WHOLESALER",
  "SERVICE_PROVIDER",
  "EVENT_ORGANIZER",
] as const;

export type SellerAccountRole = (typeof SELLER_ACCOUNT_ROLES)[number];

export const SELLER_ROLE_STATUS = ["ACTIVE", "PENDING", "SUSPENDED", "INELIGIBLE"] as const;
export type SellerRoleStatus = (typeof SELLER_ROLE_STATUS)[number];

/** Founder-approved default for qualifying template sales. Admin may change this. */
export const TEMPLATE_SALE_DEFAULT_CREATOR_SHARE_BPS = 8_500;
export const TEMPLATE_SALE_DEFAULT_PLATFORM_SHARE_BPS = 1_500;

/**
 * Independent per-category defaults.
 * Template sales: founder-approved 15/85.
 * Vendor bookings already operate at 10% platform (MarketplaceCommissionRule).
 * Event tickets already operate at 5% platform (pricing.ticket_commission).
 * Merchant / wholesale have no live money rail — policy exists, application stays gated.
 */
export const CATEGORY_DEFAULT_SHARES_BPS: Record<
  SellerBusinessCategory,
  { creatorShareBps: number; platformShareBps: number; holdDays: number }
> = {
  CREATOR_TEMPLATE: { creatorShareBps: 8_500, platformShareBps: 1_500, holdDays: 7 },
  VENDOR_SERVICE: { creatorShareBps: 9_000, platformShareBps: 1_000, holdDays: 7 },
  SERVICE_BOOKING: { creatorShareBps: 9_000, platformShareBps: 1_000, holdDays: 7 },
  EVENT_TICKET: { creatorShareBps: 9_500, platformShareBps: 500, holdDays: 0 },
  MERCHANT_PRODUCT: { creatorShareBps: 8_500, platformShareBps: 1_500, holdDays: 7 },
  WHOLESALE: { creatorShareBps: 8_500, platformShareBps: 1_500, holdDays: 7 },
};

export const DEFAULT_AGREEMENT_IDS: Record<SellerBusinessCategory, string> = {
  CREATOR_TEMPLATE: "agr_default_creator_template_15_85",
  VENDOR_SERVICE: "agr_default_vendor_service_10",
  SERVICE_BOOKING: "agr_default_service_booking_10",
  EVENT_TICKET: "agr_default_event_ticket_5",
  MERCHANT_PRODUCT: "agr_default_merchant_product_15_85",
  WHOLESALE: "agr_default_wholesale_15_85",
};

export function isSellerBusinessCategory(value: unknown): value is SellerBusinessCategory {
  return typeof value === "string" && (SELLER_BUSINESS_CATEGORIES as readonly string[]).includes(value);
}

export function isSellerAccountRole(value: unknown): value is SellerAccountRole {
  return typeof value === "string" && (SELLER_ACCOUNT_ROLES as readonly string[]).includes(value);
}

export function categoryForTemplateProductType(_productType?: string | null): SellerBusinessCategory {
  return "CREATOR_TEMPLATE";
}

export const LIVE_MONEY_CATEGORIES: readonly SellerBusinessCategory[] = [
  "CREATOR_TEMPLATE",
  "VENDOR_SERVICE",
  "SERVICE_BOOKING",
  "EVENT_TICKET",
];

export const POLICY_ONLY_CATEGORIES: readonly SellerBusinessCategory[] = ["MERCHANT_PRODUCT", "WHOLESALE"];

export function categoryIsLiveMoney(category: SellerBusinessCategory): boolean {
  return (LIVE_MONEY_CATEGORIES as readonly string[]).includes(category);
}
