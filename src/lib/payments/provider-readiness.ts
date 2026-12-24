import { livePaymentNetworkRefusal } from "@/lib/payments/live-charge-guard";

/**
 * Distinguishes "credentials were saved" from "this host may open a live
 * checkout". A connected Paystack row is not operational on a preview sqlite
 * copy or a local URL.
 */
export interface PaymentProviderReadiness {
  credentialsSaved: boolean;
  enabled: boolean;
  connectionVerified: boolean;
  liveTransactionsAuthorized: boolean;
  availableForCheckout: boolean;
}

export function paymentProviderReadiness(input: {
  enabled: boolean;
  credentialsSaved: boolean;
  lastTestStatus?: string | null;
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>;
}): PaymentProviderReadiness {
  const liveCheckoutRefusal = livePaymentNetworkRefusal(input.env);
  const liveTransactionsAuthorized = liveCheckoutRefusal === null;
  return {
    credentialsSaved: input.credentialsSaved,
    enabled: input.enabled,
    connectionVerified: input.lastTestStatus === "ok",
    liveTransactionsAuthorized,
    availableForCheckout: input.enabled && input.credentialsSaved && liveTransactionsAuthorized,
  };
}
