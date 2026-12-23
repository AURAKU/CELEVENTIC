/**
 * Merchant-assisted CelePalm scan.
 * A merchant presenting a customer palm cannot debit the customer.
 * Matching stays fail-closed, so no payment request is created from a scan.
 */

import { attemptCelePalmPublicDiscovery } from "@/lib/celepalm/discovery";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";

export type CelePalmMerchantScanResult = {
  customerIdentified: false;
  paymentRequestCreated: false;
  debitAuthorized: false;
  merchantScanCanDebit: false;
  customerMustAuthorize: true;
  matched: false;
  reason: string;
};

export async function attemptCelePalmMerchantAssistedScan(input: {
  merchantSignedIn: boolean;
  body?: unknown;
}): Promise<CelePalmMerchantScanResult> {
  const closed = (reason: string): CelePalmMerchantScanResult => ({
    customerIdentified: false,
    paymentRequestCreated: false,
    debitAuthorized: false,
    merchantScanCanDebit: false,
    customerMustAuthorize: true,
    matched: false,
    reason,
  });

  if (!input.merchantSignedIn) return closed("SIGN_IN_REQUIRED");
  const claims = refuseCelePalmClientClaims(input.body ?? null);
  if (!claims.ok) return closed(claims.code);
  const discovery = await attemptCelePalmPublicDiscovery({ body: input.body });
  return closed(discovery.reason);
}
