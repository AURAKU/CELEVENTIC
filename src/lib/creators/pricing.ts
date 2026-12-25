/**
 * Creator-controlled marketplace pricing.
 *
 * Creators set the selling price. Celeventic takes an admin-configurable
 * marketplace commission (default 15% of net). Integer minor units only.
 * Price changes apply to future purchases; historical licenses stay snapshotted.
 *
 * Promotional discounts, scheduled sales, bundles, and CelePocket price
 * recommendations are not live — do not present them as operational.
 */

import {
  COMMISSION_BPS_DENOMINATOR,
  DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
  DEFAULT_ACTIVE_PLATFORM_SHARE_BPS,
  splitCreatorCommission,
  type CommissionAgreementSnapshot,
  type CommissionSplit,
} from "./commission";
import {
  licenseRequiresPayment,
  resolveLicenseType,
  type TemplateLicenseType,
} from "./licenses";

export const CREATOR_PROMOTIONS_LIVE = false;
export const CREATOR_SCHEDULED_SALES_LIVE = false;
export const CREATOR_BUNDLES_LIVE = false;
export const CELEPOCKET_PRICE_RECOMMENDATIONS_LIVE = false;

/** GHS and other ISO 4217 currencies with 2 decimal places. */
export const DEFAULT_CURRENCY_MINOR_FACTOR = 100;

export const CURRENCY_MINOR_FACTOR: Record<string, number> = {
  GHS: 100,
  USD: 100,
  EUR: 100,
  GBP: 100,
  CNY: 100,
  NGN: 100,
};

/** Sane marketplace bounds when admin has not configured min/max. 1.00–100,000.00 major. */
export const DEFAULT_MIN_PAID_PRICE_MINOR = 100;
export const DEFAULT_MAX_PAID_PRICE_MINOR = 10_000_000;

export const PRICE_CHANGE_FUTURE_ONLY = true;

export interface MarketplacePriceBounds {
  minPriceMinor: number;
  maxPriceMinor: number;
  source: "admin_policy" | "default";
}

export interface CreatorSaleQuote extends CommissionSplit {
  sellingPriceMinor: number;
  currency: string;
  commissionPercent: number;
  processorFeesDisclosed: boolean;
  taxesRecorded: boolean;
  promotionsApplied: false;
  celepocketRecommendationLive: false;
}

export interface ParsedSellingPrice {
  ok: true;
  priceMinor: number;
  currency: string;
}

export interface ParsedSellingPriceError {
  ok: false;
  code: string;
  message: string;
}

export function minorFactorForCurrency(currency: string): number {
  const code = currency.trim().toUpperCase();
  return CURRENCY_MINOR_FACTOR[code] ?? DEFAULT_CURRENCY_MINOR_FACTOR;
}

export function majorToMinor(major: unknown, currency = "GHS"): number {
  const factor = minorFactorForCurrency(currency);
  if (typeof major === "string") {
    const trimmed = major.trim();
    if (!trimmed) return 0;
    if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
      const numeric = Number(trimmed);
      if (!Number.isFinite(numeric) || numeric < 0) return 0;
      return Math.round(numeric * factor);
    }
    const [whole, frac = ""] = trimmed.split(".");
    const fracPadded = (frac + "00").slice(0, 2);
    return Math.trunc(Number(whole)) * factor + Math.trunc(Number(fracPadded));
  }
  const numeric = Number(major);
  if (!Number.isFinite(numeric) || numeric < 0) return 0;
  return Math.round(numeric * factor);
}

export function minorToMajor(minor: number, currency = "GHS"): string {
  const factor = minorFactorForCurrency(currency);
  const safe = Math.max(0, Math.trunc(minor));
  const whole = Math.floor(safe / factor);
  const frac = String(safe % factor).padStart(String(factor).length - 1, "0");
  return `${whole}.${frac}`;
}

export function marketplacePriceBounds(
  agreements: CommissionAgreementSnapshot[] = []
): MarketplacePriceBounds {
  const policy = agreements.find(
    (row) =>
      row.isActive &&
      !row.proposedForFounderReview &&
      row.businessCategory === "CREATOR_TEMPLATE" &&
      !row.templateId &&
      !row.creatorUserId &&
      (row.minPriceMinor != null || row.maxPriceMinor != null)
  );
  const minPriceMinor =
    policy?.minPriceMinor != null && Number.isInteger(policy.minPriceMinor)
      ? Math.max(1, policy.minPriceMinor)
      : DEFAULT_MIN_PAID_PRICE_MINOR;
  const maxPriceMinor =
    policy?.maxPriceMinor != null && Number.isInteger(policy.maxPriceMinor)
      ? Math.max(minPriceMinor, policy.maxPriceMinor)
      : DEFAULT_MAX_PAID_PRICE_MINOR;
  return {
    minPriceMinor,
    maxPriceMinor,
    source: policy ? "admin_policy" : "default",
  };
}

export function parseCreatorSellingPrice(input: {
  licenseType: string;
  priceMinor?: number;
  priceMajor?: unknown;
  currency?: string;
  bounds?: MarketplacePriceBounds;
}): ParsedSellingPrice | ParsedSellingPriceError {
  const currency = (input.currency ?? "GHS").trim().toUpperCase() || "GHS";
  const licenseType = resolveLicenseType({
    licenseType: input.licenseType,
    price: typeof input.priceMinor === "number" ? input.priceMinor / minorFactorForCurrency(currency) : Number(input.priceMajor ?? 0),
  });
  let priceMinor =
    typeof input.priceMinor === "number" && Number.isInteger(input.priceMinor)
      ? input.priceMinor
      : majorToMinor(input.priceMajor ?? 0, currency);
  priceMinor = Math.max(0, Math.trunc(priceMinor));
  if (licenseType === "FREE") {
    if (priceMinor > 0) {
      return { ok: false, code: "free_price", message: "Free licenses cannot carry a price." };
    }
    return { ok: true, priceMinor: 0, currency };
  }
  if (!licenseRequiresPayment(licenseType, Math.max(priceMinor, 1))) {
    return { ok: false, code: "price_required", message: "Paid licenses need a price greater than zero." };
  }
  if (priceMinor <= 0) {
    return { ok: false, code: "price_required", message: "Paid licenses need a price greater than zero." };
  }
  const bounds = input.bounds ?? marketplacePriceBounds();
  if (priceMinor < bounds.minPriceMinor) {
    return {
      ok: false,
      code: "price_min",
      message: `Paid templates must be at least ${minorToMajor(bounds.minPriceMinor, currency)} ${currency}.`,
    };
  }
  if (priceMinor > bounds.maxPriceMinor) {
    return {
      ok: false,
      code: "price_max",
      message: `Paid templates cannot exceed ${minorToMajor(bounds.maxPriceMinor, currency)} ${currency}.`,
    };
  }
  return { ok: true, priceMinor, currency };
}

export function quoteCreatorNetEarnings(input: {
  sellingPriceMinor: number;
  creatorShareBps?: number;
  processorFeeMinor?: number;
  taxMinor?: number;
  currency?: string;
}): CreatorSaleQuote {
  const sellingPriceMinor = Math.max(0, Math.trunc(input.sellingPriceMinor));
  const processorFeeMinor = Math.max(0, Math.trunc(input.processorFeeMinor ?? 0));
  const taxMinor = Math.max(0, Math.trunc(input.taxMinor ?? 0));
  const split = splitCreatorCommission({
    grossMinor: sellingPriceMinor,
    processorFeeMinor,
    taxMinor,
    creatorShareBps: input.creatorShareBps ?? DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
  });
  return {
    ...split,
    sellingPriceMinor,
    currency: (input.currency ?? "GHS").toUpperCase(),
    commissionPercent: split.platformShareBps / (COMMISSION_BPS_DENOMINATOR / 100),
    processorFeesDisclosed: processorFeeMinor > 0,
    taxesRecorded: taxMinor > 0,
    promotionsApplied: false,
    celepocketRecommendationLive: false,
  };
}

export function premiumFromLicense(licenseType: TemplateLicenseType, priceMinor: number): boolean {
  return licenseType !== "FREE" && priceMinor > 0;
}

export const DEFAULT_QUOTE_SHARES = {
  creatorShareBps: DEFAULT_ACTIVE_CREATOR_SHARE_BPS,
  platformShareBps: DEFAULT_ACTIVE_PLATFORM_SHARE_BPS,
} as const;
