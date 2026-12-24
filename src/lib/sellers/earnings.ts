import { CREATOR_LIVE_PAYOUTS_ENABLED, CREATOR_PAYOUT_UNAVAILABLE_REASON } from "@/lib/creators/payout";
import type { SellerBusinessCategory } from "./categories";
import { SELLER_BUSINESS_CATEGORIES, categoryIsLiveMoney } from "./categories";

export interface SellerCategoryEarnings {
  category: SellerBusinessCategory;
  recordedMinor: number;
  pendingMinor: number;
  availableMinor: number;
  liveMoney: boolean;
  honestyNote: string;
  transactionCount: number;
}

export interface SellerEarningsOverview {
  currency: string;
  lifetimeRecordedMinor: number;
  pendingMinor: number;
  availableMinor: number;
  withdrawableMinor: number;
  payoutsEnabled: boolean;
  payoutUnavailableReason: string;
  categories: SellerCategoryEarnings[];
  simulatedEarningsIncluded: false;
}

export interface SellerCategoryInput {
  category: SellerBusinessCategory;
  recordedMinor: number;
  pendingMinor?: number;
  availableMinor?: number;
  transactionCount?: number;
  honestyNote?: string;
}

const CATEGORY_NOTES: Record<SellerBusinessCategory, string> = {
  CREATOR_TEMPLATE:
    "Template commissions are recorded after verified payment. Default creator share is 85% of net (admin-configurable) unless an exception was snapshotted at purchase. This book is separate from ticket proceeds. Withdrawals are not enabled.",
  VENDOR_SERVICE:
    "Vendor service totals come from recorded bookings and payouts. Live withdrawals stay gated.",
  SERVICE_BOOKING:
    "Service booking totals come from recorded vendor bookings. Live withdrawals stay gated.",
  EVENT_TICKET:
    "Event ticket proceeds come from verified ticket payments posted to the event wallet. Gift cash is a separate book. Live payouts stay gated.",
  MERCHANT_PRODUCT:
    "CeleMarket product orders can be saved unpaid. Sandbox settlement is not live money and is excluded from recorded earnings.",
  WHOLESALE:
    "Wholesale transactions are not live. This category is policy-only until an authorized wholesale rail exists.",
};

export function assembleSellerEarnings(
  inputs: SellerCategoryInput[],
  currency = "GHS"
): SellerEarningsOverview {
  const byCategory = new Map(inputs.map((row) => [row.category, row]));
  const categories: SellerCategoryEarnings[] = SELLER_BUSINESS_CATEGORIES.map((category) => {
    const row = byCategory.get(category);
    const liveMoney = categoryIsLiveMoney(category);
    const recordedMinor = Math.max(0, Math.trunc(row?.recordedMinor ?? 0));
    return {
      category,
      recordedMinor: liveMoney ? recordedMinor : 0,
      pendingMinor: liveMoney ? Math.max(0, Math.trunc(row?.pendingMinor ?? 0)) : 0,
      availableMinor: liveMoney ? Math.max(0, Math.trunc(row?.availableMinor ?? 0)) : 0,
      liveMoney,
      honestyNote: row?.honestyNote ?? CATEGORY_NOTES[category],
      transactionCount: liveMoney ? Math.max(0, Math.trunc(row?.transactionCount ?? 0)) : 0,
    };
  });
  const lifetimeRecordedMinor = categories.reduce((sum, row) => sum + row.recordedMinor, 0);
  const pendingMinor = categories.reduce((sum, row) => sum + row.pendingMinor, 0);
  const availableMinor = categories.reduce((sum, row) => sum + row.availableMinor, 0);
  return {
    currency,
    lifetimeRecordedMinor,
    pendingMinor,
    availableMinor,
    withdrawableMinor: 0,
    payoutsEnabled: CREATOR_LIVE_PAYOUTS_ENABLED,
    payoutUnavailableReason: CREATOR_PAYOUT_UNAVAILABLE_REASON,
    categories,
    simulatedEarningsIncluded: false,
  };
}
