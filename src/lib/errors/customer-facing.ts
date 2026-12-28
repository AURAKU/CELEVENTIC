/**
 * Customer-visible errors. Internal diagnostics stay in logs with correlation IDs.
 */

export const CUSTOMER_PAYMENT_START =
  "We couldn't start your payment. Please try again.";
export const CUSTOMER_SERVICE_UNAVAILABLE =
  "This service is temporarily unavailable. Please try again shortly.";
export const CUSTOMER_INSUFFICIENT_BALANCE =
  "Your available balance is insufficient. Add funds or choose another payment method.";
export const CUSTOMER_GIFT_SENT = "Your gift has been sent successfully.";
export const CUSTOMER_PAYMENT_PENDING =
  "We're confirming your payment. You can safely return to this page.";
export const CUSTOMER_GENERIC = "Something went wrong. Please try again.";

const INTERNAL_LEAK =
  /prisma|sqlite|econnrefused|redis|stack trace|database_url|sk_(?:live|test)_|pk_(?:live|test)_|paycorr_|celeventic_payment_env|file:\/|\/home\/|todo|fixme|node_modules|queue|bullmq|nginx|systemd/i;

const PAYMENT_GUARD =
  /live provider checkout|local copy|local app url|cannot open a live payment|approved production|canonical production origin|celeventic_payment_env|payment environment|automated tests/i;

const PROVIDER_DOWN = /not configured|secret key|disabled|rejected the secret|did not return a checkout/i;

const INSUFFICIENT = /insufficient|not enough (?:funds|balance)|available balance/i;

export function customerFacingPaymentMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (INSUFFICIENT.test(raw)) return CUSTOMER_INSUFFICIENT_BALANCE;
  if (PAYMENT_GUARD.test(raw) || INTERNAL_LEAK.test(raw)) return CUSTOMER_PAYMENT_START;
  if (PROVIDER_DOWN.test(raw)) return CUSTOMER_SERVICE_UNAVAILABLE;
  if (!raw.trim()) return CUSTOMER_PAYMENT_START;
  if (INTERNAL_LEAK.test(raw)) return CUSTOMER_GENERIC;
  if (raw.length > 180) return CUSTOMER_GENERIC;
  if (/paycorr_|sk_|pk_|file:|\.db\b/i.test(raw)) return CUSTOMER_PAYMENT_START;
  return CUSTOMER_PAYMENT_START;
}

export function customerFacingMessage(error: unknown): string {
  const raw = error instanceof Error ? error.message : typeof error === "string" ? error : "";
  if (INTERNAL_LEAK.test(raw) || /paycorr_|file:\/|\/home\//i.test(raw)) return CUSTOMER_GENERIC;
  if (PAYMENT_GUARD.test(raw) || PROVIDER_DOWN.test(raw) || INSUFFICIENT.test(raw)) {
    return customerFacingPaymentMessage(error);
  }
  if (!raw.trim() || raw.length > 180) return CUSTOMER_GENERIC;
  if (/zod|prisma|unexpected token|cannot read/i.test(raw)) return CUSTOMER_GENERIC;
  return CUSTOMER_GENERIC;
}
