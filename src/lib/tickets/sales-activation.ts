/**
 * Campaign sales go live only when the organizer has issuance allowance
 * (purchased package capacity) or an explicit authorized entitlement.
 * No prices or fees are defined here.
 */

import { readCommercialPolicy, writeCommercialPolicy } from "@/lib/tickets/commercial-campaign";

export function readIssuanceEntitled(eligibilityJson: string | null | undefined): boolean {
  return readCommercialPolicy(eligibilityJson).issuanceEntitled;
}

/**
 * Premium ticket designs publish only with an entitlement that already exists:
 * a template purchase for that design, an event package with ticket capacity,
 * or an authorized issuance flag. Built-in designs are not premium.
 * No price or fee is chosen here.
 */
export function assertPremiumDesignEntitlement(input: {
  premiumTemplateIds: readonly string[];
  purchasedTemplateIds: readonly string[];
  packageTicketLimit: number | null | undefined;
  issuanceEntitled: boolean;
}): void {
  if (input.premiumTemplateIds.length === 0) return;
  const purchased = new Set(input.purchasedTemplateIds);
  if (input.premiumTemplateIds.some((id) => purchased.has(id))) return;
  const limit = input.packageTicketLimit;
  if (limit != null && limit > 0) return;
  if (input.issuanceEntitled) return;
  throw new Error(
    "Premium ticket designs require a template purchase or an event package with ticket capacity before they can be published"
  );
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