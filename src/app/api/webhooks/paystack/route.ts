import { POST as handlePaymentWebhook } from "@/app/api/payments/webhook/route";

/**
 * Compatibility inbound path for Paystack dashboards saved as
 * /api/webhooks/paystack. Same POST handler as /api/payments/webhook.
 * Implemented here so Paystack does not depend on an HTTP redirect.
 */
export async function POST(req: Request) {
  return handlePaymentWebhook(req);
}
