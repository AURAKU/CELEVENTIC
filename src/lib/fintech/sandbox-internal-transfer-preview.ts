/**
 * Documented CelePay sandbox internal transfer preview.
 *
 * Posts only through the existing CeleWallet transfer writer, and only when
 * the environment is SANDBOX and both sandboxWallet and sandboxInternalTransfers
 * are enabled. Otherwise it returns a gated refusal and does not call that writer.
 * This is not a settlement confirmation and it does not call a payment provider.
 * It does not create a second ledger and it does not enable live-money flags.
 */

import {
  DEFAULT_CELEWALLET_FEE_POLICIES,
  quoteCeleWalletFees,
} from "@/lib/celewallet/pricing-and-contracts";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import { CELEPAY_PRODUCT_NAME } from "@/lib/fintech/celepay-wallet";

export const SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION = [
  "CelePay sandbox internal transfer preview.",
  "The fee quote uses the existing internal-transfer policy on the CeleWallet ledger (namespace celewallet).",
  "A journal is posted only when the environment is SANDBOX and both sandboxWallet and sandboxInternalTransfers are enabled.",
  "If either sandbox flag is off, this workflow returns a gated refusal and does not write a journal.",
  "Live-money flags do not enable this workflow.",
  "This preview is not a settlement confirmation and does not call a payment provider.",
].join(" ");

const AMOUNT_CAP = BigInt(50_000_000);

export type SandboxInternalTransferPostInput = {
  environment: "SANDBOX";
  senderUserId: string;
  recipientUserId: string;
  amountMinor: bigint;
  currency: string;
  idempotencyKey: string;
  authorizationToken: string;
  note: string | null;
};

export type SandboxInternalTransferPostResult = {
  transactionId: string;
  journalEntryId: string;
  reference: string;
  status: string;
};

export type SandboxJournalPoster = (
  input: SandboxInternalTransferPostInput
) => Promise<SandboxInternalTransferPostResult>;

export type SandboxTransferPreview = {
  workflow: "sandbox_internal_transfer_preview";
  product: typeof CELEPAY_PRODUCT_NAME;
  ledgerNamespace: "celewallet";
  secondLedger: false;
  environment: "SANDBOX";
  senderUserId: string;
  recipientUserId: string;
  amountMinor: string;
  currency: string;
  platformFeeMinor: string;
  totalDebitMinor: string;
  recipientCreditMinor: string;
  disclosureLines: string[];
  sandboxWalletEnabled: boolean;
  sandboxInternalTransfersEnabled: boolean;
  journalEntryId: string | null;
  transactionId: string | null;
  reference: string | null;
};

export type SandboxInternalTransferPreviewResult = {
  success: boolean;
  httpStatus: 200 | 400 | 403;
  decision: "posted" | "gated" | "validation_error";
  code: string;
  message: string;
  documentation: string;
  journalWritten: boolean;
  posted: boolean;
  settlementConfirmed: false;
  providerCalled: false;
  liveMoneyFlagsChanged: false;
  preview: SandboxTransferPreview | null;
};

type NormalizedPreview = {
  senderUserId: string;
  recipientUserId: string;
  amountMinor: bigint;
  currency: string;
  idempotencyKey: string;
  authorizationToken: string;
  note: string | null;
};

function asRecord(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== "object" || Array.isArray(input)) return {};
  return input as Record<string, unknown>;
}

function parseAmountMinor(value: unknown): bigint | null {
  if (typeof value === "bigint") {
    if (value <= BigInt(0) || value > AMOUNT_CAP) return null;
    return value;
  }
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value) || value <= 0 || value > Number(AMOUNT_CAP)) return null;
    return BigInt(value);
  }
  if (typeof value === "string" && /^[1-9]\d{0,11}$/.test(value)) {
    const parsed = BigInt(value);
    if (parsed <= BigInt(0) || parsed > AMOUNT_CAP) return null;
    return parsed;
  }
  return null;
}

function normalizePreview(input: unknown): { ok: true; value: NormalizedPreview } | { ok: false; message: string } {
  const raw = asRecord(input);
  const senderUserId = typeof raw.senderUserId === "string" ? raw.senderUserId.trim() : "";
  const recipientUserId = typeof raw.recipientUserId === "string" ? raw.recipientUserId.trim() : "";
  const amountMinor = parseAmountMinor(raw.amountMinor);
  const currencyRaw = raw.currency === undefined ? "GHS" : raw.currency;
  const currency = typeof currencyRaw === "string" ? currencyRaw.trim().toUpperCase() : "";
  const idempotencyKey = typeof raw.idempotencyKey === "string" ? raw.idempotencyKey.trim() : "";
  const authorizationToken = typeof raw.authorizationToken === "string" ? raw.authorizationToken.trim() : "";
  const note =
    raw.note === undefined || raw.note === null
      ? null
      : typeof raw.note === "string"
        ? raw.note
        : null;

  if (!senderUserId || !recipientUserId) {
    return { ok: false, message: "Sender and recipient are required." };
  }
  if (senderUserId === recipientUserId) {
    return { ok: false, message: "Sender and recipient must differ." };
  }
  if (!amountMinor) {
    return { ok: false, message: "amountMinor must be a positive integer within the sandbox cap." };
  }
  if (!/^[A-Z]{3}$/.test(currency)) {
    return { ok: false, message: "currency must be a 3-letter code." };
  }
  if (idempotencyKey.length < 8 || idempotencyKey.length > 128) {
    return { ok: false, message: "idempotencyKey must be 8 to 128 characters." };
  }
  if (authorizationToken.length < 12 || authorizationToken.length > 256) {
    return { ok: false, message: "authorizationToken is required." };
  }
  if (raw.note != null && typeof raw.note !== "string") {
    return { ok: false, message: "note must be text." };
  }
  if (note && note.length > 140) {
    return { ok: false, message: "note must be 140 characters or fewer." };
  }

  return {
    ok: true,
    value: {
      senderUserId,
      recipientUserId,
      amountMinor,
      currency,
      idempotencyKey,
      authorizationToken,
      note,
    },
  };
}

export function sandboxInternalTransferPostAllowed(
  env: Record<string, string | undefined>,
  environment: string
): boolean {
  if (environment !== "SANDBOX") return false;
  return (
    isEcosystemFeatureEnabled("sandboxWallet", env) &&
    isEcosystemFeatureEnabled("sandboxInternalTransfers", env)
  );
}

function refusal(input: {
  httpStatus: 400 | 403;
  decision: "gated" | "validation_error";
  code: string;
  message: string;
  preview: SandboxTransferPreview | null;
}): SandboxInternalTransferPreviewResult {
  return {
    success: false,
    httpStatus: input.httpStatus,
    decision: input.decision,
    code: input.code,
    message: input.message,
    documentation: SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION,
    journalWritten: false,
    posted: false,
    settlementConfirmed: false,
    providerCalled: false,
    liveMoneyFlagsChanged: false,
    preview: input.preview,
  };
}

function documentedPreview(
  value: NormalizedPreview,
  flags: { sandboxWallet: boolean; sandboxInternalTransfers: boolean },
  journal: { journalEntryId: string | null; transactionId: string | null; reference: string | null }
): SandboxTransferPreview {
  const fees = quoteCeleWalletFees(value.amountMinor, {
    ...DEFAULT_CELEWALLET_FEE_POLICIES.INTERNAL_WALLET_P2P,
    currency: value.currency,
  });
  return {
    workflow: "sandbox_internal_transfer_preview",
    product: CELEPAY_PRODUCT_NAME,
    ledgerNamespace: "celewallet",
    secondLedger: false,
    environment: "SANDBOX",
    senderUserId: value.senderUserId,
    recipientUserId: value.recipientUserId,
    amountMinor: value.amountMinor.toString(),
    currency: value.currency,
    platformFeeMinor: fees.platformFeeMinor.toString(),
    totalDebitMinor: fees.totalDebitMinor.toString(),
    recipientCreditMinor: fees.recipientCreditMinor.toString(),
    disclosureLines: [...fees.disclosureLines],
    sandboxWalletEnabled: flags.sandboxWallet,
    sandboxInternalTransfersEnabled: flags.sandboxInternalTransfers,
    journalEntryId: journal.journalEntryId,
    transactionId: journal.transactionId,
    reference: journal.reference,
  };
}

/**
 * Document the transfer, then post on the existing ledger only when both
 * sandbox flags allow it. The journal writer is not called on any other path.
 */
export async function runDocumentedSandboxInternalTransferPreview(
  input: unknown,
  options: {
    env?: Record<string, string | undefined>;
    postJournal: SandboxJournalPoster;
  }
): Promise<SandboxInternalTransferPreviewResult> {
  const env = options.env ?? process.env;
  const normalized = normalizePreview(input);
  if (!normalized.ok) {
    return refusal({
      httpStatus: 400,
      decision: "validation_error",
      code: "VALIDATION_ERROR",
      message: normalized.message,
      preview: null,
    });
  }

  const raw = asRecord(input);
  const environment = typeof raw.environment === "string" ? raw.environment.trim().toUpperCase() : "";
  const sandboxWallet = isEcosystemFeatureEnabled("sandboxWallet", env);
  const sandboxInternalTransfers = isEcosystemFeatureEnabled("sandboxInternalTransfers", env);
  const flags = { sandboxWallet, sandboxInternalTransfers };
  const preview = documentedPreview(normalized.value, flags, {
    journalEntryId: null,
    transactionId: null,
    reference: null,
  });

  if (!sandboxInternalTransferPostAllowed(env, environment)) {
    const reason =
      environment !== "SANDBOX"
        ? "This preview posts only in the SANDBOX environment."
        : `Gated refusal. sandboxWallet=${sandboxWallet} sandboxInternalTransfers=${sandboxInternalTransfers}. No journal was written.`;
    return refusal({
      httpStatus: 403,
      decision: "gated",
      code: environment !== "SANDBOX" ? "SANDBOX_ONLY" : "SANDBOX_TRANSFER_GATED",
      message: reason,
      preview,
    });
  }

  const posted = await options.postJournal({
    environment: "SANDBOX",
    senderUserId: normalized.value.senderUserId,
    recipientUserId: normalized.value.recipientUserId,
    amountMinor: normalized.value.amountMinor,
    currency: normalized.value.currency,
    idempotencyKey: normalized.value.idempotencyKey,
    authorizationToken: normalized.value.authorizationToken,
    note: normalized.value.note,
  });

  if (!posted.journalEntryId) {
    throw new Error("Existing CeleWallet ledger did not return a journal entry.");
  }

  return {
    success: true,
    httpStatus: 200,
    decision: "posted",
    code: "POSTED",
    message:
      "Sandbox journal posted on the existing CeleWallet ledger. This is not a settlement confirmation and no payment provider was called.",
    documentation: SANDBOX_INTERNAL_TRANSFER_PREVIEW_DOCUMENTATION,
    journalWritten: true,
    posted: true,
    settlementConfirmed: false,
    providerCalled: false,
    liveMoneyFlagsChanged: false,
    preview: documentedPreview(normalized.value, flags, {
      journalEntryId: posted.journalEntryId,
      transactionId: posted.transactionId,
      reference: posted.reference,
    }),
  };
}
