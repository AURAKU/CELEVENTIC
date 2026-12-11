import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/auth";
import { celeWalletErrorResponse } from "@/lib/celewallet/http-errors";
import { rateLimitHighRisk } from "@/lib/rate-limit";
import { runDocumentedSandboxInternalTransferPreview } from "@/lib/fintech/sandbox-internal-transfer-preview";

export const dynamic = "force-dynamic";

/**
 * Documented sandbox internal transfer preview.
 * The journal writer runs only when sandboxWallet and sandboxInternalTransfers
 * are both enabled. Otherwise the response is a gated refusal.
 */
export async function POST(req: NextRequest) {
  const session = await getSession();
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized", journalWritten: false, posted: false }, { status: 401 });
  }

  const rl = await rateLimitHighRisk(`celepay:sandbox-transfer-preview:${session.user.id}`, 20, 300);
  if (!rl.success) {
    return NextResponse.json(
      {
        success: false,
        error: rl.failClosed ? "Transfer preview security check unavailable" : "Too many transfer preview attempts",
        journalWritten: false,
        posted: false,
        settlementConfirmed: false,
        providerCalled: false,
      },
      { status: rl.failClosed ? 503 : 429 }
    );
  }

  const body = await req.json().catch(() => null);
  const raw = body && typeof body === "object" ? (body as Record<string, unknown>) : {};

  try {
    const outcome = await runDocumentedSandboxInternalTransferPreview(
      {
        recipientUserId: raw.recipientUserId,
        amountMinor: raw.amountMinor,
        currency: raw.currency,
        idempotencyKey: raw.idempotencyKey,
        authorizationToken: raw.authorizationToken,
        note: raw.note,
        senderUserId: session.user.id,
        environment: "SANDBOX",
      },
      {
        postJournal: async (input) => {
          const { executeInternalWalletTransfer } = await import("@/services/celewallet/transfer.service");
          const res = await executeInternalWalletTransfer({
            ...input,
            correlationId: req.headers.get("x-correlation-id") || randomUUID(),
          });
          return {
            transactionId: res.transactionId,
            journalEntryId: res.journalEntryId,
            reference: res.reference,
            status: res.status,
          };
        },
      }
    );

    return NextResponse.json({ success: outcome.success, data: outcome }, { status: outcome.httpStatus });
  } catch (error) {
    return celeWalletErrorResponse(error);
  }
}
