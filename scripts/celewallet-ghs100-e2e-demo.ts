/**
 * Phase 10.2 required E2E sandbox demonstration:
 * User A → verify User B → GHS 100.00 → GHS 0.00 fee → PIN auth →
 * atomic post → A −100 / B +100 → replay no duplicate → reconcile.
 *
 * Isolated sandbox identities + PostgreSQL 16 only. No real money.
 */
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import path from "node:path";

import { toBigIntMinor, disconnectAllCeleWalletPgClients } from "@/lib/celewallet/pg-pool";
import {
  creditSandboxWallet,
  ensureUserWalletBuckets,
  reconcileCeleWalletLedger,
} from "@/services/celewallet/ledger-engine.service";
import {
  authorizeTransactionWithPin,
  setOrCreatePaymentPin,
} from "@/services/celewallet/payment-auth.service";
import { resolveWalletRecipient } from "@/services/celewallet/recipient-resolver.service";
import {
  executeInternalWalletTransfer,
  getAuthoritativeTransactionReceipt,
} from "@/services/celewallet/transfer.service";

const OUT = path.resolve("docs/acceptance-evidence/phase10_2/ghs100-e2e-demo.json");
const PIN = "2580";
const AMOUNT = toBigIntMinor(10000); // GHS 100.00
const USER_A = `usr_demo_a_${randomUUID().slice(0, 8)}`;
const USER_B = `usr_demo_b_${randomUUID().slice(0, 8)}`;
const USERNAME_B = `kwame${randomUUID().slice(0, 6)}`;

async function seedAppUsers() {
  const { prisma } = await import("@/lib/prisma");
  await prisma.user.upsert({
    where: { id: USER_A },
    update: { status: "ACTIVE", username: `ama${USER_A.slice(-6)}`, name: "Demo User A" },
    create: {
      id: USER_A,
      name: "Demo User A",
      email: `${USER_A}@celeventic.local`,
      username: `ama${USER_A.slice(-6)}`,
      role: "ORGANIZER",
      status: "ACTIVE",
      accountType: "EVENT_OWNER",
      onboardingCompletedAt: new Date(),
    },
  });
  await prisma.user.upsert({
    where: { id: USER_B },
    update: { status: "ACTIVE", username: USERNAME_B, name: "Demo User B" },
    create: {
      id: USER_B,
      name: "Demo User B",
      email: `${USER_B}@celeventic.local`,
      username: USERNAME_B,
      role: "ORGANIZER",
      status: "ACTIVE",
      accountType: "EVENT_OWNER",
      onboardingCompletedAt: new Date(),
    },
  });
  await prisma.$disconnect();
}

async function main() {
  mkdirSync(path.dirname(OUT), { recursive: true });
  await seedAppUsers();

  await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS");
  await ensureUserWalletBuckets("SANDBOX", USER_B, "GHS");
  await creditSandboxWallet({
    userId: USER_A,
    amountMinor: toBigIntMinor(25000),
    currency: "GHS",
    idempotencyKey: `demo-fund-a:${USER_A}`,
    actorUserId: USER_A,
    correlationId: randomUUID(),
    description: "Sandbox demo funding (not real money)",
  });

  const beforeA = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS");
  const beforeB = await ensureUserWalletBuckets("SANDBOX", USER_B, "GHS");

  const resolved = await resolveWalletRecipient({
    callerUserId: USER_A,
    identifier: `@${USERNAME_B}`,
  });
  assert.equal(resolved.immutableUserId, USER_B);

  try {
    await setOrCreatePaymentPin(USER_A, PIN);
  } catch {
    // PIN may already exist for reused ids (should not for fresh UUID ids)
  }

  const auth = await authorizeTransactionWithPin({
    userId: USER_A,
    pin: PIN,
    purpose: "INTERNAL_TRANSFER",
    recipientUserId: USER_B,
    amountMinor: AMOUNT,
    currency: "GHS",
    sessionId: `demo-session-${USER_A}`,
  });

  const idem = `demo-ghs100:${USER_A}:${USER_B}:${randomUUID()}`;
  const first = await executeInternalWalletTransfer({
    environment: "SANDBOX",
    senderUserId: USER_A,
    recipientUserId: USER_B,
    recipientDisplayName: resolved.displayName,
    amountMinor: AMOUNT,
    currency: "GHS",
    idempotencyKey: idem,
    correlationId: randomUUID(),
    authorizationToken: auth.authorizationToken,
    note: "Phase 10.2 required GHS 100.00 sandbox demo",
  });

  const auth2 = await authorizeTransactionWithPin({
    userId: USER_A,
    pin: PIN,
    purpose: "INTERNAL_TRANSFER",
    recipientUserId: USER_B,
    amountMinor: AMOUNT,
    currency: "GHS",
    sessionId: `demo-session-replay-${USER_A}`,
  });
  const replay = await executeInternalWalletTransfer({
    environment: "SANDBOX",
    senderUserId: USER_A,
    recipientUserId: USER_B,
    recipientDisplayName: resolved.displayName,
    amountMinor: AMOUNT,
    currency: "GHS",
    idempotencyKey: idem,
    correlationId: randomUUID(),
    authorizationToken: auth2.authorizationToken,
    note: "Phase 10.2 required GHS 100.00 sandbox demo",
  });

  const afterA = await ensureUserWalletBuckets("SANDBOX", USER_A, "GHS");
  const afterB = await ensureUserWalletBuckets("SANDBOX", USER_B, "GHS");
  const receiptA = await getAuthoritativeTransactionReceipt({
    environment: "SANDBOX",
    transactionId: first.transactionId,
    callerUserId: USER_A,
  });
  const receiptB = await getAuthoritativeTransactionReceipt({
    environment: "SANDBOX",
    transactionId: first.transactionId,
    callerUserId: USER_B,
  });
  const reconciliation = await reconcileCeleWalletLedger("SANDBOX");

  assert.equal(first.transactionId, replay.transactionId, "replay must return same transaction");
  assert.equal(first.journalEntryId, replay.journalEntryId);
  assert.equal(replay.idempotentReplay, true);
  assert.equal(first.platformFeeMinor, 0n);
  assert.equal(afterA.availableMinor, beforeA.availableMinor - AMOUNT);
  assert.equal(afterB.availableMinor, beforeB.availableMinor + AMOUNT);
  assert.equal(receiptA.platformFeeMinor, "0");
  assert.equal(receiptA.status, "COMPLETED");
  assert.equal(receiptB.status, "COMPLETED");
  assert.equal(reconciliation.reconciled, true);
  assert.equal(reconciliation.unbalancedJournals, 0);
  assert.equal(reconciliation.trialBalanceDebitsMinusCredits, 0n);

  const evidence = {
    demo: "PASS",
    environment: "SANDBOX",
    realMoney: false,
    branchHint: "feature/celeventic-unified-ecosystem",
    steps: {
      "1_userA": USER_A,
      "2_userB": USER_B,
      "3_recipientLookup": {
        input: `@${USERNAME_B}`,
        resolvedUserId: resolved.immutableUserId,
        displayName: resolved.displayName,
        method: resolved.lookupMethod,
      },
      "4_amountMinor": AMOUNT.toString(),
      "5_amountDisplay": "GHS 100.00",
      "6_platformFeeMinor": first.platformFeeMinor.toString(),
      "7_platformFeeDisplay": "GHS 0.00",
      "8_pinAuthorized": true,
      "9_transactionId": first.transactionId,
      "9_journalEntryId": first.journalEntryId,
      "9_reference": first.reference,
      "10_balanceA_before": beforeA.availableMinor.toString(),
      "10_balanceA_after": afterA.availableMinor.toString(),
      "10_deltaA": (afterA.availableMinor - beforeA.availableMinor).toString(),
      "11_balanceB_before": beforeB.availableMinor.toString(),
      "11_balanceB_after": afterB.availableMinor.toString(),
      "11_deltaB": (afterB.availableMinor - beforeB.availableMinor).toString(),
      "12_receiptA_status": receiptA.status,
      "12_receiptB_status": receiptB.status,
      "13_replaySameTransactionId": first.transactionId === replay.transactionId,
      "13_idempotentReplayFlag": replay.idempotentReplay,
      "14_reconciled": reconciliation.reconciled,
      "14_unbalancedJournals": reconciliation.unbalancedJournals,
      "14_trialBalanceDiffMinor": reconciliation.trialBalanceDebitsMinusCredits.toString(),
      "14_accountsChecked": reconciliation.accountsChecked,
    },
  };

  writeFileSync(OUT, JSON.stringify(evidence, null, 2));
  console.log(JSON.stringify(evidence, null, 2));
  console.log(`\nEvidence written: ${OUT}`);
  await disconnectAllCeleWalletPgClients();
}

main().catch(async (err) => {
  console.error(err);
  try {
    await disconnectAllCeleWalletPgClients();
  } catch {
    /* ignore */
  }
  process.exit(1);
});
