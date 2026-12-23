import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import {
  CUSTOMER_SIGN_IN_AGAIN,
  CUSTOMER_TRY_LATER,
  CUSTOMER_WAIT_A_MOMENT,
  customerRequestProblem,
} from "@/lib/celewallet/customer-messages";
import { toBigIntMinor } from "@/lib/celewallet/pg-pool";
import { executeInternalWalletTransfer } from "@/services/celewallet/transfer.service";
import { prisma } from "@/lib/prisma";

export const dynamic = "force-dynamic";

const transferSchema = z.object({
  recipientUserId: z.string().min(1),
  amountMinor: z.number().int().positive().max(50_000_000),
  currency: z.string().length(3).default("GHS"),
  idempotencyKey: z.string().min(8).max(128),
  authorizationToken: z.string().min(12).max(256),
  note: z.string().max(140).optional().nullable(),
});

export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }

  const rl = await rateLimitHighRisk(`celewallet:transfer:${session.user.id}`, 20, 300);
  if (!rl.success) {
    return NextResponse.json(
      { error: rl.failClosed ? CUSTOMER_TRY_LATER : CUSTOMER_WAIT_A_MOMENT },
      { status: rl.failClosed ? 503 : 429 }
    );
  }

  const parsed = transferSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: customerRequestProblem(parsed.error.errors[0]?.message) },
      { status: 400 }
    );
  }

  try {
    const recipient = await prisma.user.findUnique({
      where: { id: parsed.data.recipientUserId },
      select: { id: true, name: true, status: true },
    });
    if (!recipient || recipient.status !== "ACTIVE") {
      return NextResponse.json({ error: "We couldn’t find that recipient." }, { status: 404 });
    }

    const res = await executeInternalWalletTransfer({
      environment: "SANDBOX",
      senderUserId: session.user.id,
      recipientUserId: recipient.id,
      recipientDisplayName: recipient.name,
      amountMinor: toBigIntMinor(parsed.data.amountMinor),
      currency: parsed.data.currency,
      idempotencyKey: parsed.data.idempotencyKey,
      authorizationToken: parsed.data.authorizationToken,
      note: parsed.data.note ?? null,
      correlationId: req.headers.get("x-correlation-id") || randomUUID(),
    });

    return NextResponse.json({
      success: true,
      data: {
        transactionId: res.transactionId,
        reference: res.reference,
        environment: res.environment,
        status: res.status,
        currency: res.currency,
        principalMinor: res.principalMinor.toString(),
        platformFeeMinor: res.platformFeeMinor.toString(),
        totalDebitMinor: res.totalDebitMinor.toString(),
        recipientCreditMinor: res.recipientCreditMinor.toString(),
        disclosureLines: res.feeBreakdown.disclosureLines,
        journalEntryId: res.journalEntryId,
        senderAvailableAfterMinor: res.senderAvailableAfterMinor.toString(),
        idempotentReplay: res.idempotentReplay,
        completedAt: res.completedAt,
      },
    });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
