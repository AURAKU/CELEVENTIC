/**
 * Live wallet withdrawals, transfers, and payouts stay gated.
 * Earnings may be PENDING / AVAILABLE / RESERVED. WITHDRAWABLE is never
 * exposed while this flag is false.
 */
export const CREATOR_LIVE_PAYOUTS_ENABLED = false;

export const CREATOR_PAYOUT_UNAVAILABLE_REASON =
  "Live wallet withdrawals, transfers, and payouts are not enabled. Available earnings are recorded on your CeleWallet earnings workspace and stay non-withdrawable until an authorized payout rail is approved.";

export type CreatorPayoutEligibility = "INELIGIBLE" | "PENDING_REVIEW" | "ELIGIBLE_GATED";

export function publicPayoutEligibility(countryCode: string | null | undefined): CreatorPayoutEligibility {
  if (!countryCode || countryCode.trim().length !== 2) return "INELIGIBLE";
  return "ELIGIBLE_GATED";
}
