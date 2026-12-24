import { NextResponse } from "next/server";
import { CHECKOUT_METHODS } from "@/lib/payments/checkout-methods";
import { sandboxTicketCheckoutAllowed } from "@/lib/payments/ticket-sandbox";
import { isProviderEnabled } from "@/lib/integrations/integration-runtime";
import { livePaymentNetworkRefusal } from "@/lib/payments/live-charge-guard";

export const dynamic = "force-dynamic";

export async function GET() {
  const paystack = await isProviderEnabled("PAYSTACK");
  const stripe = await isProviderEnabled("STRIPE");
  const liveCheckoutRefusal = livePaymentNetworkRefusal();
  const paystackOperational = paystack && !liveCheckoutRefusal;

  const methods = CHECKOUT_METHODS.map((method) => {
    const connected = method.rail === "PAYSTACK" ? paystack : stripe;
    const operational = method.rail === "PAYSTACK" ? paystackOperational : connected;
    return {
      id: method.id,
      label: method.label,
      description: method.description,
      rail: method.rail,
      connected,
      operational: Boolean(operational),
      requiresConnection: method.rail !== "PAYSTACK",
    };
  });

  return NextResponse.json({
    success: true,
    data: {
      methods,
      rails: {
        PAYSTACK: {
          connected: paystack,
          operational: Boolean(paystackOperational),
          liveTransactionsAuthorized: !liveCheckoutRefusal,
          methods: ["card", "mobile_money", "bank_transfer"],
        },
        STRIPE: { connected: stripe, operational: stripe, methods: ["alipay", "wechat_pay"] },
      },
      sandboxTicketCheckout: sandboxTicketCheckoutAllowed(),
    },
  });
}
