import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getServerAppUrl } from "@/lib/app-url";
import { paymentService, PaymentProviderError } from "@/services/payments/payment.service";
import { customerFacingPaymentMessage } from "@/lib/errors/customer-facing";
import { isPaymentProviderId } from "@/lib/integrations/platform-provider-settings";
import { MoneyError, toMajorUnits, toMinorUnits } from "@/lib/gifts/money";

const schema = z.object({
  eventSlug: z.string(),
  contributor: z.string().min(2),
  email: z.string().email(),
  amount: z.number().positive(),
  message: z.string().optional(),
  isAnonymous: z.boolean().optional(),
  purpose: z
    .enum([
      "FAMILY_SUPPORT",
      "BURIAL_SUPPORT",
      "MEMORIAL_FUND",
      "CHARITY_DONATION",
      "CHURCH_SUPPORT",
      "GENERAL",
    ])
    .optional(),
  paymentMethod: z.enum(["PAYSTACK", "FLUTTERWAVE", "HUBTEL", "STRIPE"]).optional(),
  method: z.enum(["card", "mobile_money", "bank_transfer", "alipay", "wechat_pay"]).optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const data = schema.parse(body);

    const event = await prisma.event.findUnique({
      where: { slug: data.eventSlug },
      include: { funeralProfile: true },
    });

    if (!event) {
      return NextResponse.json({ error: "Event not found" }, { status: 404 });
    }

    if (event.eventType !== "FUNERAL" && !event.funeralProfile) {
      return NextResponse.json({ error: "Contributions not enabled for this event" }, { status: 403 });
    }

    if (event.funeralProfile?.privacyStatus === "PRIVATE") {
      return NextResponse.json({ error: "This memorial is private" }, { status: 403 });
    }

    const provider = isPaymentProviderId(data.paymentMethod) ? data.paymentMethod : null;
    const baseUrl = await getServerAppUrl();
    // Paystack appends ?reference=… on return. Guest verify records the gift if
    // the webhook is delayed or missing, so organiser accountability is not
    // webhook-only.
    const callbackUrl = `${baseUrl}/memorial/${encodeURIComponent(event.slug)}?tab=contribute&payment=callback`;

    const amountMinor = toMinorUnits(data.amount, "GHS");
    const result = await paymentService.initializePayment(
      undefined,
      provider,
      "CONTRIBUTION",
      {
        amount: toMajorUnits(amountMinor, "GHS"),
        amountMinor,
        email: data.email,
        purpose: "CONTRIBUTION",
        method: data.method,
        callbackUrl,
        metadata: {
          eventId: event.id,
          eventSlug: event.slug,
          contributor: data.contributor,
          payerEmail: data.email,
          email: data.email,
          message: data.message,
          isAnonymous: data.isAnonymous ?? false,
          purpose: data.purpose ?? "FAMILY_SUPPORT",
          paymentMethod: provider,
        },
      }
    );

    if (!result.authorizationUrl) {
      return NextResponse.json(
        { error: "Payment provider is not configured. Please try again later or contact the organizer." },
        { status: 503 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        data: {
          requiresPayment: true,
          reference: result.payment.reference,
          authorizationUrl: result.authorizationUrl,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json({ error: error.errors[0].message }, { status: 400 });
    }
    if (error instanceof MoneyError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (error instanceof PaymentProviderError) {
      return NextResponse.json({ error: customerFacingPaymentMessage(error) }, { status: 503 });
    }
    return NextResponse.json({ error: customerFacingPaymentMessage(error) }, { status: 500 });
  }
}
