import { livePaymentNetworkRefusal } from "@/lib/payments/live-charge-guard";
import type { PaystackKeyMode } from "@/lib/payments/paystack-connectivity";

export type PaystackOperationalState =
  | "not_configured"
  | "credentials_configured"
  | "authentication_verified"
  | "test_mode_operational"
  | "live_mode_authorized"
  | "checkout_operational"
  | "webhook_verified"
  | "degraded";

export function paystackOperationalTone(
  state: PaystackOperationalState
): "success" | "warning" | "destructive" | "outline" | "secondary" {
  switch (state) {
    case "checkout_operational":
    case "webhook_verified":
    case "live_mode_authorized":
    case "test_mode_operational":
      return "success";
    case "authentication_verified":
    case "credentials_configured":
      return "secondary";
    case "degraded":
      return "warning";
    case "not_configured":
    default:
      return "outline";
  }
}

export function paystackOperationalLabel(state: PaystackOperationalState): string {
  switch (state) {
    case "not_configured":
      return "Not configured";
    case "credentials_configured":
      return "Credentials configured";
    case "authentication_verified":
      return "Authentication verified";
    case "test_mode_operational":
      return "Test mode operational";
    case "live_mode_authorized":
      return "Live mode authorized";
    case "checkout_operational":
      return "Checkout operational";
    case "webhook_verified":
      return "Webhook verified";
    case "degraded":
    default:
      return "Degraded or unavailable";
  }
}

export function derivePaystackOperationalState(input: {
  enabled: boolean;
  credentialsSaved: boolean;
  decryptOk?: boolean | null;
  authenticationVerified: boolean;
  keyMode?: PaystackKeyMode | null;
  webhookMatchesCanonical: boolean;
  env?: NodeJS.ProcessEnv | Record<string, string | undefined>;
}): { primary: PaystackOperationalState; webhookVerified: boolean; liveCheckoutRefusal: string | null } {
  const liveCheckoutRefusal = livePaymentNetworkRefusal(input.env);
  const webhookVerified = input.webhookMatchesCanonical;
  if (input.decryptOk === false) {
    return { primary: "degraded", webhookVerified, liveCheckoutRefusal };
  }
  if (!input.credentialsSaved) {
    return { primary: "not_configured", webhookVerified, liveCheckoutRefusal };
  }
  const liveKeys = input.keyMode === "live";
  const testKeys = input.keyMode === "test";
  if (input.enabled && liveKeys && liveCheckoutRefusal) {
    return { primary: "degraded", webhookVerified, liveCheckoutRefusal };
  }
  if (input.enabled && input.authenticationVerified && liveKeys && !liveCheckoutRefusal) {
    return { primary: "checkout_operational", webhookVerified, liveCheckoutRefusal };
  }
  if (input.authenticationVerified && liveKeys && !liveCheckoutRefusal) {
    return { primary: "live_mode_authorized", webhookVerified, liveCheckoutRefusal };
  }
  if (input.enabled && input.authenticationVerified && testKeys) {
    return { primary: "test_mode_operational", webhookVerified, liveCheckoutRefusal };
  }
  if (input.authenticationVerified) {
    return { primary: "authentication_verified", webhookVerified, liveCheckoutRefusal };
  }
  return { primary: "credentials_configured", webhookVerified, liveCheckoutRefusal };
}
