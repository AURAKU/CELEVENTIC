import { NextResponse } from "next/server";
import { paymentService } from "@/services/payments/payment.service";
import { isTicketSandboxPayment } from "@/lib/payments/ticket-sandbox";
import { createAuditLog } from "@/lib/audit";
import { decimalToMinorUnits } from "@/lib/gifts/money";
import type { PaymentProvider } from "@prisma/client";

/** Compare a signed Paystack charge with the payment row. Missing fields are not treated as a match. */
function signedChargeMismatch(body: unknown, amount: unknown, currency: string): "amount" | "currency" | null {
  const data = (body as { data?: { amount?: unknown; currency?: unknown } }).data;
  if (!data || typeof data.amount !== "number" || !Number.isFinite(data.amount)) return "amount";
  if (data.amount !== decimalToMinorUnits(amount, currency)) return "amount";
  if (typeof data.currency !== "string" || !data.currency.trim()) return "currency";
  if (data.currency.trim().toUpperCase() !== currency.toUpperCase()) return "currency";
  return null;
}

function webhookSignature(headers: Headers, provider: PaymentProvider): string {
  switch (provider) {
    case "PAYSTACK":
      return headers.get("x-paystack-signature") ?? "";
    case "FLUTTERWAVE":
      return headers.get("verif-hash") ?? "";
    case "HUBTEL":
      return headers.get("x-hubtel-signature") ?? headers.get("x-hubtel-secret") ?? "";
    case "STRIPE":
      return headers.get("stripe-signature") ?? "";
    default:
      return "";
  }
}

/**
 * Marks a gift as disputed or reversed when Paystack reports a chargeback or a
 * completed refund. Returns the handled event name, or null when the payload is
 * not a gift lifecycle event so the caller can fall through to the normal path.
 */
async function handleGiftLifecycleEvent(
  body: unknown,
  provider: PaymentProvider
): Promise<string | null> {
  if (provider !== "PAYSTACK") return null;

  const payload = body as {
    event?: string;
    data?: {
      reference?: string;
      transaction?: { reference?: string };
      transaction_reference?: string;
      status?: string;
    };
  };

  const event = payload.event;
  if (!event) return null;

  const disputeEvents = ["charge.dispute.create", "charge.dispute.remind"];
  const refundEvents = ["refund.processed", "refund.failed", "refund.pending"];
  if (![...disputeEvents, ...refundEvents].includes(event)) return null;

  const reference =
    payload.data?.transaction?.reference ??
    payload.data?.transaction_reference ??
    payload.data?.reference ??
    null;
  if (!reference) return event;

  const { giftLifecycleService } = await import("@/services/gifts/gift-lifecycle.service");
  if (disputeEvents.includes(event)) {
    await giftLifecycleService.markDisputed(reference, event);
  } else if (event === "refund.processed") {
    await giftLifecycleService.markProviderRefunded(reference);
  }

  return event;
}

export async function POST(req: Request) {
  try {
    const url = new URL(req.url);
    const queryProvider = url.searchParams.get("provider");
    const rawBody = await req.text();
    let body: unknown = {};
    try {
      body = rawBody ? JSON.parse(rawBody) : {};
    } catch {
      return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const provider = paymentService.detectWebhookProvider(req.headers, queryProvider);
    if (!provider) {
      return NextResponse.json(
        { error: "Unable to detect payment provider. Pass ?provider=PAYSTACK|STRIPE or use provider signature headers." },
        { status: 400 }
      );
    }

    const adapter = paymentService.getAdapter(provider);
    const signature = webhookSignature(req.headers, provider);
    const valid = await adapter.verifyWebhook(rawBody, signature);

    if (!valid) {
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    // Gift-specific lifecycle events (disputes, provider-side refunds) carry
    // their reference in a different shape from a charge and never flow through
    // the generic status path.
    const giftHandled = await handleGiftLifecycleEvent(body, provider);
    if (giftHandled) {
      return NextResponse.json({ received: true, provider, handled: giftHandled });
    }

    const parsed = adapter.parseWebhook
      ? await adapter.parseWebhook(body, req.headers)
      : null;

    let reference = parsed?.reference ?? null;
    let successful = parsed?.successful ?? false;

    if (!reference && provider === "PAYSTACK") {
      const paystackBody = body as { event?: string; data?: { reference?: string } };
      reference = paystackBody.data?.reference ?? null;
      successful = paystackBody.event === "charge.success";
    }

    const chargeEvent =
      provider === "PAYSTACK" &&
      typeof (body as { event?: unknown }).event === "string" &&
      ((body as { event: string }).event === "charge.success" ||
        (body as { event: string }).event === "charge.failed");
    if (chargeEvent && reference) {
      const { prisma } = await import("@/lib/prisma");
      const stored = await prisma.payment.findUnique({ where: { reference } });
      if (!stored) {
        return NextResponse.json({ error: "Unknown payment reference" }, { status: 404 });
      }
      if (isTicketSandboxPayment(stored.metadata)) {
        return NextResponse.json(
          { error: "Sandbox ticket payments are not settled by a provider webhook." },
          { status: 409 }
        );
      }
      const mismatch = signedChargeMismatch(body, stored.amount, stored.currency);
      if (mismatch) {
        return NextResponse.json(
          { error: "Signed payload does not match the stored payment", field: mismatch },
          { status: 409 }
        );
      }
    }

    if (reference) {
      const status = successful ? "SUCCESSFUL" : "FAILED";
      const payment = await paymentService.updatePaymentStatus(reference, status);
      const { prisma } = await import("@/lib/prisma");
      await prisma.paymentLog.create({
        data: {
          paymentId: payment.id,
          action: "WEBHOOK",
          payload: { provider, status, successful },
        },
      });
      await createAuditLog({
        action: "WEBHOOK",
        entity: "payment",
        entityId: reference,
        details: { provider, status },
      });
    }

    return NextResponse.json({ received: true, provider });
  } catch (error) {
    console.error("[payments.webhook]", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
