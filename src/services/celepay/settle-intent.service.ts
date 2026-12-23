/**
 * Sandbox settlement of a CelePay payment request or merchant invoice.
 * The intent row is not a ledger. Money moves only through CeleWallet
 * after PIN authorization. Live environment posting stays refused.
 */

import { CeleWalletError } from "@/lib/celewallet/pg-pool";
import { authorizeTransactionWithPin } from "@/services/celewallet/payment-auth.service";
import { executeInternalWalletTransfer } from "@/services/celewallet/transfer.service";
import type { CelePayIntentRecord, CelePayIntentRepository } from "@/services/celepay/intent.service";

const PAYABLE_NAMESPACES = new Set(["payment_request", "invoice", "fixed_amount", "merchant_static"]);

export type SettleIntentResult =
  | {
      ok: true;
      intent: CelePayIntentRecord;
      transactionId: string;
      reference: string;
      journalEntryId: string;
      environment: "SANDBOX";
      liveMoney: false;
    }
  | { ok: false; status: number; error: string };

export async function settleCelePayIntent(input: {
  payerUserId: string;
  intentId: string;
  pin: string;
  repo: CelePayIntentRepository;
}): Promise<SettleIntentResult> {
  const intent = await input.repo.findPayable(input.payerUserId, input.intentId);
  if (!intent) return { ok: false, status: 404, error: "Payment request not found." };
  if (intent.status === "CANCELLED") return { ok: false, status: 409, error: "This request was cancelled." };
  if (intent.status === "SETTLED") {
    return { ok: false, status: 409, error: "This request is already settled." };
  }
  if (intent.status !== "DRAFT") return { ok: false, status: 409, error: "This request cannot be paid." };
  if (!PAYABLE_NAMESPACES.has(intent.namespace)) {
    return { ok: false, status: 400, error: "This draft type cannot be settled as a payment." };
  }
  if (intent.amountMinor == null || intent.amountMinor <= 0) {
    return { ok: false, status: 400, error: "Set an amount before paying." };
  }
  if (new Date(intent.expiresAt).getTime() <= Date.now()) {
    return { ok: false, status: 409, error: "This request has expired." };
  }

  try {
    const auth = await authorizeTransactionWithPin({
      userId: input.payerUserId,
      pin: input.pin,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: intent.ownerUserId,
      amountMinor: BigInt(intent.amountMinor),
      currency: intent.currency,
    });
    const transfer = await executeInternalWalletTransfer({
      environment: "SANDBOX",
      senderUserId: input.payerUserId,
      recipientUserId: intent.ownerUserId,
      amountMinor: BigInt(intent.amountMinor),
      currency: intent.currency,
      idempotencyKey: `celepay-intent:${intent.id}`,
      authorizationToken: auth.authorizationToken,
      note: `${intent.namespace}:${intent.id}`,
    });
    const settled = await input.repo.markSettled(intent.id);
    return {
      ok: true,
      intent: settled,
      transactionId: transfer.transactionId,
      reference: transfer.reference,
      journalEntryId: transfer.journalEntryId,
      environment: "SANDBOX",
      liveMoney: false,
    };
  } catch (error) {
    if (error instanceof CeleWalletError) {
      return { ok: false, status: error.httpStatus, error: error.message };
    }
    return { ok: false, status: 503, error: "The sandbox ledger is unavailable." };
  }
}
