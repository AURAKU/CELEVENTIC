import { NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { CELEPALM_ADDON } from "@/lib/celepalm/addon";
import { activateCelePalmAddon, getActiveCelePalmGrant, listCelePalmCardStatus } from "@/services/celepalm/addon.service";
import { paymentService } from "@/services/payments/payment.service";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * After Paystack returns to CelePalm settings, confirm the reference and grant the add-on.
 * Does not store biometric material.
 */
export async function GET(req: Request) {
  const session = await getSession();
  if (!session?.user?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const reference = url.searchParams.get("reference") || url.searchParams.get("trxref");
  if (!reference) return NextResponse.json({ error: "Missing reference" }, { status: 400 });

  try {
    const payment = await paymentService.confirmCheckoutReference(reference);
    if (payment.userId && payment.userId !== session.user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    const meta = payment.metadata as Record<string, unknown> | null;
    if (meta?.kind !== CELEPALM_ADDON.paymentKind) {
      return NextResponse.json({ error: "Not a CelePalm payment" }, { status: 400 });
    }
    if (payment.status !== "SUCCESSFUL") {
      return NextResponse.json({
        success: true,
        data: { status: payment.status, activated: false },
      });
    }

    const cardId = typeof meta.cardId === "string" ? meta.cardId : "";
    const card = cardId
      ? await prisma.digitalBusinessCard.findFirst({
          where: { id: cardId, userId: session.user.id, deletedAt: null },
          select: { id: true },
        })
      : null;
    if (!card) return NextResponse.json({ error: "CeleYou card not found for this payment." }, { status: 404 });

    let grant = await getActiveCelePalmGrant(card.id);
    if (!grant) {
      grant = await activateCelePalmAddon({
        cardId: card.id,
        grantedByUserId: session.user.id,
        reason: `Paystack ${reference}`,
        months: typeof meta.months === "number" ? meta.months : CELEPALM_ADDON.termMonths,
      });
    }

    const cards = await listCelePalmCardStatus(session.user.id);
    return NextResponse.json({
      success: true,
      data: { status: payment.status, activated: true, grantId: grant.id, cards },
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Confirm failed" },
      { status: 400 }
    );
  }
}
