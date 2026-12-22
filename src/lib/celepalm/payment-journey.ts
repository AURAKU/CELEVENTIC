/**
 * CelePay Scan Palm to Pay — recipient identification only.
 * Palm recognition of a recipient never debits either account.
 * Failed or unconfigured matching cannot create or execute a payment.
 */

import { attemptCelePalmPublicDiscovery } from "@/lib/celepalm/discovery";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";

export type CelePalmPaymentDiscoverResult = {
  recipientResolved: false;
  paymentCreated: false;
  paymentExecuted: false;
  debitAuthorized: false;
  recipientPalmAuthorizesDebit: false;
  authorizesPayments: false;
  matched: false;
  reason: string;
  alternatives: {
    pinLookup: true;
    qrLookup: true;
    nfcLookup: true;
    handleLookup: true;
  };
};

export async function attemptCelePalmPaymentRecipientDiscovery(input: {
  signedIn: boolean;
  body?: unknown;
}): Promise<CelePalmPaymentDiscoverResult> {
  const closed = (reason: string): CelePalmPaymentDiscoverResult => ({
    recipientResolved: false,
    paymentCreated: false,
    paymentExecuted: false,
    debitAuthorized: false,
    recipientPalmAuthorizesDebit: false,
    authorizesPayments: false,
    matched: false,
    reason,
    alternatives: { pinLookup: true, qrLookup: true, nfcLookup: true, handleLookup: true },
  });

  if (!input.signedIn) return closed("SIGN_IN_REQUIRED");
  const claims = refuseCelePalmClientClaims(input.body ?? null);
  if (!claims.ok) return closed(claims.code);

  const discovery = await attemptCelePalmPublicDiscovery({ body: input.body });
  return closed(discovery.reason);
}

export function recipientPalmNeverAuthorizesDebit(): false {
  return false;
}
