/**
 * Campaign sales go live only when the organizer has issuance allowance
 * (purchased package capacity) or an explicit authorized entitlement.
 * No prices or fees are defined here.
 */

import { readCommercialPolicy, writeCommercialPolicy } from "@/lib/tickets/commercial-campaign";

export function readIssuanceEntitled(eligibilityJson: string | null | undefined): boolean {
  return readCommercialPolicy(eligibilityJson).issuanceEntitled;
}

export function assertCampaignSalesEntitlement(input: {
  packageTicketLimit: number | null | undefined;
  eligibilityJson: string | null | undefined;
  soldCount: number;
}): void {
  if (input.soldCount > 0) return;
  if (readIssuanceEntitled(input.eligibilityJson)) return;
  const limit = input.packageTicketLimit;
  if (limit != null && limit > 0) return;
  throw new Error(
    "Issuance allowance required — attach an event package with ticket capacity or an authorized entitlement before sales go live"
  );
}

export function writeIssuanceEntitled(eligibilityJson: string | null | undefined, entitled: boolean): string {
  return writeCommercialPolicy(eligibilityJson, { issuanceEntitled: entitled });
}