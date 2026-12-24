import { NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { getAppUrlFromEnv } from "@/lib/app-url";
import { isAdminCommerceBypass } from "@/lib/access/package-access";
import { CELEPALM_ADDON } from "@/lib/celepalm/addon";
import { setPreferredCelePalmCardId, getCelePalmPreferenceStore } from "@/lib/celepalm/preference-store";
import {
  activateCelePalmAddon,
  getActiveCelePalmGrant,
  listCelePalmCardStatus,
} from "@/services/celepalm/addon.service";
import { prisma } from "@/lib/prisma";
import { paymentService, PaymentProviderError } from "@/services/payments/payment.service";
import { customerFacingPaymentMessage } from "@/lib/errors/customer-facing";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const bodySchema = z.object({
  cardId: z.string().min(8).max(80),
  method: z.enum(["card", "mobile_money", "bank_transfer"]).optional(),
});

export async function POST(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const parsed = bodySchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Choose a CeleYou card for CelePalm." }, { status: 400 });
  }

  const card = await prisma.digitalBusinessCard.findFirst({
    where: { id: parsed.data.cardId, userId: session.user.id, deletedAt: null },
    select: { id: true, displayName: true, slug: true },
  });
  if (!card) return NextResponse.json({ error: "CeleYou card not found." }, { status: 404 });

  setPreferredCelePalmCardId(getCelePalmPreferenceStore(), session.user.id, card.id);

  const existing = await getActiveCelePalmGrant(card.id);
  if (existing) {
    const cards = await listCelePalmCardStatus(session.user.id);
    return NextResponse.json({
      success: true,
      data: { alreadyActive: true, cards, grantId: existing.id },
    });
  }

  if (isAdminCommerceBypass(session.user.role)) {
    const grant = await activateCelePalmAddon({
      cardId: card.id,
      grantedByUserId: session.user.id,
      reason: "Admin commerce bypass — CelePalm CeleYou channel add-on",
    });
    const cards = await listCelePalmCardStatus(session.user.id);
    return NextResponse.json({
      success: true,
      data: { free: true, adminBypass: true, grantId: grant.id, cards },
    });
  }

  const email = session.user.email;
  if (!email) {
    return NextResponse.json({ error: "Add an email to your account before paying." }, { status: 400 });
  }

  try {
    const result = await paymentService.initializePayment(
      session.user.id,
      null,
      "ADVERTISING",
      {
        amount: CELEPALM_ADDON.priceGhs,
        amountMinor: Math.round(CELEPALM_ADDON.priceGhs * 100),
        currency: CELEPALM_ADDON.currency,
        email,
        purpose: "ADVERTISING",
        method: parsed.data.method,
        callbackUrl: `${getAppUrlFromEnv()}/dashboard/celeid/celepalm?payment=callback&cardId=${encodeURIComponent(card.id)}`,
        metadata: {
          kind: CELEPALM_ADDON.paymentKind,
          cardId: card.id,
          userId: session.user.id,
          planId: CELEPALM_ADDON.id,
          months: CELEPALM_ADDON.termMonths,
          priceGhs: CELEPALM_ADDON.priceGhs,
          currency: CELEPALM_ADDON.currency,
        },
      },
      {
        idempotencyKey: `celepalm-${card.id}-${CELEPALM_ADDON.id}-${Math.floor(Date.now() / 60_000)}`,
      }
    );

    return NextResponse.json({
      success: true,
      data: {
        authorizationUrl: result.authorizationUrl,
        reference: result.reference,
        planId: CELEPALM_ADDON.id,
      },
    });
  } catch (error) {
    if (error instanceof PaymentProviderError) {
      return NextResponse.json({ error: customerFacingPaymentMessage(error) }, { status: 503 });
    }
    console.error("[celepalm.activate]", error);
    return NextResponse.json(
      { error: customerFacingPaymentMessage(error) },
      { status: 500 }
    );
  }
}
