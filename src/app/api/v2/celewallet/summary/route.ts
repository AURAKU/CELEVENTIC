import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { getSession } from "@/lib/auth";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import {
  CUSTOMER_SIGN_IN_AGAIN,
  CUSTOMER_TRY_LATER,
  CUSTOMER_WAIT_A_MOMENT,
  customerRequestProblem,
} from "@/lib/celewallet/customer-messages";
import { toBigIntMinor } from "@/lib/celewallet/pg-pool";
import {
  creditSandboxWallet,
  ensureUserWalletBuckets,
} from "@/services/celewallet/ledger-engine.service";
import { getPaymentPinStatus } from "@/services/celewallet/payment-auth.service";
import { celepayApiProduct } from "@/lib/fintech/celepay-wallet";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }

  const currency = (new URL(req.url).searchParams.get("currency") || "GHS").trim().toUpperCase();
  try {
    const [buckets, pinStatus] = await Promise.all([
      ensureUserWalletBuckets("SANDBOX", session.user.id, currency),
      getPaymentPinStatus(session.user.id),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        product: celepayApiProduct(),
        environment: "SANDBOX",
        liveFinancialEnabled: isEcosystemFeatureEnabled("liveWallet"),
        sandboxTopUpAllowed: process.env.NODE_ENV !== "production" || process.env.NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET === "true",
        currency: buckets.currency,
        buckets: {
          availableMinor: buckets.availableMinor.toString(),
          pendingMinor: buckets.pendingMinor.toString(),
          reservedMinor: buckets.reservedMinor.toString(),
          restrictedMinor: buckets.restrictedMinor.toString(),
          totalMinor: buckets.totalMinor.toString(),
        },
        statuses: buckets.statuses,
        pinStatus,
        receiveQrPayload: `cele://v1/pay-receive/${session.user.id}`,
      },
    });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}

const sandboxTopUpSchema = z.object({
  amountMinor: z.number().int().positive().max(1_000_000),
  currency: z.string().length(3).default("GHS"),
  idempotencyKey: z.string().min(4).max(128).optional(),
});

/**
 * Strictly sandbox-only test credit endpoint. Never touches LIVE ledger or real money.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: CUSTOMER_SIGN_IN_AGAIN }, { status: 401 });
  }

  if (process.env.NODE_ENV === "production" && !isEcosystemFeatureEnabled("sandboxWallet")) {
    return NextResponse.json(
      { error: "Practice money isn’t available right now." },
      { status: 403 }
    );
  }

  const rl = await rateLimitHighRisk(`celewallet:sandbox-topup:${session.user.id}`, 10, 300);
  if (!rl.success) {
    return NextResponse.json(
      { error: rl.failClosed ? CUSTOMER_TRY_LATER : CUSTOMER_WAIT_A_MOMENT },
      { status: rl.failClosed ? 503 : 429 }
    );
  }

  const parsed = sandboxTopUpSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json(
      { error: customerRequestProblem(parsed.error.errors[0]?.message) },
      { status: 400 }
    );
  }

  try {
    const res = await creditSandboxWallet({
      userId: session.user.id,
      amountMinor: toBigIntMinor(parsed.data.amountMinor),
      currency: parsed.data.currency,
      idempotencyKey: parsed.data.idempotencyKey || `sbx-topup:${session.user.id}:${randomUUID()}`,
      actorUserId: session.user.id,
      correlationId: randomUUID(),
      description: "Sandbox test credit (not real money)",
    });

    const buckets = await ensureUserWalletBuckets("SANDBOX", session.user.id, parsed.data.currency);
    return NextResponse.json({
      success: true,
      data: {
        journalEntryId: res.journalEntryId,
        reference: res.reference,
        availableMinor: buckets.availableMinor.toString(),
      },
    });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
