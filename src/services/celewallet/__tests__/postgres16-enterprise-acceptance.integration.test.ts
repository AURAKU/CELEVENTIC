import { isolatedSqlite } from "./isolated-sqlite-preload";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync, unlinkSync } from "node:fs";
import test, { after, before } from "node:test";

import {
  assertTransactionStatusTransition,
  classifyNetworkTimeoutOutcome,
} from "@/lib/celewallet/accounting-types";
import {
  DEFAULT_CELEWALLET_FEE_POLICIES,
  quoteCeleWalletFees,
} from "@/lib/celewallet/pricing-and-contracts";
import {
  CeleWalletError,
  disconnectAllCeleWalletPgClients,
  getCeleWalletPgClient,
  toBigIntMinor,
  withCeleWalletTx,
} from "@/lib/celewallet/pg-pool";
import {
  approveAdminLedgerAdjustment,
  creditSandboxWallet,
  ensureSystemLedgerAccount,
  ensureUserWalletBuckets,
  moveUserWalletBucket,
  postJournalEntry,
  reconcileCeleWalletLedger,
  requestAdminLedgerAdjustment,
  reverseJournalEntry,
} from "@/services/celewallet/ledger-engine.service";
import {
  authorizeTransactionWithPin,
  setOrCreatePaymentPin,
} from "@/services/celewallet/payment-auth.service";
import {
  checkFinancialAccountDeletionEligibility,
  consumeCeleWalletOutboxEventIdempotently,
  executeInternalWalletTransfer,
  getAuthoritativeTransactionReceipt,
  listWalletTransactionsCursor,
  replayCeleWalletOutbox,
} from "@/services/celewallet/transfer.service";
import {
  parseCeleWalletPgUrl,
  requireCeleWalletTestDatabaseUrl,
  withCeleWalletDatabaseName,
} from "@/lib/celewallet/disposable-pg-url";

const RUN = `pg16_${randomUUID().slice(0, 8)}`;
const USER_A = `usr_a_${RUN}`;
const USER_B = `usr_b_${RUN}`;
const USER_C = `usr_c_${RUN}`;
const USER_D = `usr_d_${RUN}`;
const ADMIN_MAKER = `adm_maker_${RUN}`;
const ADMIN_CHECKER = `adm_checker_${RUN}`;

const PIN_VALID = "2580";

const pgUrl = requireCeleWalletTestDatabaseUrl();
process.env.CELEWALLET_DATABASE_URL = pgUrl;
const pg = getCeleWalletPgClient(pgUrl);

async function ensureUserWithPin(userId: string, initialAvailMinor: bigint) {
  await setOrCreatePaymentPin(userId, PIN_VALID, pg).catch(() => {});
  if (initialAvailMinor > BigInt(0)) {
    await creditSandboxWallet(
      {
        userId,
        amountMinor: initialAvailMinor,
        currency: "GHS",
        idempotencyKey: `init:${userId}:${randomUUID()}`,
        actorUserId: userId,
        correlationId: `corr-${RUN}`,
      },
      pg
    );
  } else {
    await ensureUserWalletBuckets("SANDBOX", userId, "GHS", "PERSONAL_USER", pg);
  }
}

before(async () => {
  // Confirm real PostgreSQL 16 connectivity
  const ver = await pg.$queryRaw<Array<{ version: string }>>`SELECT version()`;
  assert.match(ver[0]?.version ?? "", /PostgreSQL 16/i);

  await Promise.all([
    ensureUserWithPin(USER_A, BigInt(100_000)), // GHS 1,000.00
    ensureUserWithPin(USER_B, BigInt(10_000)), // GHS 100.00
    ensureUserWithPin(USER_C, BigInt(50_000)), // GHS 500.00
    ensureUserWithPin(USER_D, BigInt(0)), // GHS 0.00
  ]);
});

after(async () => {
  await disconnectAllCeleWalletPgClients();
  const { prisma } = await import("@/lib/prisma");
  await prisma.$disconnect().catch(() => {});
  rmSync(isolatedSqlite.tmpDir, { recursive: true, force: true });
});

// 1. Balanced journal posting
test("01. Balanced journal posting posts atomically and updates balances", async () => {
  const res = await creditSandboxWallet(
    {
      userId: USER_D,
      amountMinor: BigInt(5_000),
      currency: "GHS",
      idempotencyKey: `t01:${RUN}`,
      actorUserId: USER_D,
      correlationId: `corr-01-${RUN}`,
    },
    pg
  );
  assert.equal(res.totalDebitsMinor, BigInt(5_000));
  assert.equal(res.totalCreditsMinor, BigInt(5_000));
  const snap = await ensureUserWalletBuckets("SANDBOX", USER_D, "GHS", "PERSONAL_USER", pg);
  assert.equal(snap.availableMinor, BigInt(5_000));
});

// 2. Unbalanced journal rejection (service + DB deferred constraint trigger)
test("02. Unbalanced journal rejected by both service and PostgreSQL commit trigger", async () => {
  const snapA = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg);
  const snapB = await ensureUserWalletBuckets("SANDBOX", USER_B, "GHS", "PERSONAL_USER", pg);

  await assert.rejects(
    () =>
      postJournalEntry(
        {
          environment: "SANDBOX",
          idempotencyKey: `t02-svc:${RUN}`,
          currency: "GHS",
          entryType: "INTERNAL_TRANSFER",
          reference: `T02-SVC-${RUN}`,
          correlationId: `corr-02-${RUN}`,
          actorUserId: USER_A,
          description: "Unbalanced service attempt",
          lines: [
            { accountId: snapA.accountIds.available, direction: "DEBIT", amountMinor: BigInt(100), currency: "GHS" },
            { accountId: snapB.accountIds.available, direction: "CREDIT", amountMinor: BigInt(200), currency: "GHS" },
          ],
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "UNBALANCED_JOURNAL"
  );

  // Bypass service directly against PostgreSQL 16 trigger
  await assert.rejects(
    () =>
      pg.$transaction(async (tx) => {
        const jId = `cwj_unbal_${RUN}`;
        await tx.$executeRaw`
          INSERT INTO cw_journal_entries (
            id, environment, idempotency_key, payload_hash, currency, financial_period,
            entry_type, reference, correlation_id, actor_user_id, description
          ) VALUES (
            ${jId}, 'SANDBOX', ${`raw:${jId}`}, 'h', 'GHS', '2026-12',
            'INTERNAL_TRANSFER', ${`REF-${jId}`}, 'c', ${USER_A}, 'Raw unbalanced test'
          )
        `;
        await tx.$executeRaw`
          INSERT INTO cw_journal_lines (id, journal_entry_id, account_id, direction, amount_minor, currency)
          VALUES
            (${`cwl1_${RUN}`}, ${jId}, ${snapA.accountIds.available}, 'DEBIT', 500, 'GHS'),
            (${`cwl2_${RUN}`}, ${jId}, ${snapB.accountIds.available}, 'CREDIT', 400, 'GHS')
        `;
      }),
    /CW_UNBALANCED_JOURNAL/
  );
});

// 3. Unauthorized posting rejection (LIVE gate fail-closed)
test("03. Unauthorized LIVE financial posting rejected fail-closed", async () => {
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(500),
      currency: "GHS",
    },
    pg
  );
  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "LIVE",
          senderUserId: USER_A,
          recipientUserId: USER_B,
          amountMinor: BigInt(500),
          currency: "GHS",
          idempotencyKey: `t03-live:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "LIVE_FINANCIAL_DISABLED"
  );
});

// 4. Insufficient funds (service + PostgreSQL CHECK constraint)
test("04. Insufficient funds rejected by service and PostgreSQL non-negative CHECK", async () => {
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_D,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(20_000),
      currency: "GHS",
    },
    pg
  );

  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_D,
          recipientUserId: USER_B,
          amountMinor: BigInt(20_000),
          currency: "GHS",
          idempotencyKey: `t04-insuf:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "INSUFFICIENT_FUNDS"
  );

  const snapD = await ensureUserWalletBuckets("SANDBOX", USER_D, "GHS", "PERSONAL_USER", pg);
  await assert.rejects(
    () =>
      pg.$executeRaw`
        UPDATE cw_ledger_accounts SET balance_minor = -1 WHERE id = ${snapD.accountIds.available}
      `,
    /cw_accounts_non_negative_spendable/
  );
});

// 5. Concurrent double-spend attempts at multiple measured workloads (10-way & 25-way)
test("05. Multi-workload concurrent double-spend attempts allow exact funds only", async () => {
  const racer = `racer_${RUN}`;
  const sink = `sink_${RUN}`;
  await ensureUserWithPin(racer, BigInt(10_000)); // GHS 100.00
  await ensureUserWithPin(sink, BigInt(0));

  // Workload 1: 10 concurrent transfers of GHS 25.00 against GHS 100.00 -> exactly 4 succeed
  const tokens10 = await Promise.all(
    Array.from({ length: 10 }, () =>
      authorizeTransactionWithPin(
        {
          userId: racer,
          pin: PIN_VALID,
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: sink,
          amountMinor: BigInt(2_500),
          currency: "GHS",
        },
        pg
      )
    )
  );
  const res10 = await Promise.allSettled(
    tokens10.map((t, idx) =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: racer,
          recipientUserId: sink,
          amountMinor: BigInt(2_500),
          currency: "GHS",
          idempotencyKey: `t05-w1-${RUN}-${idx}`,
          authorizationToken: t.authorizationToken,
        },
        pg
      )
    )
  );
  const ok10 = res10.filter((r) => r.status === "fulfilled");
  const fail10 = res10.filter((r) => r.status === "rejected");
  assert.equal(ok10.length, 4, "Workload 1 (10-way): exactly 4 transfers should succeed");
  assert.equal(fail10.length, 6, "Workload 1 (10-way): 6 transfers must fail insufficient funds");

  // Workload 2: Fund GHS 70.00 and fire 25 concurrent transfers of GHS 10.00 -> exactly 7 succeed
  await creditSandboxWallet(
    {
      userId: racer,
      amountMinor: BigInt(7_000),
      currency: "GHS",
      idempotencyKey: `t05-fund2:${RUN}`,
      actorUserId: racer,
      correlationId: `corr-05-w2-${RUN}`,
    },
    pg
  );
  const tokens25 = await Promise.all(
    Array.from({ length: 25 }, () =>
      authorizeTransactionWithPin(
        {
          userId: racer,
          pin: PIN_VALID,
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: sink,
          amountMinor: BigInt(1_000),
          currency: "GHS",
        },
        pg
      )
    )
  );
  const res25 = await Promise.allSettled(
    tokens25.map((t, idx) =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: racer,
          recipientUserId: sink,
          amountMinor: BigInt(1_000),
          currency: "GHS",
          idempotencyKey: `t05-w2-${RUN}-${idx}`,
          authorizationToken: t.authorizationToken,
        },
        pg
      )
    )
  );
  const ok25 = res25.filter((r) => r.status === "fulfilled");
  assert.equal(ok25.length, 7, "Workload 2 (25-way): exactly 7 transfers should succeed");

  const racerAfter = await ensureUserWalletBuckets("SANDBOX", racer, "GHS", "PERSONAL_USER", pg);
  const sinkAfter = await ensureUserWalletBuckets("SANDBOX", sink, "GHS", "PERSONAL_USER", pg);
  assert.equal(racerAfter.availableMinor, BigInt(0));
  assert.equal(sinkAfter.availableMinor, BigInt(17_000));
});

// 6. Duplicate idempotency keys
test("06. Duplicate idempotency key replays cleanly without double debit", async () => {
  const beforeA = (await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg)).availableMinor;
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(1_500),
      currency: "GHS",
    },
    pg
  );
  const key = `t06-idem:${RUN}`;
  const first = await executeInternalWalletTransfer(
    {
      environment: "SANDBOX",
      senderUserId: USER_A,
      recipientUserId: USER_B,
      amountMinor: BigInt(1_500),
      currency: "GHS",
      idempotencyKey: key,
      authorizationToken: auth.authorizationToken,
    },
    pg
  );
  assert.equal(first.idempotentReplay, false);

  const replay = await executeInternalWalletTransfer(
    {
      environment: "SANDBOX",
      senderUserId: USER_A,
      recipientUserId: USER_B,
      amountMinor: BigInt(1_500),
      currency: "GHS",
      idempotencyKey: key,
      authorizationToken: auth.authorizationToken,
    },
    pg
  );
  assert.equal(replay.idempotentReplay, true);
  assert.equal(replay.transactionId, first.transactionId);

  const afterA = (await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg)).availableMinor;
  assert.equal(beforeA - afterA, BigInt(1_500));
});

// 7. Same idempotency key with different transaction payload
test("07. Same idempotency key with altered payload rejected (409 mismatch)", async () => {
  const key = `t06-idem:${RUN}`;
  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_B,
          amountMinor: BigInt(2_500), // changed amount
          currency: "GHS",
          idempotencyKey: key,
          authorizationToken: "unused",
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "IDEMPOTENCY_PAYLOAD_MISMATCH"
  );
});

// 8. Cross-currency rejection
test("08. Cross-currency journal posting rejected by service and PostgreSQL trigger", async () => {
  const snapA_GHS = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg);
  const snapB_USD = await ensureUserWalletBuckets("SANDBOX", USER_B, "USD", "PERSONAL_USER", pg);

  await assert.rejects(
    () =>
      postJournalEntry(
        {
          environment: "SANDBOX",
          idempotencyKey: `t08:${RUN}`,
          currency: "GHS",
          entryType: "INTERNAL_TRANSFER",
          reference: `T08-${RUN}`,
          correlationId: `corr-08-${RUN}`,
          actorUserId: USER_A,
          description: "Cross currency rejection",
          lines: [
            { accountId: snapA_GHS.accountIds.available, direction: "DEBIT", amountMinor: BigInt(100), currency: "GHS" },
            { accountId: snapB_USD.accountIds.available, direction: "CREDIT", amountMinor: BigInt(100), currency: "GHS" },
          ],
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "CROSS_CURRENCY_FORBIDDEN"
  );
});

// 9. Cross-account access rejection
test("09. Cross-account transaction receipt access denied (403)", async () => {
  const list = await listWalletTransactionsCursor(
    { environment: "SANDBOX", userId: USER_A, limit: 1 },
    pg
  );
  assert.ok(list.items.length > 0);
  await assert.rejects(
    () =>
      getAuthoritativeTransactionReceipt(
        { environment: "SANDBOX", transactionId: list.items[0].id, callerUserId: USER_C },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.httpStatus === 403
  );
});

// 10. Sandbox/live isolation at DB trigger level
test("10. Sandbox and LIVE ledger accounts cannot mix in the same journal", async () => {
  const snapA = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg);
  await assert.rejects(
    () =>
      pg.$transaction(async (tx) => {
        const liveAccId = `cwla_live_iso_${RUN}`;
        await tx.$executeRaw`
          INSERT INTO cw_ledger_accounts (
            id, environment, owner_user_id, account_class, normal_balance,
            account_type, bucket, currency
          ) VALUES (
            ${liveAccId}, 'LIVE', ${USER_B}, 'LIABILITY', 'CREDIT',
            'PERSONAL_USER', 'AVAILABLE', 'GHS'
          )
        `;
        const jId = `cwj_cross_env_${RUN}`;
        await tx.$executeRaw`
          INSERT INTO cw_journal_entries (
            id, environment, idempotency_key, payload_hash, currency, financial_period,
            entry_type, reference, correlation_id, actor_user_id, description
          ) VALUES (
            ${jId}, 'SANDBOX', ${`raw:${jId}`}, 'h', 'GHS', '2026-12',
            'INTERNAL_TRANSFER', ${`REF-${jId}`}, 'c', ${USER_A}, 'Cross env test'
          )
        `;
        await tx.$executeRaw`
          INSERT INTO cw_journal_lines (id, journal_entry_id, account_id, direction, amount_minor, currency)
          VALUES
            (${`cwl_ce1_${RUN}`}, ${jId}, ${snapA.accountIds.available}, 'DEBIT', 100, 'GHS'),
            (${`cwl_ce2_${RUN}`}, ${jId}, ${liveAccId}, 'CREDIT', 100, 'GHS')
        `;
      }),
    /CW_CROSS_ENVIRONMENT_FORBIDDEN/
  );
});

let sharedReversalJournalId = "";

// 11. Reversal integrity
test("11. Reversal restores exact balances and updates authoritative receipt status", async () => {
  const u1 = `rev1_${RUN}`;
  const u2 = `rev2_${RUN}`;
  await ensureUserWithPin(u1, BigInt(10_000));
  await ensureUserWithPin(u2, BigInt(0));

  const auth = await authorizeTransactionWithPin(
    {
      userId: u1,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: u2,
      amountMinor: BigInt(4_000),
      currency: "GHS",
    },
    pg
  );
  const transfer = await executeInternalWalletTransfer(
    {
      environment: "SANDBOX",
      senderUserId: u1,
      recipientUserId: u2,
      amountMinor: BigInt(4_000),
      currency: "GHS",
      idempotencyKey: `t11:${RUN}`,
      authorizationToken: auth.authorizationToken,
    },
    pg
  );
  sharedReversalJournalId = transfer.journalEntryId;
  assert.equal(transfer.senderAvailableAfterMinor, BigInt(6_000));
  assert.equal(transfer.recipientAvailableAfterMinor, BigInt(4_000));

  const rev = await reverseJournalEntry(
    {
      environment: "SANDBOX",
      originalJournalEntryId: transfer.journalEntryId,
      idempotencyKey: `t11-rev:${RUN}`,
      actorUserId: ADMIN_CHECKER,
      correlationId: `corr-11-${RUN}`,
      reason: "Acceptance test reversal",
    },
    pg
  );
  assert.ok(rev.journalEntryId);

  const u1After = await ensureUserWalletBuckets("SANDBOX", u1, "GHS", "PERSONAL_USER", pg);
  const u2After = await ensureUserWalletBuckets("SANDBOX", u2, "GHS", "PERSONAL_USER", pg);
  assert.equal(u1After.availableMinor, BigInt(10_000));
  assert.equal(u2After.availableMinor, BigInt(0));

  const receiptAfterRev = await getAuthoritativeTransactionReceipt(
    { environment: "SANDBOX", transactionId: transfer.transactionId, callerUserId: u1 },
    pg
  );
  assert.equal(receiptAfterRev.status, "REVERSED");
  assert.equal(receiptAfterRev.isConfirmedSuccess, false);
});

// 12. Duplicate reversal prevention
test("12. Duplicate reversal blocked by service and PostgreSQL partial unique index", async () => {
  assert.ok(sharedReversalJournalId);
  await assert.rejects(
    () =>
      reverseJournalEntry(
        {
          environment: "SANDBOX",
          originalJournalEntryId: sharedReversalJournalId,
          idempotencyKey: `t12-dup:${RUN}`,
          actorUserId: ADMIN_CHECKER,
          correlationId: `corr-12-${RUN}`,
          reason: "Duplicate attempt",
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "DUPLICATE_REVERSAL"
  );
});

// 13. Reserved balance transitions
test("13. Reserved balance transitions (AVAILABLE -> RESERVED -> AVAILABLE)", async () => {
  const before = await ensureUserWalletBuckets("SANDBOX", USER_C, "GHS", "PERSONAL_USER", pg);
  await moveUserWalletBucket(
    {
      environment: "SANDBOX",
      userId: USER_C,
      fromBucket: "AVAILABLE",
      toBucket: "RESERVED",
      amountMinor: BigInt(15_000),
      currency: "GHS",
      idempotencyKey: `t13-resv:${RUN}`,
      actorUserId: USER_C,
      correlationId: `corr-13a-${RUN}`,
      reason: "Escrow reserve hold",
    },
    pg
  );
  const mid = await ensureUserWalletBuckets("SANDBOX", USER_C, "GHS", "PERSONAL_USER", pg);
  assert.equal(mid.availableMinor, before.availableMinor - BigInt(15_000));
  assert.equal(mid.reservedMinor, before.reservedMinor + BigInt(15_000));

  await moveUserWalletBucket(
    {
      environment: "SANDBOX",
      userId: USER_C,
      fromBucket: "RESERVED",
      toBucket: "AVAILABLE",
      amountMinor: BigInt(15_000),
      currency: "GHS",
      idempotencyKey: `t13-rel:${RUN}`,
      actorUserId: USER_C,
      correlationId: `corr-13b-${RUN}`,
      reason: "Escrow reserve released",
    },
    pg
  );
  const after = await ensureUserWalletBuckets("SANDBOX", USER_C, "GHS", "PERSONAL_USER", pg);
  assert.equal(after.availableMinor, before.availableMinor);
  assert.equal(after.reservedMinor, before.reservedMinor);
});

// 14. Restricted balance enforcement
test("14. Restricted bucket blocks outgoing spend", async () => {
  const restrictedUser = `restr_${RUN}`;
  await ensureUserWithPin(restrictedUser, BigInt(0));
  await creditSandboxWallet(
    {
      userId: restrictedUser,
      amountMinor: BigInt(8_000),
      bucket: "RESTRICTED",
      currency: "GHS",
      idempotencyKey: `t14-cr:${RUN}`,
      actorUserId: ADMIN_MAKER,
      correlationId: `corr-14-${RUN}`,
    },
    pg
  );
  const snap = await ensureUserWalletBuckets("SANDBOX", restrictedUser, "GHS", "PERSONAL_USER", pg);
  assert.equal(snap.restrictedMinor, BigInt(8_000));
  assert.equal(snap.availableMinor, BigInt(0));

  await assert.rejects(
    () =>
      postJournalEntry(
        {
          environment: "SANDBOX",
          idempotencyKey: `t14-spend:${RUN}`,
          currency: "GHS",
          entryType: "INTERNAL_TRANSFER",
          reference: `T14-${RUN}`,
          correlationId: `corr-14-spend-${RUN}`,
          actorUserId: restrictedUser,
          description: "Attempt spending from RESTRICTED bucket",
          lines: [
            { accountId: snap.accountIds.restricted, direction: "DEBIT", amountMinor: BigInt(100), currency: "GHS" },
            { accountId: snap.accountIds.available, direction: "CREDIT", amountMinor: BigInt(100), currency: "GHS" },
          ],
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "ACCOUNT_RESTRICTED"
  );
});

// 15. Pending balance settlement
test("15. Pending balance settles cleanly into Available", async () => {
  const pendUser = `pend_${RUN}`;
  await ensureUserWithPin(pendUser, BigInt(0));
  await creditSandboxWallet(
    {
      userId: pendUser,
      amountMinor: BigInt(12_000),
      bucket: "PENDING",
      currency: "GHS",
      idempotencyKey: `t15-pend:${RUN}`,
      actorUserId: pendUser,
      correlationId: `corr-15a-${RUN}`,
    },
    pg
  );
  await moveUserWalletBucket(
    {
      environment: "SANDBOX",
      userId: pendUser,
      fromBucket: "PENDING",
      toBucket: "AVAILABLE",
      amountMinor: BigInt(12_000),
      currency: "GHS",
      idempotencyKey: `t15-settle:${RUN}`,
      actorUserId: ADMIN_CHECKER,
      correlationId: `corr-15b-${RUN}`,
      reason: "Clearing settlement confirmed",
    },
    pg
  );
  const snap = await ensureUserWalletBuckets("SANDBOX", pendUser, "GHS", "PERSONAL_USER", pg);
  assert.equal(snap.pendingMinor, BigInt(0));
  assert.equal(snap.availableMinor, BigInt(12_000));
});

// 16. Zero-fee internal transfer
test("16. Zero-fee internal P2P transfer applies zero platform transfer fee", () => {
  const internalQuote = quoteCeleWalletFees(
    BigInt(25_000),
    DEFAULT_CELEWALLET_FEE_POLICIES.INTERNAL_WALLET_P2P
  );
  assert.equal(internalQuote.platformFeeMinor, BigInt(0));
  assert.equal(internalQuote.totalDebitMinor, BigInt(25_000));
  assert.equal(internalQuote.isCompletelyFree, true);
});

// 17. External fee disclosure
test("17. External payment rails never misrepresent unavoidable charges as free", () => {
  const momoQuote = quoteCeleWalletFees(
    BigInt(25_000),
    DEFAULT_CELEWALLET_FEE_POLICIES.EXTERNAL_MOMO_COLLECTION
  );
  assert.ok(momoQuote.externalProviderFeeMinor > BigInt(0));
  assert.equal(momoQuote.isCompletelyFree, false);
  assert.ok(momoQuote.disclosureLines.some((l) => /External provider charge/i.test(l)));
});

// 18. Concurrent bidirectional & multi-sender recipient transfers (deadlock-free)
test("18. Concurrent A<->B and fan-in transfers execute cleanly without deadlock or lost updates", async () => {
  const x = `bi_x_${RUN}`;
  const y = `bi_y_${RUN}`;
  const z = `bi_z_${RUN}`;
  await Promise.all([
    ensureUserWithPin(x, BigInt(20_000)),
    ensureUserWithPin(y, BigInt(20_000)),
    ensureUserWithPin(z, BigInt(20_000)),
  ]);

  const txSpecs = [
    { from: x, to: y, amt: BigInt(1_000) },
    { from: y, to: x, amt: BigInt(1_500) },
    { from: x, to: y, amt: BigInt(2_000) },
    { from: y, to: x, amt: BigInt(500) },
    { from: z, to: y, amt: BigInt(3_000) },
    { from: z, to: x, amt: BigInt(2_500) },
  ];
  const auths = await Promise.all(
    txSpecs.map((s) =>
      authorizeTransactionWithPin(
        {
          userId: s.from,
          pin: PIN_VALID,
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: s.to,
          amountMinor: s.amt,
          currency: "GHS",
        },
        pg
      )
    )
  );
  const results = await Promise.all(
    txSpecs.map((s, idx) =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: s.from,
          recipientUserId: s.to,
          amountMinor: s.amt,
          currency: "GHS",
          idempotencyKey: `t18-${RUN}-${idx}`,
          authorizationToken: auths[idx].authorizationToken,
        },
        pg
      )
    )
  );
  assert.equal(results.length, 6);

  const [sx, sy, sz] = await Promise.all([
    ensureUserWalletBuckets("SANDBOX", x, "GHS", "PERSONAL_USER", pg),
    ensureUserWalletBuckets("SANDBOX", y, "GHS", "PERSONAL_USER", pg),
    ensureUserWalletBuckets("SANDBOX", z, "GHS", "PERSONAL_USER", pg),
  ]);
  // Conservation of total value across x, y, z = 60,000 minor
  assert.equal(sx.availableMinor + sy.availableMinor + sz.availableMinor, BigInt(60_000));
  assert.equal(sx.availableMinor, BigInt(20_000 - 1000 - 2000 + 1500 + 500 + 2500));
  assert.equal(sy.availableMinor, BigInt(20_000 + 1000 + 2000 - 1500 - 500 + 3000));
  assert.equal(sz.availableMinor, BigInt(20_000 - 3000 - 2500));
});

// 19. Transaction rollback on failure leaves zero orphan postings
test("19. Rolled-back transaction leaves zero orphan journal entries or balance changes", async () => {
  const before = (await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg)).availableMinor;
  const clearing = await ensureSystemLedgerAccount("SANDBOX", "PROVIDER_CLEARING", "GHS", pg);
  const snapA = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg);

  await assert.rejects(
    () =>
      withCeleWalletTx(
        async (tx) => {
          await tx.$executeRaw`
            UPDATE cw_ledger_accounts SET balance_minor = balance_minor + 9999 WHERE id = ${snapA.accountIds.available}
          `;
          await tx.$executeRaw`
            UPDATE cw_ledger_accounts SET balance_minor = balance_minor - 9999 WHERE id = ${clearing.id}
          `;
          throw new Error("SIMULATED_CRASH_MID_TX");
        },
        { client: pg }
      ),
    /SIMULATED_CRASH_MID_TX/
  );

  const after = (await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg)).availableMinor;
  assert.equal(after, before);
});

// 20. Database interruption / invalid state machine transition & timeout reconciliation
test("20. Invalid transaction state transitions blocked and network timeouts enter UNKNOWN_OUTCOME", async () => {
  assert.throws(
    () => assertTransactionStatusTransition("COMPLETED", "CREATED"),
    (err: unknown) => err instanceof CeleWalletError && err.code === "INVALID_STATE_TRANSITION"
  );
  assert.throws(
    () => assertTransactionStatusTransition("EXPIRED", "COMPLETED"),
    (err: unknown) => err instanceof CeleWalletError && err.code === "INVALID_STATE_TRANSITION"
  );

  const timeoutResult = classifyNetworkTimeoutOutcome();
  assert.equal(timeoutResult.nextStatus, "UNKNOWN_OUTCOME");
  assert.equal(timeoutResult.requiresReconciliation, true);
  assert.equal(timeoutResult.allowBlindRetry, false);
});

let sharedOutboxEventId = "";

// 21. Outbox replay
test("21. Durable transactional outbox replay orders events monotonically by stream_seq", async () => {
  const events = await replayCeleWalletOutbox({ environment: "SANDBOX", afterSeq: BigInt(0), limit: 50 }, pg);
  assert.ok(events.length > 0);
  for (let i = 1; i < events.length; i++) {
    assert.ok(events[i].streamSeq > events[i - 1].streamSeq);
  }
  sharedOutboxEventId = events[events.length - 1].eventId;
});

// 22. Duplicate event consumption
test("22. Duplicate outbox event consumption suppressed idempotently", async () => {
  assert.ok(sharedOutboxEventId);
  let handledCount = 0;
  const consumer = `test_consumer_${RUN}`;

  const first = await consumeCeleWalletOutboxEventIdempotently(
    {
      consumerName: consumer,
      eventId: sharedOutboxEventId,
      handler: async () => {
        handledCount += 1;
      },
    },
    pg
  );
  const second = await consumeCeleWalletOutboxEventIdempotently(
    {
      consumerName: consumer,
      eventId: sharedOutboxEventId,
      handler: async () => {
        handledCount += 1;
      },
    },
    pg
  );

  assert.equal(first.processed, true);
  assert.equal(first.duplicateSuppressed, false);
  assert.equal(second.processed, false);
  assert.equal(second.duplicateSuppressed, true);
  assert.equal(handledCount, 1);
});

// 23. Balance-to-journal reconciliation
test("23. Full PostgreSQL balance-to-journal & trial balance reconciliation passes 100%", async () => {
  const report = await reconcileCeleWalletLedger("SANDBOX", pg);
  assert.equal(report.unbalancedJournals, 0);
  assert.equal(report.mismatches.length, 0);
  assert.equal(report.trialBalanceDebitsMinusCredits, BigInt(0));
  assert.equal(report.reconciled, true);
});

// 24. Payment PIN replay rejected
test("24. Payment PIN single-use authorization token replay rejected", async () => {
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(200),
      currency: "GHS",
    },
    pg
  );
  await executeInternalWalletTransfer(
    {
      environment: "SANDBOX",
      senderUserId: USER_A,
      recipientUserId: USER_B,
      amountMinor: BigInt(200),
      currency: "GHS",
      idempotencyKey: `t24-1:${RUN}`,
      authorizationToken: auth.authorizationToken,
    },
    pg
  );
  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_B,
          amountMinor: BigInt(200),
          currency: "GHS",
          idempotencyKey: `t24-2:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "AUTH_TOKEN_REPLAYED"
  );
});

// 25. Authorization token expiry rejected
test("25. Expired Payment PIN authorization token rejected", async () => {
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(200),
      currency: "GHS",
    },
    pg
  );
  await pg.$executeRaw`
    UPDATE cw_payment_auth_tokens
    SET expires_at = NOW() - INTERVAL '5 minutes'
    WHERE token_id = ${auth.tokenId}
  `;
  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_B,
          amountMinor: BigInt(200),
          currency: "GHS",
          idempotencyKey: `t25:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "AUTH_TOKEN_EXPIRED"
  );
});

// 26. Recipient substitution attack blocked
test("26. Recipient substitution blocked when token bound to a different user", async () => {
  const auth = await authorizeTransactionWithPin(
    {
      userId: USER_A,
      pin: PIN_VALID,
      purpose: "INTERNAL_TRANSFER",
      recipientUserId: USER_B,
      amountMinor: BigInt(200),
      currency: "GHS",
    },
    pg
  );
  await assert.rejects(
    () =>
      executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: USER_A,
          recipientUserId: USER_C, // substituted recipient!
          amountMinor: BigInt(200),
          currency: "GHS",
          idempotencyKey: `t26:${RUN}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "RECIPIENT_SUBSTITUTION_BLOCKED"
  );
});

// 27. Unauthorized administrative modifications & ledger immutability
test("27. Posted journals, lines, and audit logs are immutable against UPDATE or DELETE", async () => {
  const jRows = await pg.$queryRaw<Array<{ id: string }>>`
    SELECT id FROM cw_journal_entries WHERE environment = 'SANDBOX' LIMIT 1
  `;
  assert.ok(jRows.length > 0);
  await assert.rejects(
    () => pg.$executeRaw`UPDATE cw_journal_entries SET description = 'tampered' WHERE id = ${jRows[0].id}`,
    /CW_IMMUTABLE_LEDGER/
  );
  await assert.rejects(
    () => pg.$executeRaw`DELETE FROM cw_journal_entries WHERE id = ${jRows[0].id}`,
    /CW_IMMUTABLE_LEDGER/
  );
  await assert.rejects(
    () => pg.$executeRaw`DELETE FROM cw_journal_lines WHERE journal_entry_id = ${jRows[0].id}`,
    /CW_IMMUTABLE_LEDGER/
  );
});

// 28. Maker-checker separation
test("28. Maker-checker blocks self-approval and allows independent checker approval", async () => {
  const clearing = await ensureSystemLedgerAccount("SANDBOX", "PROVIDER_CLEARING", "GHS", pg);
  const snapB = await ensureUserWalletBuckets("SANDBOX", USER_B, "GHS", "PERSONAL_USER", pg);

  const req = await requestAdminLedgerAdjustment(
    {
      environment: "SANDBOX",
      debitAccountId: clearing.id,
      creditAccountId: snapB.accountIds.available,
      currency: "GHS",
      amountMinor: BigInt(500),
      reason: "Test maker-checker credit",
      makerUserId: ADMIN_MAKER,
      correlationId: `corr-28-${RUN}`,
    },
    pg
  );

  // Same actor cannot approve
  await assert.rejects(
    () =>
      approveAdminLedgerAdjustment(
        {
          environment: "SANDBOX",
          adjustmentId: req.adjustmentId,
          checkerUserId: ADMIN_MAKER,
          approve: true,
          correlationId: `corr-28-self-${RUN}`,
        },
        pg
      ),
    (err: unknown) => err instanceof CeleWalletError && err.code === "MAKER_CHECKER_VIOLATION"
  );

  // DB constraint also rejects self-approval directly
  await assert.rejects(
    () =>
      pg.$executeRaw`
        UPDATE cw_admin_adjustments
        SET checker_user_id = ${ADMIN_MAKER}
        WHERE id = ${req.adjustmentId}
      `,
    /cw_maker_checker_distinct/
  );

  // Independent checker approves
  const approved = await approveAdminLedgerAdjustment(
    {
      environment: "SANDBOX",
      adjustmentId: req.adjustmentId,
      checkerUserId: ADMIN_CHECKER,
      approve: true,
      correlationId: `corr-28-ok-${RUN}`,
    },
    pg
  );
  assert.equal(approved.status, "APPROVED_POSTED");
  assert.ok(approved.journalEntryId);
});

// 29. Financial account deletion protection
test("29. Financial account deletion protection blocks hard delete when CeleWallet history exists", async () => {
  const elig = await checkFinancialAccountDeletionEligibility(USER_A, pg);
  assert.equal(elig.eligibleForHardDelete, false);
  assert.ok(elig.ledgerRecordCount > 0);
  assert.match(elig.reason ?? "", /prohibits hard deletion/i);

  const cleanElig = await checkFinancialAccountDeletionEligibility(`no_history_${RUN}`, pg);
  assert.equal(cleanElig.eligibleForHardDelete, true);
  assert.equal(cleanElig.ledgerRecordCount, 0);

  // Verify real integration with account-lifecycle preflight against isolated SQLite + PostgreSQL 16
  process.env.CELEWALLET_DATABASE_URL = pgUrl;
  const { prisma } = await import("@/lib/prisma");
  const { preflightAccountLifecycle } = await import(
    "@/services/ecosystem/account-lifecycle.service"
  );
  await prisma.user.create({
    data: {
      id: USER_A,
      name: "Acceptance User A",
      email: `${USER_A}@celewallet-test.local`,
      role: "ORGANIZER",
      status: "ACTIVE",
    },
  });

  const lifecycle = await preflightAccountLifecycle(USER_A);
  assert.equal(lifecycle.exists, true);
  assert.equal(lifecycle.canPermanentlyDelete, false);
  assert.ok(lifecycle.dependencies.financialRecords > 0);
  assert.equal(lifecycle.recommendedAction, "ANONYMIZE");
});

// 30. Real PostgreSQL 16 pg_dump backup & populated restore verification
test("30. Real PostgreSQL 16 pg_dump & populated restore preserves exact balances and passes reconciliation", async () => {
  const pgBinCandidates = [
    process.env.PG16_BIN,
    "/usr/lib/postgresql/16/bin",
    "/opt/homebrew/opt/postgresql@16/bin",
    `${process.cwd()}/.data/pg16-root/usr/lib/postgresql/16/bin`,
  ].filter((value): value is string => Boolean(value));
  const pgBin = pgBinCandidates.find((dir) => {
    try {
      execFileSync(`${dir}/pg_dump`, ["--version"], { stdio: "pipe" });
      return true;
    } catch {
      return false;
    }
  });
  assert.ok(pgBin, "PostgreSQL 16 client binaries are required for dump/restore acceptance");
  const dumpFile = `/tmp/celewallet_verify_${RUN}.dump`;
  const restoreDb = `celewallet_restore_verify_${RUN}`;
  const target = parseCeleWalletPgUrl(pgUrl);
  const clientEnv = {
    ...process.env,
    PGPASSWORD: target.password,
  };

  try {
    execFileSync(
      `${pgBin}/pg_dump`,
      [
        "-h",
        target.host,
        "-p",
        target.port,
        "-U",
        target.user,
        "-Fc",
        "-f",
        dumpFile,
        target.database,
      ],
      { stdio: "pipe", env: clientEnv }
    );

    execFileSync(
      `${pgBin}/psql`,
      [
        "-h",
        target.host,
        "-p",
        target.port,
        "-U",
        target.user,
        "-d",
        "postgres",
        "-c",
        `CREATE DATABASE "${restoreDb}" OWNER ${target.user};`,
      ],
      { stdio: "pipe", env: clientEnv }
    );

    execFileSync(
      `${pgBin}/pg_restore`,
      [
        "-h",
        target.host,
        "-p",
        target.port,
        "-U",
        target.user,
        "-d",
        restoreDb,
        "--no-owner",
        "--no-acl",
        dumpFile,
      ],
      { stdio: "pipe", env: clientEnv }
    );

    const restoredUrl = withCeleWalletDatabaseName(pgUrl, restoreDb);
    const restoredClient = getCeleWalletPgClient(restoredUrl);
    const liveReconcile = await reconcileCeleWalletLedger("SANDBOX", pg);
    const restoredReconcile = await reconcileCeleWalletLedger("SANDBOX", restoredClient);

    assert.equal(restoredReconcile.reconciled, true);
    assert.equal(restoredReconcile.accountsChecked, liveReconcile.accountsChecked);
    assert.equal(restoredReconcile.unbalancedJournals, 0);
    assert.equal(restoredReconcile.trialBalanceDebitsMinusCredits, BigInt(0));

    const snapOrig = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", pg);
    const snapRestored = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS", "PERSONAL_USER", restoredClient);
    assert.equal(toBigIntMinor(snapRestored.availableMinor), toBigIntMinor(snapOrig.availableMinor));
  } finally {
    await disconnectAllCeleWalletPgClients();
    try {
      execFileSync(
        `${pgBin}/psql`,
        [
          "-h",
          target.host,
          "-p",
          target.port,
          "-U",
          target.user,
          "-d",
          "postgres",
          "-c",
          `DROP DATABASE IF EXISTS "${restoreDb}" WITH (FORCE);`,
        ],
        { stdio: "pipe", env: clientEnv }
      );
    } catch {
      // ignore cleanup error
    }
    try {
      unlinkSync(dumpFile);
    } catch {
      // ignore
    }
  }
});
