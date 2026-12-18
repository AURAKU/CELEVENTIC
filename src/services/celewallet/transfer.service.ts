/**
 * CeleWallet Internal Transfers, Receipts, Cursor History, Outbox Replay &
 * Financial Deletion Eligibility (Phase 10.2D).
 */

import { createHash, randomUUID } from "node:crypto";
import { encodeCursor, decodeCursor, clampCursorLimit } from "@/lib/ecosystem/cursor-pagination";
import { prisma } from "@/lib/prisma";
import {
  assertTransactionStatusTransition,
  type CwEnvironment,
  type CwTransactionStatus,
  type CwTransactionType,
} from "@/lib/celewallet/accounting-types";
import {
  DEFAULT_CELEWALLET_FEE_POLICIES,
  quoteCeleWalletFees,
  type TransparentFeeBreakdown,
} from "@/lib/celewallet/pricing-and-contracts";
import {
  CeleWalletError,
  getCeleWalletPgClient,
  toBigIntMinor,
  withCeleWalletTx,
  type CwPgClient,
} from "@/lib/celewallet/pg-pool";
import {
  assertEnvironmentAuthorized,
  ensureUserWalletBuckets,
  postJournalEntryInTx,
} from "@/services/celewallet/ledger-engine.service";
import { consumeTransactionAuthTokenInTx } from "@/services/celewallet/payment-auth.service";
import { evaluateTransferRisk, type RiskEvaluationResult } from "@/services/celewallet/risk-engine.service";
import { hashTransactionAuthorizationDetails } from "@/lib/authorization/details-hash";

const ZERO = BigInt(0);

export interface SandboxTransferInput {
  environment: CwEnvironment;
  senderUserId: string;
  recipientUserId: string;
  recipientDisplayName?: string | null;
  amountMinor: bigint;
  currency: string;
  idempotencyKey: string;
  authorizationToken: string;
  note?: string | null;
  correlationId?: string;
}

export interface SandboxTransferResult {
  transactionId: string;
  reference: string;
  environment: CwEnvironment;
  status: CwTransactionStatus;
  currency: string;
  principalMinor: bigint;
  platformFeeMinor: bigint;
  totalDebitMinor: bigint;
  recipientCreditMinor: bigint;
  feeBreakdown: TransparentFeeBreakdown;
  journalEntryId: string;
  senderAvailableAfterMinor: bigint;
  recipientAvailableAfterMinor: bigint;
  idempotentReplay: boolean;
  riskDecision: RiskEvaluationResult["decision"];
  completedAt: string;
}

function hashTransferPayload(input: {
  senderUserId: string;
  recipientUserId: string;
  amountMinor: bigint;
  currency: string;
}): string {
  return createHash("sha256")
    .update(
      JSON.stringify({
        senderUserId: input.senderUserId,
        recipientUserId: input.recipientUserId,
        amountMinor: input.amountMinor.toString(),
        currency: input.currency.trim().toUpperCase(),
      })
    )
    .digest("hex");
}

/**
 * Executes an atomic zero-platform-fee internal transfer between two
 * Celeventic users bound to immutable `userId`s.
 */
export async function executeInternalWalletTransfer(
  input: SandboxTransferInput,
  client?: CwPgClient
): Promise<SandboxTransferResult> {
  assertEnvironmentAuthorized(input.environment);
  const currency = input.currency.trim().toUpperCase();
  const correlationId = input.correlationId ?? randomUUID();

  if (input.senderUserId === input.recipientUserId) {
    throw new CeleWalletError("VALIDATION_ERROR", "Sender and recipient must differ.", 400);
  }
  if (input.amountMinor <= ZERO) {
    throw new CeleWalletError("VALIDATION_ERROR", "Transfer amountMinor must be positive.", 400);
  }
  if (!input.idempotencyKey?.trim()) {
    throw new CeleWalletError("VALIDATION_ERROR", "idempotencyKey is required.", 400);
  }

  const pg = client ?? getCeleWalletPgClient();
  const payloadFingerprint = hashTransferPayload(input);

  // Idempotency fast-path check (also enforced by DB UNIQUE constraint inside TX)
  const existingRows = await pg.$queryRaw<
    Array<{
      id: string;
      reference: string;
      status: string;
      currency: string;
      principal_minor: bigint;
      platform_fee_minor: bigint;
      total_debit_minor: bigint;
      recipient_credit_minor: bigint;
      journal_entry_id: string | null;
      sender_user_id: string | null;
      recipient_user_id: string | null;
      completed_at: Date | null;
      metadata_json: Record<string, unknown>;
    }>
  >`
    SELECT id, reference, status, currency, principal_minor, platform_fee_minor,
           total_debit_minor, recipient_credit_minor, journal_entry_id,
           sender_user_id, recipient_user_id, completed_at, metadata_json
    FROM cw_financial_transactions
    WHERE environment = ${input.environment}
      AND idempotency_key = ${input.idempotencyKey}
    LIMIT 1
  `;

  if (existingRows.length > 0) {
    const ex = existingRows[0];
    const existingHash =
      typeof ex.metadata_json?.payloadFingerprint === "string"
        ? ex.metadata_json.payloadFingerprint
        : null;
    if (
      existingHash !== payloadFingerprint ||
      ex.sender_user_id !== input.senderUserId ||
      ex.recipient_user_id !== input.recipientUserId
    ) {
      throw new CeleWalletError(
        "IDEMPOTENCY_PAYLOAD_MISMATCH",
        "Idempotency key already used with a different transfer payload.",
        409
      );
    }

    const [sSnap, rSnap] = await Promise.all([
      ensureUserWalletBuckets(input.environment, input.senderUserId, currency, "PERSONAL_USER", pg),
      ensureUserWalletBuckets(input.environment, input.recipientUserId, currency, "PERSONAL_USER", pg),
    ]);
    const feeBreakdown = quoteCeleWalletFees(input.amountMinor, {
      ...DEFAULT_CELEWALLET_FEE_POLICIES.INTERNAL_WALLET_P2P,
      currency,
    });
    return {
      transactionId: ex.id,
      reference: ex.reference,
      environment: input.environment,
      status: ex.status as CwTransactionStatus,
      currency: ex.currency,
      principalMinor: toBigIntMinor(ex.principal_minor),
      platformFeeMinor: toBigIntMinor(ex.platform_fee_minor),
      totalDebitMinor: toBigIntMinor(ex.total_debit_minor),
      recipientCreditMinor: toBigIntMinor(ex.recipient_credit_minor),
      feeBreakdown,
      journalEntryId: ex.journal_entry_id ?? "",
      senderAvailableAfterMinor: sSnap.availableMinor,
      recipientAvailableAfterMinor: rSnap.availableMinor,
      idempotentReplay: true,
      riskDecision: "ALLOW",
      completedAt: (ex.completed_at ?? new Date()).toISOString(),
    };
  }

  // Pull sender risk context from SQLite (if available in dev/app runtime)
  const senderUser = await prisma.user
    .findUnique({
      where: { id: input.senderUserId },
      select: { createdAt: true, sessionInvalidatedAt: true },
    })
    .catch(() => null);

  const senderSnapPre = await ensureUserWalletBuckets(
    input.environment,
    input.senderUserId,
    currency,
    "PERSONAL_USER",
    pg
  );

  const feeBreakdown = quoteCeleWalletFees(input.amountMinor, {
    ...DEFAULT_CELEWALLET_FEE_POLICIES.INTERNAL_WALLET_P2P,
    currency,
  });

  const reference = `CW-${input.environment === "SANDBOX" ? "SBX" : "TX"}-${randomUUID()
    .slice(0, 10)
    .toUpperCase()}`;

  const risk = await evaluateTransferRisk(
    {
      environment: input.environment,
      senderUserId: input.senderUserId,
      recipientUserId: input.recipientUserId,
      amountMinor: input.amountMinor,
      currency,
      accountCreatedAt: senderUser?.createdAt ?? null,
      recentSessionInvalidatedAt: senderUser?.sessionInvalidatedAt ?? null,
      hasRestrictedWalletBucket:
        senderSnapPre.statuses.available === "RESTRICTED" ||
        senderSnapPre.statuses.available === "FROZEN",
      transactionRef: reference,
    },
    pg
  );

  if (risk.decision === "BLOCK" || risk.decision === "MANUAL_REVIEW") {
    throw new CeleWalletError(
      "RISK_BLOCKED",
      risk.reasons[0]?.explanation || "Transfer held by CeleWallet financial risk policy.",
      403,
      { decision: risk.decision, alertId: risk.alertId, reasons: risk.reasons }
    );
  }

  return withCeleWalletTx(async (tx) => {
    // 1. Validate & atomically consume single-use, recipient+amount bound PIN token
    const consumedAuth = await consumeTransactionAuthTokenInTx(tx, {
      userId: input.senderUserId,
      authorizationToken: input.authorizationToken,
      expectedPurpose: "INTERNAL_TRANSFER",
      expectedRecipientUserId: input.recipientUserId,
      expectedAmountMinor: input.amountMinor,
      expectedCurrency: currency,
      expectedDetailsHash: hashTransactionAuthorizationDetails({
        payerUserId: input.senderUserId,
        recipientUserId: input.recipientUserId,
        amountMinor: input.amountMinor.toString(),
        currency,
        feeMinor: "0",
        paymentSource: "WALLET",
        action: "INTERNAL_TRANSFER",
        purpose: "INTERNAL_TRANSFER",
      }),
    });

    // 2. Transition explicitly through the transaction state machine
    let state: CwTransactionStatus = "CREATED";
    assertTransactionStatusTransition(state, "AUTHORIZED");
    state = "AUTHORIZED";
    assertTransactionStatusTransition(state, "PROCESSING");
    state = "PROCESSING";

    // 3. Provision / resolve sender & recipient AVAILABLE buckets
    const [senderSnap, recipientSnap] = await Promise.all([
      ensureUserWalletBuckets(input.environment, input.senderUserId, currency, "PERSONAL_USER", tx),
      ensureUserWalletBuckets(input.environment, input.recipientUserId, currency, "PERSONAL_USER", tx),
    ]);

    const txId = `cwtx_${randomUUID().replace(/-/g, "")}`;

    // 4. Post balanced double-entry journal + outbox atomically
    const posted = await postJournalEntryInTx(tx, {
      environment: input.environment,
      idempotencyKey: `tx-journal:${input.idempotencyKey}`,
      currency,
      entryType: "INTERNAL_TRANSFER",
      reference,
      correlationId,
      actorUserId: input.senderUserId,
      description: `Internal CeleWallet transfer (${reference})`,
      auditEvidence: {
        authTokenId: consumedAuth.tokenId,
        riskDecision: risk.decision,
        riskScore: risk.riskScore,
        feeWaived: feeBreakdown.isCompletelyFree,
      },
      lines: [
        {
          accountId: senderSnap.accountIds.available,
          direction: "DEBIT",
          amountMinor: feeBreakdown.totalDebitMinor,
          currency,
          memo: `Transfer sent to ${input.recipientUserId}`,
        },
        {
          accountId: recipientSnap.accountIds.available,
          direction: "CREDIT",
          amountMinor: feeBreakdown.recipientCreditMinor,
          currency,
          memo: `Transfer received from ${input.senderUserId}`,
        },
      ],
      outboxEvent: {
        eventType: "CELEWALLET_INTERNAL_TRANSFER_COMPLETED",
        aggregateType: "FINANCIAL_TRANSACTION",
        aggregateId: txId,
        idempotencyKey: `outbox:tx:${input.idempotencyKey}`,
        payload: {
          transactionId: txId,
          reference,
          environment: input.environment,
          currency,
          principalMinor: input.amountMinor.toString(),
          platformFeeMinor: feeBreakdown.platformFeeMinor.toString(),
          senderUserId: input.senderUserId,
          recipientUserId: input.recipientUserId,
          note: input.note ?? null,
        },
      },
    });

    assertTransactionStatusTransition(state, "COMPLETED");
    state = "COMPLETED";

    const completedAt = new Date();
    const metadata = {
      payloadFingerprint,
      authTokenId: consumedAuth.tokenId,
      riskDecision: risk.decision,
      riskScore: risk.riskScore,
      disclosureLines: feeBreakdown.disclosureLines,
    };

    await tx.$executeRaw`
      INSERT INTO cw_financial_transactions (
        id, environment, reference, idempotency_key, tx_type, status, currency,
        principal_minor, platform_fee_minor, provider_fee_minor, merchant_fee_minor,
        tax_minor, fx_fee_minor, waived_fee_minor, total_debit_minor, recipient_credit_minor,
        sender_user_id, recipient_user_id, recipient_display_name, note,
        journal_entry_id, correlation_id, metadata_json, completed_at
      )
      VALUES (
        ${txId}, ${input.environment}, ${reference}, ${input.idempotencyKey},
        'INTERNAL_TRANSFER', ${state}, ${currency},
        ${input.amountMinor}, ${feeBreakdown.platformFeeMinor}, ${feeBreakdown.externalProviderFeeMinor},
        ${feeBreakdown.merchantServiceFeeMinor}, ${feeBreakdown.statutoryTaxMinor},
        ${feeBreakdown.fxConversionFeeMinor}, ${feeBreakdown.promotionalWaiverMinor},
        ${feeBreakdown.totalDebitMinor}, ${feeBreakdown.recipientCreditMinor},
        ${input.senderUserId}, ${input.recipientUserId}, ${input.recipientDisplayName ?? null},
        ${input.note ?? null}, ${posted.journalEntryId}, ${correlationId},
        ${JSON.stringify(metadata)}::jsonb, ${completedAt}
      )
    `;

    const [senderAfter, recipientAfter] = await Promise.all([
      ensureUserWalletBuckets(input.environment, input.senderUserId, currency, "PERSONAL_USER", tx),
      ensureUserWalletBuckets(input.environment, input.recipientUserId, currency, "PERSONAL_USER", tx),
    ]);

    return {
      transactionId: txId,
      reference,
      environment: input.environment,
      status: state,
      currency,
      principalMinor: input.amountMinor,
      platformFeeMinor: feeBreakdown.platformFeeMinor,
      totalDebitMinor: feeBreakdown.totalDebitMinor,
      recipientCreditMinor: feeBreakdown.recipientCreditMinor,
      feeBreakdown,
      journalEntryId: posted.journalEntryId,
      senderAvailableAfterMinor: senderAfter.availableMinor,
      recipientAvailableAfterMinor: recipientAfter.availableMinor,
      idempotentReplay: false,
      riskDecision: risk.decision,
      completedAt: completedAt.toISOString(),
    };
  }, { client: pg });
}

export interface WalletTransactionListItem {
  id: string;
  reference: string;
  environment: CwEnvironment;
  txType: CwTransactionType;
  status: CwTransactionStatus;
  directionForUser: "OUTBOUND" | "INBOUND" | "INTERNAL";
  currency: string;
  principalMinor: string;
  platformFeeMinor: string;
  totalDebitMinor: string;
  recipientCreditMinor: string;
  senderUserId: string | null;
  recipientUserId: string | null;
  recipientDisplayName: string | null;
  note: string | null;
  journalEntryId: string | null;
  createdAt: string;
  completedAt: string | null;
}

export async function listWalletTransactionsCursor(
  input: {
    environment: CwEnvironment;
    userId: string;
    cursor?: string | null;
    limit?: number | null;
    currency?: string | null;
    txType?: string | null;
    status?: string | null;
    dateFrom?: string | null;
    dateTo?: string | null;
    minAmountMinor?: bigint | null;
    maxAmountMinor?: bigint | null;
    search?: string | null;
  },
  client?: CwPgClient
): Promise<{
  items: WalletTransactionListItem[];
  nextCursor: string | null;
  hasMore: boolean;
}> {
  const pg = client ?? getCeleWalletPgClient();
  const limit = clampCursorLimit(input.limit ?? 20, 50);
  let cursorDate: Date | null = null;
  let cursorId: string | null = null;

  if (input.cursor) {
    const decoded = decodeCursor(input.cursor);
    if (!decoded || decoded.kind !== "ts_id") {
      throw new CeleWalletError("VALIDATION_ERROR", "Invalid or tampered pagination cursor.", 400);
    }
    cursorDate = new Date(decoded.ts);
    cursorId = decoded.id;
  }

  const currency = input.currency?.trim().toUpperCase() || null;
  const txType = input.txType?.trim() || null;
  const status = input.status?.trim() || null;
  const dateFrom = input.dateFrom ? new Date(input.dateFrom) : null;
  const dateTo = input.dateTo ? new Date(input.dateTo) : null;
  const searchPattern = input.search?.trim() ? `%${input.search.trim()}%` : null;

  const rows = await pg.$queryRaw<
    Array<{
      id: string;
      reference: string;
      environment: string;
      tx_type: string;
      status: string;
      currency: string;
      principal_minor: bigint;
      platform_fee_minor: bigint;
      total_debit_minor: bigint;
      recipient_credit_minor: bigint;
      sender_user_id: string | null;
      recipient_user_id: string | null;
      recipient_display_name: string | null;
      note: string | null;
      journal_entry_id: string | null;
      created_at: Date;
      completed_at: Date | null;
    }>
  >`
    SELECT id, reference, environment, tx_type, status, currency,
           principal_minor, platform_fee_minor, total_debit_minor, recipient_credit_minor,
           sender_user_id, recipient_user_id, recipient_display_name, note,
           journal_entry_id, created_at, completed_at
    FROM cw_financial_transactions
    WHERE environment = ${input.environment}
      AND (sender_user_id = ${input.userId} OR recipient_user_id = ${input.userId})
      AND (${currency}::text IS NULL OR currency = ${currency})
      AND (${txType}::text IS NULL OR tx_type = ${txType})
      AND (${status}::text IS NULL OR status = ${status})
      AND (${dateFrom}::timestamptz IS NULL OR created_at >= ${dateFrom})
      AND (${dateTo}::timestamptz IS NULL OR created_at <= ${dateTo})
      AND (${input.minAmountMinor ?? null}::bigint IS NULL OR principal_minor >= ${input.minAmountMinor ?? null})
      AND (${input.maxAmountMinor ?? null}::bigint IS NULL OR principal_minor <= ${input.maxAmountMinor ?? null})
      AND (
        ${searchPattern}::text IS NULL
        OR reference ILIKE ${searchPattern}
        OR COALESCE(recipient_display_name, '') ILIKE ${searchPattern}
        OR COALESCE(note, '') ILIKE ${searchPattern}
      )
      AND (
        ${cursorDate}::timestamptz IS NULL
        OR (created_at, id) < (${cursorDate}, ${cursorId})
      )
    ORDER BY created_at DESC, id DESC
    LIMIT ${limit + 1}
  `;

  const hasMore = rows.length > limit;
  const pageRows = hasMore ? rows.slice(0, limit) : rows;
  const tail = pageRows[pageRows.length - 1];
  const nextCursor =
    hasMore && tail
      ? encodeCursor({ kind: "ts_id", id: tail.id, ts: tail.created_at.toISOString() })
      : null;

  return {
    items: pageRows.map((r) => ({
      id: r.id,
      reference: r.reference,
      environment: r.environment as CwEnvironment,
      txType: r.tx_type as CwTransactionType,
      status: r.status as CwTransactionStatus,
      directionForUser:
        r.sender_user_id === input.userId && r.recipient_user_id === input.userId
          ? "INTERNAL"
          : r.sender_user_id === input.userId
            ? "OUTBOUND"
            : "INBOUND",
      currency: r.currency,
      principalMinor: toBigIntMinor(r.principal_minor).toString(),
      platformFeeMinor: toBigIntMinor(r.platform_fee_minor).toString(),
      totalDebitMinor: toBigIntMinor(r.total_debit_minor).toString(),
      recipientCreditMinor: toBigIntMinor(r.recipient_credit_minor).toString(),
      senderUserId: r.sender_user_id,
      recipientUserId: r.recipient_user_id,
      recipientDisplayName: r.recipient_display_name,
      note: r.note,
      journalEntryId: r.journal_entry_id,
      createdAt: r.created_at.toISOString(),
      completedAt: r.completed_at ? r.completed_at.toISOString() : null,
    })),
    nextCursor,
    hasMore,
  };
}

/**
 * Generates an authoritative transaction receipt enforcing strict object-level
 * isolation (caller must be sender or recipient; admin uses separate Financial
 * Command Centre). Never marks an unconfirmed transaction as a successful receipt.
 */
export async function getAuthoritativeTransactionReceipt(
  input: { environment: CwEnvironment; transactionId: string; callerUserId: string },
  client?: CwPgClient
) {
  const pg = client ?? getCeleWalletPgClient();
  const rows = await pg.$queryRaw<
    Array<{
      id: string;
      reference: string;
      environment: string;
      tx_type: string;
      status: string;
      currency: string;
      principal_minor: bigint;
      platform_fee_minor: bigint;
      provider_fee_minor: bigint;
      merchant_fee_minor: bigint;
      tax_minor: bigint;
      fx_fee_minor: bigint;
      waived_fee_minor: bigint;
      total_debit_minor: bigint;
      recipient_credit_minor: bigint;
      sender_user_id: string | null;
      recipient_user_id: string | null;
      recipient_display_name: string | null;
      note: string | null;
      journal_entry_id: string | null;
      reversal_journal_id: string | null;
      correlation_id: string;
      created_at: Date;
      completed_at: Date | null;
    }>
  >`
    SELECT * FROM cw_financial_transactions
    WHERE environment = ${input.environment}
      AND (id = ${input.transactionId} OR reference = ${input.transactionId})
    LIMIT 1
  `;

  if (rows.length === 0) {
    throw new CeleWalletError("NOT_FOUND", "Financial transaction receipt not found.", 404);
  }
  const tx = rows[0];
  if (tx.sender_user_id !== input.callerUserId && tx.recipient_user_id !== input.callerUserId) {
    throw new CeleWalletError("FORBIDDEN", "You do not have access to this financial receipt.", 403);
  }

  return {
    receiptType: tx.status === "COMPLETED" ? "CONFIRMED_PAYMENT_RECEIPT" : "TRANSACTION_STATUS_RECORD",
    isConfirmedSuccess: tx.status === "COMPLETED",
    transactionId: tx.id,
    reference: tx.reference,
    correlationId: tx.correlation_id,
    environment: tx.environment,
    txType: tx.tx_type,
    status: tx.status,
    currency: tx.currency,
    principalMinor: toBigIntMinor(tx.principal_minor).toString(),
    platformFeeMinor: toBigIntMinor(tx.platform_fee_minor).toString(),
    providerFeeMinor: toBigIntMinor(tx.provider_fee_minor).toString(),
    merchantFeeMinor: toBigIntMinor(tx.merchant_fee_minor).toString(),
    taxMinor: toBigIntMinor(tx.tax_minor).toString(),
    fxFeeMinor: toBigIntMinor(tx.fx_fee_minor).toString(),
    waivedFeeMinor: toBigIntMinor(tx.waived_fee_minor).toString(),
    totalDebitMinor: toBigIntMinor(tx.total_debit_minor).toString(),
    recipientCreditMinor: toBigIntMinor(tx.recipient_credit_minor).toString(),
    senderUserId: tx.sender_user_id,
    recipientUserId: tx.recipient_user_id,
    recipientDisplayName: tx.recipient_display_name,
    note: tx.note,
    journalEntryId: tx.journal_entry_id,
    reversalJournalId: tx.reversal_journal_id,
    createdAt: tx.created_at.toISOString(),
    completedAt: tx.completed_at ? tx.completed_at.toISOString() : null,
  };
}

/**
 * Durable PostgreSQL outbox replay & idempotent consumer dispatch.
 */
export async function replayCeleWalletOutbox(
  input: { environment: CwEnvironment; afterSeq?: bigint; limit?: number },
  client?: CwPgClient
) {
  const pg = client ?? getCeleWalletPgClient();
  const afterSeq = input.afterSeq ?? ZERO;
  const limit = Math.min(Math.max(1, input.limit ?? 50), 200);

  const rows = await pg.$queryRaw<
    Array<{
      stream_seq: bigint;
      event_id: string;
      event_type: string;
      aggregate_type: string;
      aggregate_id: string;
      payload_json: Record<string, unknown>;
      status: string;
      created_at: Date;
    }>
  >`
    SELECT stream_seq, event_id, event_type, aggregate_type, aggregate_id,
           payload_json, status, created_at
    FROM cw_outbox_events
    WHERE environment = ${input.environment}
      AND stream_seq > ${afterSeq}
    ORDER BY stream_seq ASC
    LIMIT ${limit}
  `;

  return rows.map((r) => ({
    streamSeq: toBigIntMinor(r.stream_seq),
    eventId: r.event_id,
    eventType: r.event_type,
    aggregateType: r.aggregate_type,
    aggregateId: r.aggregate_id,
    payload: r.payload_json,
    status: r.status,
    createdAt: r.created_at.toISOString(),
  }));
}

export async function consumeCeleWalletOutboxEventIdempotently(
  input: {
    consumerName: string;
    eventId: string;
    handler: () => Promise<void>;
  },
  client?: CwPgClient
): Promise<{ processed: boolean; duplicateSuppressed: boolean }> {
  const pg = client ?? getCeleWalletPgClient();
  return withCeleWalletTx(async (tx) => {
    const inserted = await tx.$executeRaw`
      INSERT INTO cw_outbox_consumer_receipts (consumer_name, event_id)
      VALUES (${input.consumerName}, ${input.eventId})
      ON CONFLICT (consumer_name, event_id) DO NOTHING
    `;
    if (Number(inserted) === 0) {
      return { processed: false, duplicateSuppressed: true };
    }
    await input.handler();
    await tx.$executeRaw`
      UPDATE cw_outbox_events
      SET status = 'DELIVERED', delivered_at = NOW(), attempts = attempts + 1
      WHERE event_id = ${input.eventId}
    `;
    return { processed: true, duplicateSuppressed: false };
  }, { client: pg });
}

/**
 * Checks whether an account has CeleWallet balances or ledger postings preventing
 * hard deletion (directing lifecycle workflows to lawful anonymization instead).
 */
export async function checkFinancialAccountDeletionEligibility(
  userId: string,
  client?: CwPgClient
): Promise<{
  eligibleForHardDelete: boolean;
  nonZeroBalanceCount: number;
  ledgerRecordCount: number;
  reason: string | null;
}> {
  const pg = client ?? getCeleWalletPgClient();
  const [accounts, txs] = await Promise.all([
    pg.$queryRaw<Array<{ balance_minor: bigint }>>`
      SELECT balance_minor FROM cw_ledger_accounts WHERE owner_user_id = ${userId}
    `,
    pg.$queryRaw<Array<{ cnt: bigint }>>`
      SELECT COUNT(*)::bigint AS cnt
      FROM cw_financial_transactions
      WHERE sender_user_id = ${userId} OR recipient_user_id = ${userId}
    `,
  ]);

  const nonZeroBalanceCount = accounts.filter((a) => toBigIntMinor(a.balance_minor) !== ZERO).length;
  const txCount = Number(toBigIntMinor(txs[0]?.cnt ?? ZERO));
  const ledgerRecordCount = accounts.length + txCount;

  if (nonZeroBalanceCount > 0 || txCount > 0) {
    return {
      eligibleForHardDelete: false,
      nonZeroBalanceCount,
      ledgerRecordCount,
      reason: `CeleWallet ledger history (${txCount} transactions, ${nonZeroBalanceCount} non-zero bucket(s)) prohibits hard deletion; use lawful anonymization instead.`,
    };
  }

  return {
    eligibleForHardDelete: true,
    nonZeroBalanceCount: 0,
    ledgerRecordCount,
    reason: null,
  };
}
