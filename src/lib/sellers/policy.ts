/**
 * Unified commission policy. Template sales default to founder-approved 15/85.
 * Rates stay admin-configurable per business category, product type, and template.
 * Historical TemplateSale snapshots are never rewritten.
 */

import {
  type CommissionAgreementSnapshot,
  COMMISSION_BPS_DENOMINATOR,
  DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
  DEFAULT_ACTIVE_PLATFORM_SHARE_BPS,
} from "@/lib/creators/commission";
import {
  CATEGORY_DEFAULT_SHARES_BPS,
  DEFAULT_AGREEMENT_IDS,
  SELLER_BUSINESS_CATEGORIES,
  type SellerBusinessCategory,
  isSellerBusinessCategory,
} from "./categories";

export function defaultAgreementForCategory(
  category: SellerBusinessCategory,
  at = new Date()
): CommissionAgreementSnapshot {
  const shares = CATEGORY_DEFAULT_SHARES_BPS[category];
  return {
    id: DEFAULT_AGREEMENT_IDS[category],
    creatorShareBps: shares.creatorShareBps,
    platformShareBps: shares.platformShareBps,
    holdDays: shares.holdDays,
    isActive: true,
    effectiveFrom: new Date("2020-01-01T00:00:00.000Z"),
    effectiveTo: null,
    templateId: null,
    productType: null,
    businessCategory: category,
    creatorUserId: null,
    promotional: false,
    minPriceMinor: null,
    maxPriceMinor: null,
    proposedForFounderReview: false,
  };
}

export function defaultTemplateSaleAgreement(at = new Date()): CommissionAgreementSnapshot {
  const row = defaultAgreementForCategory("CREATOR_TEMPLATE", at);
  return {
    ...row,
    creatorShareBps: DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
    platformShareBps: DEFAULT_ACTIVE_PLATFORM_SHARE_BPS,
  };
}

export function allDefaultAgreements(at = new Date()): CommissionAgreementSnapshot[] {
  return SELLER_BUSINESS_CATEGORIES.map((category) =>
    category === "CREATOR_TEMPLATE" ? defaultTemplateSaleAgreement(at) : defaultAgreementForCategory(category, at)
  );
}

export function mergeWithDefaultAgreements(
  existing: CommissionAgreementSnapshot[],
  at = new Date()
): CommissionAgreementSnapshot[] {
  const ids = new Set(existing.map((row) => row.id));
  const missing = allDefaultAgreements(at).filter((row) => !ids.has(row.id));
  return [...existing, ...missing];
}

export function platformSharePercent(platformShareBps: number): number {
  return platformShareBps / (COMMISSION_BPS_DENOMINATOR / 100);
}

export function creatorSharePercent(creatorShareBps: number): number {
  return creatorShareBps / (COMMISSION_BPS_DENOMINATOR / 100);
}

export function parseBusinessCategory(value: unknown): SellerBusinessCategory | null {
  if (isSellerBusinessCategory(value)) return value;
  return null;
}
