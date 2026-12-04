/**
 * CeleWallet Authoritative Double-Entry Ledger Engine (PostgreSQL 16 — Phase 10.2B).
 *
 * All authoritative financial balance changes flow strictly through this module.
 * Enforces:
 * - Sandbox vs Live isolation (LIVE fails closed unless regulatory gate is cleared)
 * - Integer minor units (BigInt only — zero JS floats)
 * - Deterministic ascending account row locking (`FOR UPDATE`) to prevent deadlocks
 * - DB-backed idempotency & canonical payload hash mismatch detection
 * - Immutable posted journals + linked single-reversal guarantee
 * - Account-specific non-negative spendable constraints & bucket transitions
 * - Atomic outbox event emission inside the same PostgreSQL transaction
 * - Maker-checker administrative adjustment separation (`maker !== checker`)
 * - Authoritative balance-to-journal reconciliation
 */

import { createHash, randomUUID } from "node:crypto";
import { Prisma } from ".prisma/celewallet-pg";
import { isEcosystemFeatureEnabled } from "@/lib/ecosystem/feature-flags";
import {
  CELEWALLET_CHART_OF_ACCOUNTS,
  computeSignedBalanceDelta,
  normalBalanceForClass,
  type CwAccountStatus,
  type CwAccountType,
  type CwBalanceBucket,
  type CwDirection,
  type CwEnvironment,
} from "@/lib/celewallet/accounting-types";
import {
  CeleWalletError,
  getCeleWalletPgClient,
  toBigIntMinor,
  withCeleWalletTx,
  type CwPgClient,
  type CwPgTx,
} from "@/lib/celewallet/pg-pool";

const ZERO = BigInt(0);

export interface LedgerAccountRecord {
  id: string;
  environment: CwEnvironment;
  ownerUserId: string | null;
  ownerOrgId: string | null;
  accountClass: string;
  normalBalance: string;
  accountType: CwAccountType;
  bucket: CwBalanceBucket;
  currency: string;
  allowNegative: boolean;
  withdrawable: boolean;
  status: CwAccountStatus;
  balanceMinor: bigint;
  version: bigint;
}

export interface PostJournalLineInput {
  accountId: string;
  direction: CwDirection;
  amountMinor: bigint;
  currency: string;
  memo?: string;
}

export interface PostJournalOutboxDraft {
  eventType: string;
  aggregateType: string;
  aggregateId: string;
  idempotencyKey: string;
  payload: Record<string, unknown>;
}

export interface PostJournalEntryInput {
  environment: CwEnvironment;
  idempotencyKey: string;
  currency: string;
  entryType: string;
  reference: string;
  correlationId: string;
  actorUserId: string;
  description: string;
  reversesEntryId?: string | null;
  settlementRef?: string | null;
  auditEvidence?: Record<string, unknown>;
  lines: readonly PostJournalLineInput[];
  outboxEvent?: PostJournalOutboxDraft;
}

export interface PostedJournalResult {
  journalEntryId: string;
  reference: string;
  idempotentReplay: boolean;
  environment: CwEnvironment;
  currency: string;
  postedAt: string;
  totalDebitsMinor: bigint;
  totalCreditsMinor: bigint;
}

export interface WalletBucketSnapshot {
  environment: CwEnvironment;
  userId: string;
  currency: string;
  availableMinor: bigint;
  pendingMinor: bigint;
  reservedMinor: bigint;
  restrictedMinor: bigint;
  totalMinor: bigint;
  accountIds: {
    available: string;
    pending: string;
    reserved: string;
    restricted: string;
  };
  statuses: {
    available: CwAccountStatus;
    pending: CwAccountStatus;
    reserved: CwAccountStatus;
    restricted: CwAccountStatus;
  };
}

export function assertEnvironmentAuthorized(environment: CwEnvironment): void {
  if (environment === "LIVE" && !isEcosystemFeatureEnabled("liveWallet")) {
    throw new CeleWalletError(
      "LIVE_FINANCIAL_DISABLED",
      "Live real-money financial operations are blocked pending Bank of Ghana / licensed PSP regulatory clearance.",
      403
    );
  }
}

export function currentFinancialPeriod(date = new Date()): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, "0");
  return `${yyyy}-${mm}`;
}

function canonicalPayloadHash(input: PostJournalEntryInput): string {
  const canonical = {
    environment: input.environment,
    currency: input.currency.trim().toUpperCase(),
    entryType: input.entryType,
    reversesEntryId: input.reversesEntryId ?? null,
    lines: input.lines.map((l) => ({
      accountId: l.accountId,
      direction: l.direction,
      amountMinor: l.amountMinor.toString(),
      currency: l.currency.trim().toUpperCase(),
    })),
  };
  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
}

function mapPgAccountRow(r: {
  id: string;
  environment: string;
  owner_user_id: string | null;
  owner_org_id: string | null;
  account_class: string;
  normal_balance: string;
  account_type: string;
  bucket: string;
  currency: string;
  allow_negative: boolean;
  withdrawable: boolean;
  status: string;
  balance_minor: bigint | number | string;
  version: bigint | number | string;
}): LedgerAccountRecord {
  return {
    id: r.id,
    environment: r.environment as CwEnvironment,
    ownerUserId: r.owner_user_id,
    ownerOrgId: r.owner_org_id,
    accountClass: r.account_class,
    normalBalance: r.normal_balance,
    accountType: r.account_type as CwAccountType,
    bucket: r.bucket as CwBalanceBucket,
    currency: r.currency,
    allowNegative: r.allow_negative,
    withdrawable: r.withdrawable,
    status: r.status as CwAccountStatus,
    balanceMinor: toBigIntMinor(r.balance_minor),
    version: toBigIntMinor(r.version),
  };
}

/**
 * Idempotently provisions a ledger account row inside the active transaction or pool.
 */
export async function ensureLedgerAccount(
  input: {
    environment: CwEnvironment;
    ownerUserId?: string | null;
    ownerOrgId?: string | null;
    accountType: CwAccountType;
    bucket: CwBalanceBucket;
    currency: string;
    allowNegative?: boolean;
  },
  db?: CwPgTx | CwPgClient
): Promise<LedgerAccountRecord> {
  assertEnvironmentAuthorized(input.environment);
  const client = db ?? getCeleWalletPgClient();
  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new CeleWalletError("VALIDATION_ERROR", `Invalid currency code: ${currency}`, 400);
  }

  const spec = CELEWALLET_CHART_OF_ACCOUNTS[input.accountType];
  const allowNegative =
    input.allowNegative !== undefined ? input.allowNegative : spec.defaultAllowNegative;
  const ownerUserId = input.ownerUserId ?? null;
  const ownerOrgId = input.ownerOrgId ?? null;

  const existing = await client.$queryRaw<
    Array<{
      id: string;
      environment: string;
      owner_user_id: string | null;
      owner_org_id: string | null;
      account_class: string;
      normal_balance: string;
      account_type: string;
      bucket: string;
      currency: string;
      allow_negative: boolean;
      withdrawable: boolean;
      status: string;
      balance_minor: bigint;
      version: bigint;
    }>
  >`
    SELECT id, environment, owner_user_id, owner_org_id, account_class, normal_balance,
           account_type, bucket, currency, allow_negative, withdrawable, status,
           balance_minor, version
    FROM cw_ledger_accounts
    WHERE environment = ${input.environment}
      AND account_type = ${input.accountType}
      AND bucket = ${input.bucket}
      AND currency = ${currency}
      AND owner_user_id IS NOT DISTINCT FROM ${ownerUserId}
      AND owner_org_id IS NOT DISTINCT FROM ${ownerOrgId}
    LIMIT 1
  `;

  if (existing.length > 0) {
    return mapPgAccountRow(existing[0]);
  }

  const id = `cwa_${randomUUID().replace(/-/g, "")}`;
  await client.$executeRaw`
    INSERT INTO cw_ledger_accounts (
      id, environment, owner_user_id, owner_org_id, account_class, normal_balance,
      account_type, bucket, currency, allow_negative, withdrawable, status, balance_minor, version
    )
    VALUES (
      ${id}, ${input.environment}, ${ownerUserId}, ${ownerOrgId},
      ${spec.accountClass}, ${normalBalanceForClass(spec.accountClass)},
      ${input.accountType}, ${input.bucket}, ${currency},
      ${allowNegative}, ${spec.withdrawable}, 'ACTIVE', 0, 0
    )
    ON CONFLICT DO NOTHING
  `;

  const resolved = await client.$queryRaw<typeof existing>`
    SELECT id, environment, owner_user_id, owner_org_id, account_class, normal_balance,
           account_type, bucket, currency, allow_negative, withdrawable, status,
           balance_minor, version
    FROM cw_ledger_accounts
    WHERE environment = ${input.environment}
      AND account_type = ${input.accountType}
      AND bucket = ${input.bucket}
      AND currency = ${currency}
      AND owner_user_id IS NOT DISTINCT FROM ${ownerUserId}
      AND owner_org_id IS NOT DISTINCT FROM ${ownerOrgId}
    LIMIT 1
  `;

  if (resolved.length === 0) {
    throw new CeleWalletError("DATABASE_UNAVAILABLE", "Failed to provision ledger account", 500);
  }
  return mapPgAccountRow(resolved[0]);
}

export async function ensureUserWalletBuckets(
  environment: CwEnvironment,
  userId: string,
  currency = "GHS",
  accountType: "PERSONAL_USER" | "VERIFIED_MERCHANT" | "ORGANIZATION" = "PERSONAL_USER",
  db?: CwPgTx | CwPgClient
): Promise<WalletBucketSnapshot> {
  assertEnvironmentAuthorized(environment);
  const runner = async (conn: CwPgTx | CwPgClient): Promise<WalletBucketSnapshot> => {
    const [avail, pend, resv, restr] = await Promise.all([
      ensureLedgerAccount({ environment, ownerUserId: userId, accountType, bucket: "AVAILABLE", currency }, conn),
      ensureLedgerAccount({ environment, ownerUserId: userId, accountType, bucket: "PENDING", currency }, conn),
      ensureLedgerAccount({ environment, ownerUserId: userId, accountType, bucket: "RESERVED", currency }, conn),
      ensureLedgerAccount({ environment, ownerUserId: userId, accountType, bucket: "RESTRICTED", currency }, conn),
    ]);

    return {
      environment,
      userId,
      currency: currency.trim().toUpperCase(),
      availableMinor: avail.balanceMinor,
      pendingMinor: pend.balanceMinor,
      reservedMinor: resv.balanceMinor,
      restrictedMinor: restr.balanceMinor,
      totalMinor:
        avail.balanceMinor + pend.balanceMinor + resv.balanceMinor + restr.balanceMinor,
      accountIds: {
        available: avail.id,
        pending: pend.id,
        reserved: resv.id,
        restricted: restr.id,
      },
      statuses: {
        available: avail.status,
        pending: pend.status,
        reserved: resv.status,
        restricted: restr.status,
      },
    };
  };

  if (db) return runner(db);
  return withCeleWalletTx((tx) => runner(tx));
}

export async function ensureSystemLedgerAccount(
  environment: CwEnvironment,
  accountType: CwAccountType,
  currency = "GHS",
  db?: CwPgTx | CwPgClient
): Promise<LedgerAccountRecord> {
  return ensureLedgerAccount(
    {
      environment,
      ownerUserId: null,
      ownerOrgId: null,
      accountType,
      bucket: "SYSTEM",
      currency,
    },
    db
  );
}

/**
 * Core atomic double-entry posting routine executed INSIDE an active PostgreSQL transaction.
 */
export async function postJournalEntryInTx(
  tx: CwPgTx,
  input: PostJournalEntryInput
): Promise<PostedJournalResult> {
  assertEnvironmentAuthorized(input.environment);

  const currency = input.currency.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(currency)) {
    throw new CeleWalletError("VALIDATION_ERROR", `Invalid currency: ${input.currency}`, 400);
  }
  if (!input.idempotencyKey?.trim()) {
    throw new CeleWalletError("VALIDATION_ERROR", "idempotencyKey is required.", 400);
  }
  if (!input.lines || input.lines.length < 2) {
    throw new CeleWalletError(
      "UNBALANCED_JOURNAL",
      "A double-entry journal requires at least 2 lines.",
      400
    );
  }

  let totalDebitsMinor = ZERO;
  let totalCreditsMinor = ZERO;
  for (const line of input.lines) {
    if (line.currency.trim().toUpperCase() !== currency) {
      throw new CeleWalletError(
        "CROSS_CURRENCY_FORBIDDEN",
        `Cross-currency posting rejected: line=${line.currency}, header=${currency}`,
        400
      );
    }
    if (line.amountMinor <= ZERO) {
      throw new CeleWalletError(
        "VALIDATION_ERROR",
        "Journal line amountMinor must be a strictly positive integer.",
        400
      );
    }
    if (line.direction === "DEBIT") totalDebitsMinor += line.amountMinor;
    else totalCreditsMinor += line.amountMinor;
  }

  if (totalDebitsMinor !== totalCreditsMinor) {
    throw new CeleWalletError(
      "UNBALANCED_JOURNAL",
      `Unbalanced journal rejected: debits=${totalDebitsMinor} !== credits=${totalCreditsMinor}`,
      400
    );
  }

  const payloadHash = canonicalPayloadHash(input);

  const existing = await tx.$queryRaw<
    Array<{
      id: string;
      reference: string;
      payload_hash: string;
      environment: string;
      currency: string;
      posted_at: Date;
    }>
  >`
    SELECT id, reference, payload_hash, environment, currency, posted_at
    FROM cw_journal_entries
    WHERE environment = ${input.environment}
      AND idempotency_key = ${input.idempotencyKey}
    LIMIT 1
  `;

  if (existing.length > 0) {
    if (existing[0].payload_hash !== payloadHash) {
      throw new CeleWalletError(
        "IDEMPOTENCY_PAYLOAD_MISMATCH",
        "Idempotency key was already used with a different transaction payload.",
        409
      );
    }
    return {
      journalEntryId: existing[0].id,
      reference: existing[0].reference,
      idempotentReplay: true,
      environment: existing[0].environment as CwEnvironment,
      currency: existing[0].currency,
      postedAt: existing[0].posted_at.toISOString(),
      totalDebitsMinor,
      totalCreditsMinor,
    };
  }

  // Lock all participating accounts deterministically in ascending ID order to eliminate deadlocks!
  const uniqueAccountIds = [...new Set(input.lines.map((l) => l.accountId))].sort();
  const lockedAccounts = await tx.$queryRaw<
    Array<{
      id: string;
      environment: string;
      account_class: string;
      account_type: string;
      bucket: string;
      currency: string;
      allow_negative: boolean;
      status: string;
      balance_minor: bigint;
    }>
  >`
    SELECT id, environment, account_class, account_type, bucket, currency,
           allow_negative, status, balance_minor
    FROM cw_ledger_accounts
    WHERE id = ANY(${uniqueAccountIds}::text[])
    ORDER BY id ASC
    FOR UPDATE
  `;

  if (lockedAccounts.length !== uniqueAccountIds.length) {
    throw new CeleWalletError("NOT_FOUND", "One or more ledger accounts do not exist.", 404);
  }

  const accountMap = new Map(lockedAccounts.map((a) => [a.id, a]));
  const runningBalances = new Map<string, bigint>();

  for (const acc of lockedAccounts) {
    if (acc.environment !== input.environment) {
      throw new CeleWalletError(
        "CROSS_ENVIRONMENT_FORBIDDEN",
        `Account ${acc.id} belongs to ${acc.environment}, not ${input.environment}.`,
        403
      );
    }
    if (acc.currency !== currency) {
      throw new CeleWalletError(
        "CROSS_CURRENCY_FORBIDDEN",
        `Account ${acc.id} currency (${acc.currency}) does not match ${currency}.`,
        400
      );
    }
    if (acc.status === "CLOSED") {
      throw new CeleWalletError(
        "ACCOUNT_RESTRICTED",
        `Closed ledger account ${acc.id} cannot accept postings.`,
        409
      );
    }
    runningBalances.set(acc.id, toBigIntMinor(acc.balance_minor));
  }

  for (const line of input.lines) {
    const acc = accountMap.get(line.accountId)!;
    const current = runningBalances.get(acc.id)!;
    const delta = computeSignedBalanceDelta(
      acc.account_class as "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE",
      line.direction,
      line.amountMinor
    );

    if (
      (acc.status === "FROZEN" || acc.status === "RESTRICTED" || acc.bucket === "RESTRICTED") &&
      delta < ZERO &&
      input.entryType !== "REVERSAL" &&
      input.entryType !== "ADMIN_ADJUSTMENT" &&
      input.entryType !== "BUCKET_RELEASE"
    ) {
      throw new CeleWalletError(
        "ACCOUNT_RESTRICTED",
        `Account ${acc.id} (${acc.bucket}) is restricted and cannot be spent.`,
        403
      );
    }

    const next = current + delta;
    if (!acc.allow_negative && next < ZERO) {
      throw new CeleWalletError(
        "INSUFFICIENT_FUNDS",
        `Insufficient funds on ${acc.account_type} (${acc.bucket}): available ${current}, requested delta ${delta}.`,
        409
      );
    }
    runningBalances.set(acc.id, next);
  }

  const journalEntryId = `cwj_${randomUUID().replace(/-/g, "")}`;
  const period = currentFinancialPeriod();

  await tx.$executeRaw`
    INSERT INTO cw_journal_entries (
      id, environment, idempotency_key, payload_hash, currency, financial_period,
      entry_type, reference, correlation_id, actor_user_id, reverses_entry_id,
      settlement_ref, description, audit_evidence_json
    )
    VALUES (
      ${journalEntryId}, ${input.environment}, ${input.idempotencyKey}, ${payloadHash},
      ${currency}, ${period}, ${input.entryType}, ${input.reference}, ${input.correlationId},
      ${input.actorUserId}, ${input.reversesEntryId ?? null}, ${input.settlementRef ?? null},
      ${input.description}, ${JSON.stringify(input.auditEvidence ?? {})}::jsonb
    )
  `;

  for (const line of input.lines) {
    const lineId = `cwl_${randomUUID().replace(/-/g, "")}`;
    await tx.$executeRaw`
      INSERT INTO cw_journal_lines (
        id, journal_entry_id, account_id, direction, amount_minor, currency, memo
      )
      VALUES (
        ${lineId}, ${journalEntryId}, ${line.accountId}, ${line.direction},
        ${line.amountMinor}, ${currency}, ${line.memo ?? null}
      )
    `;
  }

  for (const accId of uniqueAccountIds) {
    const finalBalance = runningBalances.get(accId)!;
    await tx.$executeRaw`
      UPDATE cw_ledger_accounts
      SET balance_minor = ${finalBalance},
          version = version + 1,
          updated_at = NOW()
      WHERE id = ${accId}
    `;
  }

  if (input.outboxEvent) {
    const eventId = `cwe_${randomUUID().replace(/-/g, "")}`;
    await tx.$executeRaw`
      INSERT INTO cw_outbox_events (
        event_id, environment, event_type, aggregate_type, aggregate_id,
        idempotency_key, payload_json
      )
      VALUES (
        ${eventId}, ${input.environment}, ${input.outboxEvent.eventType},
        ${input.outboxEvent.aggregateType}, ${input.outboxEvent.aggregateId},
        ${input.outboxEvent.idempotencyKey}, ${JSON.stringify(input.outboxEvent.payload)}::jsonb
      )
      ON CONFLICT (environment, idempotency_key) DO NOTHING
    `;
  }

  return {
    journalEntryId,
    reference: input.reference,
    idempotentReplay: false,
    environment: input.environment,
    currency,
    postedAt: new Date().toISOString(),
    totalDebitsMinor,
    totalCreditsMinor,
  };
}

export async function postJournalEntry(
  input: PostJournalEntryInput,
  client?: CwPgClient
): Promise<PostedJournalResult> {
  return withCeleWalletTx((tx) => postJournalEntryInTx(tx, input), {
    client,
    isolationLevel: Prisma.TransactionIsolationLevel.ReadCommitted,
  });
}

export async function reverseJournalEntry(
  input: {
    environment: CwEnvironment;
    originalJournalEntryId: string;
    idempotencyKey: string;
    actorUserId: string;
    correlationId: string;
    reason: string;
  },
  client?: CwPgClient
): Promise<PostedJournalResult> {
  assertEnvironmentAuthorized(input.environment);
  return withCeleWalletTx(async (tx) => {
    const origRows = await tx.$queryRaw<
      Array<{ id: string; environment: string; currency: string; reference: string }>
    >`
      SELECT id, environment, currency, reference
      FROM cw_journal_entries
      WHERE id = ${input.originalJournalEntryId}
      LIMIT 1
    `;
    if (origRows.length === 0) {
      throw new CeleWalletError("NOT_FOUND", "Original journal entry not found.", 404);
    }
    const orig = origRows[0];
    if (orig.environment !== input.environment) {
      throw new CeleWalletError("CROSS_ENVIRONMENT_FORBIDDEN", "Environment mismatch on reversal.", 403);
    }

    const existingRev = await tx.$queryRaw<Array<{ id: string }>>`
      SELECT id FROM cw_journal_entries WHERE reverses_entry_id = ${orig.id} LIMIT 1
    `;
    if (existingRev.length > 0) {
      throw new CeleWalletError(
        "DUPLICATE_REVERSAL",
        `Journal ${orig.id} has already been reversed (${existingRev[0].id}).`,
        409
      );
    }

    const origLines = await tx.$queryRaw<
      Array<{ account_id: string; direction: string; amount_minor: bigint; currency: string }>
    >`
      SELECT account_id, direction, amount_minor, currency
      FROM cw_journal_lines
      WHERE journal_entry_id = ${orig.id}
    `;

    const reversedLines: PostJournalLineInput[] = origLines.map((l) => ({
      accountId: l.account_id,
      direction: l.direction === "DEBIT" ? "CREDIT" : "DEBIT",
      amountMinor: toBigIntMinor(l.amount_minor),
      currency: l.currency,
      memo: `Reversal of ${orig.reference}: ${input.reason}`,
    }));

    const result = await postJournalEntryInTx(tx, {
      environment: input.environment,
      idempotencyKey: input.idempotencyKey,
      currency: orig.currency,
      entryType: "REVERSAL",
      reference: `REV-${orig.reference}-${randomUUID().slice(0, 6).toUpperCase()}`,
      correlationId: input.correlationId,
      actorUserId: input.actorUserId,
      reversesEntryId: orig.id,
      description: `Reversal of ${orig.reference}: ${input.reason}`,
      auditEvidence: { originalJournalEntryId: orig.id, reason: input.reason },
      lines: reversedLines,
      outboxEvent: {
        eventType: "CELEWALLET_JOURNAL_REVERSED",
        aggregateType: "JOURNAL_ENTRY",
        aggregateId: orig.id,
        idempotencyKey: `outbox:rev:${orig.id}`,
        payload: {
          originalJournalEntryId: orig.id,
          reason: input.reason,
          actorUserId: input.actorUserId,
        },
      },
    });

    await tx.$executeRaw`
      UPDATE cw_financial_transactions
      SET status = 'REVERSED',
          reversal_journal_id = ${result.journalEntryId},
          updated_at = NOW()
      WHERE journal_entry_id = ${orig.id}
        AND status IN ('COMPLETED', 'PENDING_SETTLEMENT', 'DISPUTED', 'UNKNOWN_OUTCOME')
    `;

    return result;
  }, { client });
}

export async function creditSandboxWallet(
  input: {
    userId: string;
    amountMinor: bigint;
    currency?: string;
    bucket?: "AVAILABLE" | "PENDING" | "RESTRICTED";
    idempotencyKey: string;
    actorUserId: string;
    correlationId: string;
    description?: string;
  },
  client?: CwPgClient
): Promise<PostedJournalResult> {
  const currency = (input.currency ?? "GHS").trim().toUpperCase();
  const bucket = input.bucket ?? "AVAILABLE";
  return withCeleWalletTx(async (tx) => {
    const clearing = await ensureSystemLedgerAccount("SANDBOX", "PROVIDER_CLEARING", currency, tx);
    const userWallet = await ensureLedgerAccount(
      {
        environment: "SANDBOX",
        ownerUserId: input.userId,
        accountType: "PERSONAL_USER",
        bucket,
        currency,
      },
      tx
    );

    return postJournalEntryInTx(tx, {
      environment: "SANDBOX",
      idempotencyKey: input.idempotencyKey,
      currency,
      entryType: "SANDBOX_CREDIT",
      reference: `SBX-CR-${randomUUID().slice(0, 10).toUpperCase()}`,
      correlationId: input.correlationId,
      actorUserId: input.actorUserId,
      description: input.description ?? `Sandbox funding (${bucket})`,
      lines: [
        {
          accountId: clearing.id,
          direction: "DEBIT",
          amountMinor: input.amountMinor,
          currency,
          memo: "Sandbox provider clearing debit",
        },
        {
          accountId: userWallet.id,
          direction: "CREDIT",
          amountMinor: input.amountMinor,
          currency,
          memo: `Sandbox user ${bucket} credit`,
        },
      ],
      outboxEvent: {
        eventType: "CELEWALLET_SANDBOX_CREDITED",
        aggregateType: "LEDGER_ACCOUNT",
        aggregateId: userWallet.id,
        idempotencyKey: `outbox:${input.idempotencyKey}`,
        payload: {
          userId: input.userId,
          bucket,
          currency,
          amountMinor: input.amountMinor.toString(),
        },
      },
    });
  }, { client });
}

export async function moveUserWalletBucket(
  input: {
    environment: CwEnvironment;
    userId: string;
    fromBucket: "AVAILABLE" | "PENDING" | "RESERVED" | "RESTRICTED";
    toBucket: "AVAILABLE" | "PENDING" | "RESERVED" | "RESTRICTED";
    amountMinor: bigint;
    currency?: string;
    idempotencyKey: string;
    actorUserId: string;
    correlationId: string;
    reason: string;
  },
  client?: CwPgClient
): Promise<PostedJournalResult> {
  assertEnvironmentAuthorized(input.environment);
  if (input.fromBucket === input.toBucket) {
    throw new CeleWalletError("VALIDATION_ERROR", "Source and target buckets must differ.", 400);
  }
  const currency = (input.currency ?? "GHS").trim().toUpperCase();

  return withCeleWalletTx(async (tx) => {
    const snap = await ensureUserWalletBuckets(input.environment, input.userId, currency, "PERSONAL_USER", tx);
    const idFor = (b: typeof input.fromBucket) =>
      b === "AVAILABLE"
        ? snap.accountIds.available
        : b === "PENDING"
          ? snap.accountIds.pending
          : b === "RESERVED"
            ? snap.accountIds.reserved
            : snap.accountIds.restricted;

    const entryType =
      input.fromBucket === "PENDING" && input.toBucket === "AVAILABLE"
        ? "PENDING_SETTLEMENT"
        : input.toBucket === "RESERVED"
          ? "BUCKET_RESERVE"
          : "BUCKET_RELEASE";

    return postJournalEntryInTx(tx, {
      environment: input.environment,
      idempotencyKey: input.idempotencyKey,
      currency,
      entryType,
      reference: `BKT-${randomUUID().slice(0, 10).toUpperCase()}`,
      correlationId: input.correlationId,
      actorUserId: input.actorUserId,
      description: `Bucket transition ${input.fromBucket} -> ${input.toBucket}: ${input.reason}`,
      lines: [
        {
          accountId: idFor(input.fromBucket),
          direction: "DEBIT",
          amountMinor: input.amountMinor,
          currency,
          memo: `Move out of ${input.fromBucket}`,
        },
        {
          accountId: idFor(input.toBucket),
          direction: "CREDIT",
          amountMinor: input.amountMinor,
          currency,
          memo: `Move into ${input.toBucket}`,
        },
      ],
    });
  }, { client });
}

export async function requestAdminLedgerAdjustment(
  input: {
    environment: CwEnvironment;
    debitAccountId: string;
    creditAccountId: string;
    currency: string;
    amountMinor: bigint;
    reason: string;
    makerUserId: string;
    correlationId: string;
  },
  client?: CwPgClient
): Promise<{ adjustmentId: string; status: "PENDING_APPROVAL" }> {
  assertEnvironmentAuthorized(input.environment);
  if (input.debitAccountId === input.creditAccountId) {
    throw new CeleWalletError("VALIDATION_ERROR", "Adjustment accounts must be distinct.", 400);
  }
  if (input.amountMinor <= ZERO) {
    throw new CeleWalletError("VALIDATION_ERROR", "Adjustment amountMinor must be positive.", 400);
  }
  const pg = client ?? getCeleWalletPgClient();
  const adjustmentId = `cwaadj_${randomUUID().replace(/-/g, "")}`;
  const currency = input.currency.trim().toUpperCase();

  await pg.$executeRaw`
    INSERT INTO cw_admin_adjustments (
      id, environment, debit_account_id, credit_account_id, currency,
      amount_minor, reason, maker_user_id, status
    )
    VALUES (
      ${adjustmentId}, ${input.environment}, ${input.debitAccountId}, ${input.creditAccountId},
      ${currency}, ${input.amountMinor}, ${input.reason}, ${input.makerUserId}, 'PENDING_APPROVAL'
    )
  `;

  await pg.$executeRaw`
    INSERT INTO cw_financial_audit_logs (id, environment, actor_user_id, action, entity_type, entity_id, correlation_id, details_json)
    VALUES (
      ${`cwfa_${randomUUID().replace(/-/g, "")}`},
      ${input.environment},
      ${input.makerUserId},
      'ADMIN_ADJUSTMENT_REQUESTED',
      'cw_admin_adjustments',
      ${adjustmentId},
      ${input.correlationId},
      ${JSON.stringify({ amountMinor: input.amountMinor.toString(), currency, reason: input.reason })}::jsonb
    )
  `;

  return { adjustmentId, status: "PENDING_APPROVAL" };
}

export async function approveAdminLedgerAdjustment(
  input: {
    environment: CwEnvironment;
    adjustmentId: string;
    checkerUserId: string;
    approve: boolean;
    correlationId: string;
  },
  client?: CwPgClient
): Promise<{ adjustmentId: string; status: "APPROVED_POSTED" | "REJECTED"; journalEntryId: string | null }> {
  assertEnvironmentAuthorized(input.environment);
  return withCeleWalletTx(async (tx) => {
    const rows = await tx.$queryRaw<
      Array<{
        id: string;
        environment: string;
        debit_account_id: string;
        credit_account_id: string;
        currency: string;
        amount_minor: bigint;
        reason: string;
        maker_user_id: string;
        status: string;
      }>
    >`
      SELECT id, environment, debit_account_id, credit_account_id, currency,
             amount_minor, reason, maker_user_id, status
      FROM cw_admin_adjustments
      WHERE id = ${input.adjustmentId}
      FOR UPDATE
    `;

    if (rows.length === 0) {
      throw new CeleWalletError("NOT_FOUND", "Admin adjustment request not found.", 404);
    }
    const adj = rows[0];
    if (adj.environment !== input.environment) {
      throw new CeleWalletError("CROSS_ENVIRONMENT_FORBIDDEN", "Environment mismatch.", 403);
    }
    if (adj.status !== "PENDING_APPROVAL") {
      throw new CeleWalletError("INVALID_STATE_TRANSITION", `Adjustment is already ${adj.status}.`, 409);
    }
    if (adj.maker_user_id === input.checkerUserId) {
      throw new CeleWalletError(
        "MAKER_CHECKER_VIOLATION",
        "Maker-checker separation requires a different authorized administrator to approve.",
        403
      );
    }

    if (!input.approve) {
      await tx.$executeRaw`
        UPDATE cw_admin_adjustments
        SET status = 'REJECTED', checker_user_id = ${input.checkerUserId}, decided_at = NOW()
        WHERE id = ${adj.id}
      `;
      return { adjustmentId: adj.id, status: "REJECTED", journalEntryId: null };
    }

    const posted = await postJournalEntryInTx(tx, {
      environment: input.environment,
      idempotencyKey: `admin-adj:${adj.id}`,
      currency: adj.currency,
      entryType: "ADMIN_ADJUSTMENT",
      reference: `ADJ-${adj.id.slice(-8).toUpperCase()}`,
      correlationId: input.correlationId,
      actorUserId: input.checkerUserId,
      description: `Maker-checker adjustment (${adj.maker_user_id} -> ${input.checkerUserId}): ${adj.reason}`,
      auditEvidence: {
        adjustmentId: adj.id,
        makerUserId: adj.maker_user_id,
        checkerUserId: input.checkerUserId,
      },
      lines: [
        {
          accountId: adj.debit_account_id,
          direction: "DEBIT",
          amountMinor: toBigIntMinor(adj.amount_minor),
          currency: adj.currency,
        },
        {
          accountId: adj.credit_account_id,
          direction: "CREDIT",
          amountMinor: toBigIntMinor(adj.amount_minor),
          currency: adj.currency,
        },
      ],
    });

    await tx.$executeRaw`
      UPDATE cw_admin_adjustments
      SET status = 'APPROVED_POSTED',
          checker_user_id = ${input.checkerUserId},
          journal_entry_id = ${posted.journalEntryId},
          decided_at = NOW()
      WHERE id = ${adj.id}
    `;

    await tx.$executeRaw`
      INSERT INTO cw_financial_audit_logs (id, environment, actor_user_id, action, entity_type, entity_id, correlation_id, details_json)
      VALUES (
        ${`cwfa_${randomUUID().replace(/-/g, "")}`},
        ${input.environment},
        ${input.checkerUserId},
        'ADMIN_ADJUSTMENT_APPROVED',
        'cw_admin_adjustments',
        ${adj.id},
        ${input.correlationId},
        ${JSON.stringify({ makerUserId: adj.maker_user_id, journalEntryId: posted.journalEntryId })}::jsonb
      )
    `;

    return {
      adjustmentId: adj.id,
      status: "APPROVED_POSTED",
      journalEntryId: posted.journalEntryId,
    };
  }, { client });
}

export interface AccountReconciliationReport {
  environment: CwEnvironment;
  accountsChecked: number;
  mismatches: Array<{
    accountId: string;
    projectedBalanceMinor: bigint;
    computedBalanceMinor: bigint;
    driftMinor: bigint;
  }>;
  unbalancedJournals: number;
  trialBalanceDebitsMinusCredits: bigint;
  reconciled: boolean;
}

export async function reconcileCeleWalletLedger(
  environment: CwEnvironment,
  client?: CwPgClient
): Promise<AccountReconciliationReport> {
  const pg = client ?? getCeleWalletPgClient();

  const rows = await pg.$queryRaw<
    Array<{
      id: string;
      account_class: string;
      balance_minor: bigint;
      debit_sum: bigint;
      credit_sum: bigint;
    }>
  >`
    SELECT
      a.id,
      a.account_class,
      a.balance_minor,
      COALESCE(SUM(CASE WHEN l.direction = 'DEBIT' THEN l.amount_minor ELSE 0 END), 0)::bigint AS debit_sum,
      COALESCE(SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount_minor ELSE 0 END), 0)::bigint AS credit_sum
    FROM cw_ledger_accounts a
    LEFT JOIN cw_journal_lines l ON l.account_id = a.id
    WHERE a.environment = ${environment}
    GROUP BY a.id, a.account_class, a.balance_minor
  `;

  const mismatches: AccountReconciliationReport["mismatches"] = [];
  let totalDebits = ZERO;
  let totalCredits = ZERO;

  for (const r of rows) {
    const projected = toBigIntMinor(r.balance_minor);
    const debits = toBigIntMinor(r.debit_sum);
    const credits = toBigIntMinor(r.credit_sum);
    totalDebits += debits;
    totalCredits += credits;

    const normal = normalBalanceForClass(
      r.account_class as "ASSET" | "LIABILITY" | "EQUITY" | "REVENUE" | "EXPENSE"
    );
    const computed = normal === "DEBIT" ? debits - credits : credits - debits;
    if (projected !== computed) {
      mismatches.push({
        accountId: r.id,
        projectedBalanceMinor: projected,
        computedBalanceMinor: computed,
        driftMinor: projected - computed,
      });
    }
  }

  const unbalanced = await pg.$queryRaw<Array<{ cnt: bigint }>>`
    SELECT COUNT(*)::bigint AS cnt
    FROM (
      SELECT j.id
      FROM cw_journal_entries j
      LEFT JOIN cw_journal_lines l ON l.journal_entry_id = j.id
      WHERE j.environment = ${environment}
      GROUP BY j.id
      HAVING COUNT(l.id) < 2
          OR COALESCE(SUM(CASE WHEN l.direction = 'DEBIT' THEN l.amount_minor ELSE 0 END), 0)
          <> COALESCE(SUM(CASE WHEN l.direction = 'CREDIT' THEN l.amount_minor ELSE 0 END), 0)
    ) sub
  `;

  const unbalancedJournals = Number(toBigIntMinor(unbalanced[0]?.cnt ?? ZERO));
  const trialDiff = totalDebits - totalCredits;

  return {
    environment,
    accountsChecked: rows.length,
    mismatches,
    unbalancedJournals,
    trialBalanceDebitsMinusCredits: trialDiff,
    reconciled: mismatches.length === 0 && unbalancedJournals === 0 && trialDiff === ZERO,
  };
}
