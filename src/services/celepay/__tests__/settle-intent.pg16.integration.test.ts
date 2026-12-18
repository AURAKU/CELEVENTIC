import { isolatedSqlite } from "@/services/celewallet/__tests__/isolated-sqlite-preload";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { disconnectAllCeleWalletPgClients, getCeleWalletPgClient } from "@/lib/celewallet/pg-pool";
import {
  creditSandboxWallet,
  ensureUserWalletBuckets,
  reverseJournalEntry,
  reconcileCeleWalletLedger,
} from "@/services/celewallet/ledger-engine.service";
import { setOrCreatePaymentPin } from "@/services/celewallet/payment-auth.service";
import { getAuthoritativeTransactionReceipt } from "@/services/celewallet/transfer.service";
import { createPrismaCelePayIntentRepository } from "@/services/celepay/intent.repository";
import { createCelePayIntent } from "@/services/celepay/intent.service";
import { settleCelePayIntent } from "@/services/celepay/settle-intent.service";

const RUN = randomUUID().slice(0, 8);
const PIN = "2580";

describe("CelePay sandbox settlement against isolated PostgreSQL", () => {
  let payerId = "";
  let merchantId = "";

  before(async () => {
    process.env.CELEWALLET_DATABASE_URL =
      process.env.CELEWALLET_DATABASE_URL ||
      "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30";
    const pg = getCeleWalletPgClient();
    const ver = await pg.$queryRaw<Array<{ version: string }>>`SELECT version()`;
    assert.match(ver[0]?.version ?? "", /PostgreSQL 16/i);

    const payer = await prisma.user.create({
      data: { email: `pay-synth-payer-${RUN}@example.test`, name: "Synthetic payer" },
    });
    const merchant = await prisma.user.create({
      data: { email: `pay-synth-merchant-${RUN}@example.test`, name: "Synthetic merchant" },
    });
    payerId = payer.id;
    merchantId = merchant.id;

    await setOrCreatePaymentPin(payerId, PIN, pg);
    await creditSandboxWallet(
      {
        userId: payerId,
        amountMinor: BigInt(20_000),
        currency: "GHS",
        idempotencyKey: `settle-fund:${RUN}`,
        actorUserId: payerId,
        correlationId: `corr-fund-${RUN}`,
      },
      pg
    );
    await ensureUserWalletBuckets("SANDBOX", merchantId, "GHS", "PERSONAL_USER", pg);
  });

  after(async () => {
    await prisma.celePayPaymentIntent.deleteMany({
      where: { OR: [{ ownerUserId: merchantId }, { recipientUserId: payerId }] },
    }).catch(() => undefined);
    await prisma.user.deleteMany({ where: { id: { in: [payerId, merchantId] } } }).catch(() => undefined);
    await prisma.$disconnect().catch(() => undefined);
    await disconnectAllCeleWalletPgClients();
    rmSync(isolatedSqlite.tmpDir, { recursive: true, force: true });
  });

  it("settles a payment request and merchant invoice with PIN, receipt, duplicate refusal, and refund reversal", async () => {
    const repo = createPrismaCelePayIntentRepository();
    const request = await createCelePayIntent(
      {
        ownerUserId: merchantId,
        recipientUserId: payerId,
        amountMinor: 1500,
        namespace: "payment_request",
      },
      repo
    );
    assert.equal(request.persisted, true);
    const intentId = request.intent?.id;
    assert.ok(intentId);

    const settled = await settleCelePayIntent({
      payerUserId: payerId,
      intentId,
      pin: PIN,
      repo,
    });
    assert.equal(settled.ok, true);
    if (!settled.ok) return;
    assert.equal(settled.liveMoney, false);
    assert.equal(settled.environment, "SANDBOX");
    assert.equal(settled.intent.status, "SETTLED");

    const receipt = await getAuthoritativeTransactionReceipt({
      environment: "SANDBOX",
      transactionId: settled.transactionId,
      callerUserId: payerId,
    });
    assert.equal(receipt.status, "COMPLETED");
    assert.equal(receipt.isConfirmedSuccess, true);

    const duplicate = await settleCelePayIntent({
      payerUserId: payerId,
      intentId,
      pin: PIN,
      repo,
    });
    assert.equal(duplicate.ok, false);

    const invoice = await createCelePayIntent(
      {
        ownerUserId: merchantId,
        recipientUserId: payerId,
        amountMinor: 2500,
        namespace: "invoice",
      },
      repo
    );
    const invoiceId = invoice.intent?.id;
    assert.ok(invoiceId);
    const invoicePaid = await settleCelePayIntent({
      payerUserId: payerId,
      intentId: invoiceId,
      pin: PIN,
      repo,
    });
    assert.equal(invoicePaid.ok, true);
    if (!invoicePaid.ok) return;

    const reversed = await reverseJournalEntry({
      environment: "SANDBOX",
      originalJournalEntryId: invoicePaid.journalEntryId,
      idempotencyKey: `settle-refund:${RUN}`,
      actorUserId: merchantId,
      correlationId: `corr-refund-${RUN}`,
      reason: "Synthetic sandbox refund",
    });
    assert.ok(reversed.journalEntryId);
    const refunded = await getAuthoritativeTransactionReceipt({
      environment: "SANDBOX",
      transactionId: invoicePaid.transactionId,
      callerUserId: payerId,
    });
    assert.equal(refunded.status, "REVERSED");

    const recon = await reconcileCeleWalletLedger("SANDBOX");
    assert.equal(recon.reconciled, true);

    const payerSnap = await ensureUserWalletBuckets("SANDBOX", payerId, "GHS", "PERSONAL_USER");
    const merchantSnap = await ensureUserWalletBuckets("SANDBOX", merchantId, "GHS", "PERSONAL_USER");
    assert.equal(payerSnap.availableMinor, BigInt(18_500));
    assert.equal(merchantSnap.availableMinor, BigInt(1_500));
  });
});
