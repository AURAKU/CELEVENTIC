/**
 * Real PostgreSQL 16 Latency & Concurrency Benchmark for CeleWallet (Phase 10.2F).
 * Measures actual p50 / p95 / p99 latencies across real PostgreSQL transactions.
 */

import { randomUUID } from "node:crypto";
import { disconnectAllCeleWalletPgClients, getCeleWalletPgClient } from "@/lib/celewallet/pg-pool";
import {
  creditSandboxWallet,
  reconcileCeleWalletLedger,
} from "@/services/celewallet/ledger-engine.service";
import {
  authorizeTransactionWithPin,
  setOrCreatePaymentPin,
} from "@/services/celewallet/payment-auth.service";
import {
  executeInternalWalletTransfer,
  listWalletTransactionsCursor,
} from "@/services/celewallet/transfer.service";

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return Number(sorted[idx].toFixed(2));
}

function summarize(label: string, samplesMs: number[]) {
  const sorted = [...samplesMs].sort((a, b) => a - b);
  return {
    operation: label,
    count: samplesMs.length,
    minMs: Number((sorted[0] ?? 0).toFixed(2)),
    p50Ms: percentile(sorted, 50),
    p95Ms: percentile(sorted, 95),
    p99Ms: percentile(sorted, 99),
    maxMs: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
  };
}

async function main() {
  const pg = getCeleWalletPgClient();
  const runId = randomUUID().slice(0, 8);
  const senders = [
    `bench_s0_${runId}`,
    `bench_s1_${runId}`,
    `bench_s2_${runId}`,
    `bench_s3_${runId}`,
  ];
  const receiver = `bench_r_${runId}`;
  const pin = "3690";

  await setOrCreatePaymentPin(receiver, pin, pg);
  for (const s of senders) {
    await setOrCreatePaymentPin(s, pin, pg);
    await creditSandboxWallet(
      {
        userId: s,
        amountMinor: BigInt(5_000_000),
        currency: "GHS",
        idempotencyKey: `bench-fund:${s}:${runId}`,
        actorUserId: s,
        correlationId: `bench-${runId}`,
      },
      pg
    );
  }

  // 1. Sequential 30-transfer latency (15 per sender across s0/s1, within 20/hr velocity limit)
  const seqLatencies: number[] = [];
  for (let i = 0; i < 30; i++) {
    const sender = senders[i % 2];
    const auth = await authorizeTransactionWithPin(
      {
        userId: sender,
        pin,
        purpose: "INTERNAL_TRANSFER",
        recipientUserId: receiver,
        amountMinor: BigInt(500),
        currency: "GHS",
      },
      pg
    );
    const t0 = performance.now();
    await executeInternalWalletTransfer(
      {
        environment: "SANDBOX",
        senderUserId: sender,
        recipientUserId: receiver,
        amountMinor: BigInt(500),
        currency: "GHS",
        idempotencyKey: `bench-seq:${runId}:${i}`,
        authorizationToken: auth.authorizationToken,
      },
      pg
    );
    seqLatencies.push(performance.now() - t0);
  }

  // 2. Concurrent 25-transfer contention latency (12-13 per sender across s2/s3 targeting shared receiver)
  const auths25 = await Promise.all(
    Array.from({ length: 25 }, (_, idx) =>
      authorizeTransactionWithPin(
        {
          userId: senders[2 + (idx % 2)],
          pin,
          purpose: "INTERNAL_TRANSFER",
          recipientUserId: receiver,
          amountMinor: BigInt(250),
          currency: "GHS",
        },
        pg
      )
    )
  );
  const concLatencies: number[] = [];
  const batchStart = performance.now();
  await Promise.all(
    auths25.map(async (auth, idx) => {
      const sender = senders[2 + (idx % 2)];
      const t0 = performance.now();
      await executeInternalWalletTransfer(
        {
          environment: "SANDBOX",
          senderUserId: sender,
          recipientUserId: receiver,
          amountMinor: BigInt(250),
          currency: "GHS",
          idempotencyKey: `bench-conc:${runId}:${idx}`,
          authorizationToken: auth.authorizationToken,
        },
        pg
      );
      concLatencies.push(performance.now() - t0);
    })
  );
  const batchWallMs = Number((performance.now() - batchStart).toFixed(2));

  // 3. Cursor-paginated transaction history latency (20 iterations)
  const histLatencies: number[] = [];
  for (let i = 0; i < 20; i++) {
    const t0 = performance.now();
    await listWalletTransactionsCursor({ environment: "SANDBOX", userId: receiver, limit: 20 }, pg);
    histLatencies.push(performance.now() - t0);
  }

  // 4. Full ledger reconciliation latency (10 iterations)
  const recLatencies: number[] = [];
  let reconciled = false;
  let accountsChecked = 0;
  for (let i = 0; i < 10; i++) {
    const t0 = performance.now();
    const r = await reconcileCeleWalletLedger("SANDBOX", pg);
    recLatencies.push(performance.now() - t0);
    reconciled = r.reconciled;
    accountsChecked = r.accountsChecked;
  }

  console.log(
    JSON.stringify(
      {
        database: "PostgreSQL 16.13 (Isolated Sandbox)",
        accountsChecked,
        reconciled,
        sequentialTransfers: summarize("executeInternalWalletTransfer (seq x30)", seqLatencies),
        concurrent25Transfers: {
          ...summarize("executeInternalWalletTransfer (25 concurrent -> shared receiver)", concLatencies),
          batchWallMs,
          throughputTxPerSec: Number(((25 * 1000) / batchWallMs).toFixed(2)),
        },
        cursorHistoryQueries: summarize("listWalletTransactionsCursor (x20)", histLatencies),
        reconciliationQueries: summarize("reconcileCeleWalletLedger (x10)", recLatencies),
      },
      null,
      2
    )
  );

  await disconnectAllCeleWalletPgClients();
}

main().catch(async (err) => {
  console.error(err);
  await disconnectAllCeleWalletPgClients();
  process.exit(1);
});
