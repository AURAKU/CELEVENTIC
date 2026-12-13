/**
 * Sandbox ticket checkout stays off unless this process is explicitly configured
 * for it, and a client cannot turn it on. Settlement still requires the httpOnly
 * session. A provider webhook does not confirm a sandbox ticket payment.
 *
 * DATABASE_URL=file:/tmp/ticket-sandbox-security.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-sandbox-security.test.ts
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { recordCheckoutAttempt, memoryGate } from "../../../../scripts/ticket-sandbox-checkout-browser.mjs";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes("/tmp/ticket-sandbox-security.db") ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-sandbox-security.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
process.env.REDIS_URL = "";

const stamp = randomUUID();
const organizerId = `sandbox-security-org-${stamp}`;
const testPaystackSecret = "celeventic-test-paystack-hmac-only";

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma | undefined;
const eventIds: string[] = [];

function assertHidden(body: unknown, secret: string, label: string) {
  if (secret && JSON.stringify(body).includes(secret)) {
    throw new Error(`${label} appeared in the response`);
  }
}

async function withEnv(patch: Record<string, string | undefined>, run: () => Promise<void>) {
  const previous: Record<string, string | undefined> = {};
  for (const key of Object.keys(patch)) {
    previous[key] = process.env[key];
    const value = patch[key];
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
  try {
    await run();
  } finally {
    for (const key of Object.keys(previous)) {
      if (previous[key] === undefined) delete process.env[key];
      else process.env[key] = previous[key];
    }
  }
}

async function db() {
  if (!prisma) ({ prisma } = await import("@/lib/prisma"));
  return prisma;
}

function cookiePair(response: Response) {
  const header = response.headers.get("set-cookie") ?? "";
  const match = header.match(/celeventic_ticket_sandbox=([^;]+)/);
  if (!match) return "";
  return `celeventic_ticket_sandbox=${decodeURIComponent(match[1])}`;
}

describe("sandbox checkout security", { concurrency: 1 }, () => {
  after(async () => {
    if (!prisma) return;
    for (const eventId of eventIds) {
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
      await prisma.eventWalletAccount.deleteMany({ where: { eventId } });
      await prisma.walletTransaction.deleteMany({ where: { eventId } });
      await prisma.wallet.deleteMany({ where: { eventId } });
      await prisma.paymentLog.deleteMany({ where: { payment: { ticketOrder: { eventId } } } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("stays disabled unless the server config and the database are the isolated sandbox", async () => {
    const client = await db();
    const { sandboxCheckoutRefusal, sandboxTicketCheckoutAllowed } = await import("@/lib/payments/ticket-sandbox");
    const { livePaymentNetworkRefusal } = await import("@/lib/payments/live-charge-guard");

    const files = await client.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-sandbox-security.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    assert.match(sandboxCheckoutRefusal({}) ?? "", /not enabled/);
    assert.equal(sandboxTicketCheckoutAllowed({}), false);
    assert.match(
      sandboxCheckoutRefusal({
        CELEVENTIC_PAYMENT_ENV: "sandbox",
        DATABASE_URL: "file:/tmp/blocked-production.db",
      }) ?? "",
      /production database/
    );
    assert.match(
      sandboxCheckoutRefusal({
        CELEVENTIC_PAYMENT_ENV: "sandbox",
        DATABASE_URL: "file:./prisma/dev.db",
      }) ?? "",
      /production database/
    );
    assert.match(
      sandboxCheckoutRefusal({
        CELEVENTIC_PAYMENT_ENV: "sandbox",
        DATABASE_URL: "file:/tmp/integration-test.db",
      }) ?? "",
      /production database/
    );
    assert.match(
      sandboxCheckoutRefusal({
        CELEVENTIC_PAYMENT_ENV: "sandbox",
        DATABASE_URL: "postgresql://celeventic@db.internal:5432/celeventic",
      }) ?? "",
      /isolated test database/
    );
    assert.equal(
      sandboxCheckoutRefusal({
        CELEVENTIC_PAYMENT_ENV: "production",
        DATABASE_URL,
        sandbox: "1",
      }),
      "Sandbox ticket checkout is not enabled on this server."
    );
    assert.equal(sandboxTicketCheckoutAllowed(), true);
    assert.match(livePaymentNetworkRefusal() ?? "", /cannot open a live payment/);
    assert.match(
      livePaymentNetworkRefusal({
        CELEVENTIC_PAYMENT_ENV: "production",
        DATABASE_URL,
        NEXTAUTH_URL: "https://www.celeventic.com",
        NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
      }) ?? "",
      /local copy/
    );

    const initSource = fs.readFileSync(new URL("../../../app/api/payments/initialize/route.ts", import.meta.url), "utf8");
    assert.match(initSource, /sandboxTicketCheckoutAllowed\(\)/);
    assert.equal(initSource.includes("process.env.CELEVENTIC_PAYMENT_ENV"), false);

    const { POST } = await import("@/app/api/payments/ticket-sandbox/route");
    const { GET } = await import("@/app/api/payments/methods/route");
    const { paymentService } = await import("@/services/payments/payment.service");
    const paymentsBefore = await client.payment.count();

    await withEnv({ CELEVENTIC_PAYMENT_ENV: undefined }, async () => {
      const response = await POST(
        new Request("http://127.0.0.1/api/payments/ticket-sandbox?CELEVENTIC_PAYMENT_ENV=sandbox&sandbox=1", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-celeventic-payment-env": "sandbox",
            cookie: "CELEVENTIC_PAYMENT_ENV=sandbox; celeventic_ticket_sandbox=1",
          },
          body: JSON.stringify({
            ticketOrderId: "client-supplied-order",
            retrievalKey: "client-supplied-key",
            CELEVENTIC_PAYMENT_ENV: "sandbox",
            sandbox: true,
            success: true,
          }),
        })
      );
      const body = await response.json();
      assert.equal(response.status, 403);
      assert.match(body.error, /not enabled/);

      const methods = await GET(
        new Request("http://127.0.0.1/api/payments/methods?sandbox=1&CELEVENTIC_PAYMENT_ENV=sandbox", {
          headers: {
            "x-celeventic-payment-env": "sandbox",
            cookie: "CELEVENTIC_PAYMENT_ENV=sandbox",
          },
        })
      );
      const methodsBody = await methods.json();
      assert.equal(methodsBody.data.sandboxTicketCheckout, false);

      await assert.rejects(
        () =>
          paymentService.initializePayment(undefined, "PAYSTACK", "TICKET_PURCHASE", {
            amount: 1,
            currency: "GHS",
            email: "buyer@example.test",
            purpose: "TICKET_PURCHASE",
            metadata: { CELEVENTIC_PAYMENT_ENV: "sandbox", sandbox: true, success: true },
          }),
        /cannot open a live payment/
      );
    });

    await withEnv({ DATABASE_URL: "file:/tmp/blocked-production.db" }, async () => {
      const response = await POST(
        new Request("http://127.0.0.1/api/payments/ticket-sandbox", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            ticketOrderId: "production-order",
            retrievalKey: "production-order-key",
          }),
        })
      );
      const body = await response.json();
      assert.equal(response.status, 403);
      assert.match(body.error, /production database/);
      const methods = await GET(new Request("http://127.0.0.1/api/payments/methods"));
      const methodsBody = await methods.json();
      assert.equal(methodsBody.data.sandboxTicketCheckout, false);
    });

    assert.equal(process.env.DATABASE_URL?.includes("/tmp/ticket-sandbox-security.db"), true);
    assert.equal(await client.payment.count(), paymentsBefore);
    const enabled = await GET(new Request("http://127.0.0.1/api/payments/methods"));
    const enabledBody = await enabled.json();
    assert.equal(enabledBody.data.sandboxTicketCheckout, true);
  });

  it("rejects an unverified, declined, expired, or webhook confirmation and posts ledger lines only from stored amounts", async () => {
    const client = await db();
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { paymentService } = await import("@/services/payments/payment.service");
    const { getProviderSecret } = await import("@/lib/integrations/integration-runtime");
    const { decimalToMinorUnits } = await import("@/lib/gifts/money");
    const { readTicketCommissionPercent, splitTicketRevenue } = await import("@/services/tickets/ticket-ledger.service");
    const { POST } = await import("@/app/api/payments/ticket-sandbox/route");
    const { POST: settle } = await import("@/app/api/payments/ticket-sandbox/settle/route");
    const { POST: webhookRoute } = await import("@/app/api/payments/webhook/route");

    process.env.PAYSTACK_SECRET_KEY = testPaystackSecret;
    delete process.env.PAYSTACK_PUBLIC_KEY;
    delete process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

    const webhookSource = fs.readFileSync(new URL("../../../app/api/payments/webhook/route.ts", import.meta.url), "utf8");
    const verifyAt = webhookSource.indexOf("adapter.verifyWebhook");
    const sandboxAt = webhookSource.indexOf("Sandbox ticket payments are not settled by a provider webhook.");
    assert.equal(verifyAt > 0 && sandboxAt > verifyAt, true);
    const paystackSource = fs.readFileSync(new URL("../payment.service.ts", import.meta.url), "utf8");
    assert.match(paystackSource, /paystackHmacValid/);
    assert.doesNotMatch(
      fs.readFileSync(new URL("../ticket-sandbox.service.ts", import.meta.url), "utf8"),
      /api\.paystack\.co|payout|flutterwave|hubtel/i
    );

    await client.user.create({
      data: { id: organizerId, name: "Sandbox Security Organizer", updatedAt: new Date() },
    });
    const event = await client.event.create({
      data: {
        slug: `sandbox-security-${stamp}`,
        title: "Sandbox Security Checkout",
        eventType: "CONCERT",
        hostName: "Sandbox Security Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventIds.push(event.id);
    const ticket = await client.ticket.create({
      data: {
        eventId: event.id,
        name: "Sandbox Admission",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity: 10,
        maxQuantity: 10,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const listed = await client.ticket.findUniqueOrThrow({ where: { id: ticket.id }, select: { price: true, currency: true } });

    async function reserve(quantity: number) {
      return ticketService.purchaseTicket({
        ticketId: ticket.id,
        buyerName: "Sandbox Buyer",
        quantity,
      });
    }

    async function start(orderId: string, retrievalKey: string) {
      const response = await POST(
        new Request("http://127.0.0.1/api/payments/ticket-sandbox?payment=success", {
          method: "POST",
          headers: {
            "content-type": "application/json",
            "x-celeventic-payment-env": "production",
            cookie: "CELEVENTIC_PAYMENT_ENV=production",
          },
          body: JSON.stringify({
            ticketOrderId: orderId,
            retrievalKey,
            amount: 1,
            success: true,
            sandboxVerified: true,
            settlementToken: "client-token",
          }),
        })
      );
      const body = await response.json();
      return { response, body, cookie: cookiePair(response) };
    }

    const failedPurchase = await reserve(1);
    const retrievalKey = failedPurchase.retrievalKey;
    assert.equal(failedPurchase.credentials.length, 0);
    const wrongKey = await POST(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ ticketOrderId: failedPurchase.order.id, retrievalKey: "wrong-retrieval-key" }),
      })
    );
    assert.equal(wrongKey.status, 404);
    assert.equal(await client.payment.count({ where: { ticketOrderId: failedPurchase.order.id } }), 0);

    const started = await start(failedPurchase.order.id, retrievalKey);
    assert.equal(started.response.status, 200);
    assert.equal(started.body.data.settlementToken, undefined);
    assertHidden(started.body, retrievalKey, "Retrieval key");
    assertHidden(started.body, testPaystackSecret, "Payment secret");
    if (!started.cookie.startsWith("celeventic_ticket_sandbox=CEV-SBX-")) {
      throw new Error("Sandbox session cookie was not set");
    }
    const stored = await client.payment.findUniqueOrThrow({ where: { reference: started.body.data.reference } });
    assert.equal(Number(stored.amount), Number(listed.price));
    assert.equal(Number(stored.amount) === 1, false);
    assert.equal(stored.status, "PENDING");

    const untouched = await paymentService.confirmReference(started.body.data.reference);
    assert.equal(untouched.status, "PENDING");
    await assert.rejects(
      () => paymentService.updatePaymentStatus(started.body.data.reference, "SUCCESSFUL"),
      /verified sandbox checkout/
    );

    const unsigned = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle?payment=success", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ reference: started.body.data.reference, outcome: "paid", success: true, amount: 1 }),
      })
    );
    assert.equal(unsigned.status, 401);
    const forged = `celeventic_ticket_sandbox=${started.body.data.reference}.${"ab".repeat(32)}`;
    const forgedResponse = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: forged },
        body: JSON.stringify({ reference: started.body.data.reference, outcome: "paid", sandboxVerified: true }),
      })
    );
    assert.equal(forgedResponse.status, 401);
    assert.equal((await client.ticketOrder.findUniqueOrThrow({ where: { id: failedPurchase.order.id } })).status, "PENDING");

    for (const outcome of ["expired", "declined"]) {
      const rejected = await settle(
        new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
          method: "POST",
          headers: { "content-type": "application/json", cookie: started.cookie },
          body: JSON.stringify({ reference: started.body.data.reference, outcome }),
        })
      );
      assert.equal(rejected.status, 400);
    }
    assert.equal((await client.ticketOrder.findUniqueOrThrow({ where: { id: failedPurchase.order.id } })).status, "PENDING");
    assert.equal((await client.payment.findUniqueOrThrow({ where: { reference: started.body.data.reference } })).status, "PENDING");

    const raw = JSON.stringify({
      event: "charge.success",
      data: { reference: started.body.data.reference, amount: 1, currency: "GHS", status: "success" },
    });
    const secret = (await getProviderSecret("PAYSTACK")) ?? "";
    if (!secret) throw new Error("Isolated Paystack test credential is missing");
    const badWebhook = await webhookRoute(
      new Request("http://127.0.0.1/api/payments/webhook?provider=PAYSTACK", {
        method: "POST",
        headers: { "content-type": "application/json", "x-paystack-signature": "not-a-valid-signature" },
        body: raw,
      })
    );
    assert.equal(badWebhook.status, 401);
    assert.equal((await badWebhook.json()).error, "Invalid signature");

    const signature = crypto.createHmac("sha512", secret).update(raw).digest("hex");
    const webhook = await webhookRoute(
      new Request("http://127.0.0.1/api/payments/webhook?provider=PAYSTACK", {
        method: "POST",
        headers: { "content-type": "application/json", "x-paystack-signature": signature },
        body: raw,
      })
    );
    const webhookBody = await webhook.json();
    assert.equal(webhook.status, 409);
    assert.equal(webhookBody.error, "Sandbox ticket payments are not settled by a provider webhook.");
    assertHidden(webhookBody, secret, "Payment secret");
    assertHidden(webhookBody, retrievalKey, "Retrieval key");
    assert.equal((await client.payment.findUniqueOrThrow({ where: { reference: started.body.data.reference } })).status, "PENDING");

    const failed = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: started.cookie },
        body: JSON.stringify({ reference: started.body.data.reference, outcome: "failed", success: true }),
      })
    );
    const failedBody = await failed.json();
    assert.equal(failed.status, 200);
    assert.equal(failedBody.data.paymentStatus, "FAILED");
    assert.equal(failedBody.data.orderStatus, "PENDING");
    assert.equal(failedBody.data.issuedCount, 0);
    assertHidden(failedBody, retrievalKey, "Retrieval key");
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id } }), 0);
    assert.equal(await client.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(await client.walletTransaction.count({ where: { eventId: event.id } }), 0);

    const cancelledPurchase = await reserve(1);
    const cancelledStart = await start(cancelledPurchase.order.id, cancelledPurchase.retrievalKey);
    const cancelled = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: cancelledStart.cookie },
        body: JSON.stringify({ reference: cancelledStart.body.data.reference, outcome: "cancelled" }),
      })
    );
    const cancelledBody = await cancelled.json();
    assert.equal(cancelled.status, 200);
    assert.equal(cancelledBody.data.orderStatus, "CANCELLED");
    assert.equal(cancelledBody.data.paymentStatus, "FAILED");
    assert.equal(cancelledBody.data.issuedCount, 0);
    assert.equal(await client.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal((await client.ticket.findUniqueOrThrow({ where: { id: ticket.id } })).soldCount, 0);

    const expiredPurchase = await reserve(1);
    await client.ticketOrder.update({
      where: { id: expiredPurchase.order.id },
      data: { createdAt: new Date(Date.now() - 16 * 60 * 1000) },
    });
    const expiredStart = await start(expiredPurchase.order.id, expiredPurchase.retrievalKey);
    const expiredPaid = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: expiredStart.cookie },
        body: JSON.stringify({ reference: expiredStart.body.data.reference, outcome: "paid" }),
      })
    );
    const expiredBody = await expiredPaid.json();
    assert.equal(expiredPaid.status, 200);
    assert.equal(expiredBody.data.paymentStatus, "SUCCESSFUL");
    assert.equal(expiredBody.data.orderStatus, "EXPIRED");
    assert.equal(expiredBody.data.collectedWithoutTickets, true);
    assert.equal(expiredBody.data.issuedCount, 0);
    assert.equal(await client.qrCode.count({ where: { eventId: event.id } }), 0);
    assert.equal(await client.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);

    const payoutsBefore = await client.vendorPayout.count();
    const paidPurchase = await reserve(2);
    const paidOrder = await client.ticketOrder.findUniqueOrThrow({
      where: { id: paidPurchase.order.id },
      select: { totalAmount: true, currency: true, quantity: true },
    });
    assert.equal(Number(paidOrder.totalAmount), Number(listed.price) * paidOrder.quantity);
    const paidStart = await start(paidPurchase.order.id, paidPurchase.retrievalKey);
    const paid = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: paidStart.cookie },
        body: JSON.stringify({
          reference: paidStart.body.data.reference,
          outcome: "paid",
          amount: 1,
          success: true,
          sandboxVerified: true,
        }),
      })
    );
    const paidBody = await paid.json();
    assert.equal(paid.status, 200);
    assert.equal(paidBody.data.orderStatus, "PAID");
    assert.equal(paidBody.data.issuedCount, 2);
    assert.equal(paidBody.data.amount, Number(paidOrder.totalAmount));
    assertHidden(paidBody, paidPurchase.retrievalKey, "Retrieval key");
    const paidPayment = await client.payment.findUniqueOrThrow({ where: { reference: paidStart.body.data.reference } });
    assert.equal(Number(paidPayment.amount), Number(paidOrder.totalAmount));
    const grossMinor = decimalToMinorUnits(paidOrder.totalAmount, paidOrder.currency);
    const split = splitTicketRevenue(grossMinor, await readTicketCommissionPercent());
    const gross = await client.eventWalletLedgerEntry.findUniqueOrThrow({
      where: { idempotencyKey: `ticket_gross:payment:${paidPayment.id}` },
    });
    const fee = await client.eventWalletLedgerEntry.findUniqueOrThrow({
      where: { idempotencyKey: `ticket_fee:payment:${paidPayment.id}` },
    });
    assert.equal(gross.amountMinor, grossMinor);
    assert.equal(fee.amountMinor, -split.feeMinor);
    const revenue = await client.walletTransaction.findFirstOrThrow({
      where: { paymentId: paidPayment.id, type: "ticket_revenue" },
    });
    assert.equal(Number(revenue.amount), split.netMinor / 100);
    assert.equal(Number(revenue.amount) === 1, false);
    if (split.feeMinor > 0) {
      const feeTxn = await client.walletTransaction.findFirstOrThrow({
        where: { paymentId: paidPayment.id, type: "platform_fee" },
      });
      assert.equal(Number(feeTxn.amount), -(split.feeMinor / 100));
    }
    assert.equal(await client.vendorPayout.count(), payoutsBefore);
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id, isRevoked: false } }), 2);

    const again = await settle(
      new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
        method: "POST",
        headers: { "content-type": "application/json", cookie: paidStart.cookie },
        body: JSON.stringify({ reference: paidStart.body.data.reference, outcome: "paid" }),
      })
    );
    assert.equal(again.status, 200);
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id, isRevoked: false } }), 2);
    assert.equal(
      await client.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      1
    );
    assert.equal((await client.ticket.findUniqueOrThrow({ where: { id: ticket.id } })).soldCount, 2);

    const providerPurchase = await reserve(1);
    const providerOrder = await client.ticketOrder.findUniqueOrThrow({ where: { id: providerPurchase.order.id } });
    await client.payment.create({
      data: {
        userId: providerOrder.userId,
        reference: `CEV-PROVIDER-${stamp.slice(0, 8)}`,
        provider: "PAYSTACK",
        purpose: "TICKET_PURCHASE",
        amount: providerOrder.totalAmount,
        currency: providerOrder.currency,
        baseCurrency: providerOrder.currency,
        baseAmount: providerOrder.totalAmount,
        ticketOrderId: providerOrder.id,
        status: "PENDING",
        metadata: { kind: "provider-checkout" },
      },
    });
    const providerInit = await start(providerOrder.id, providerPurchase.retrievalKey);
    assert.equal(providerInit.response.status, 409);
    assert.match(providerInit.body.error, /provider payment/);
    assert.equal(
      await client.payment.count({ where: { ticketOrderId: providerOrder.id, status: "SUCCESSFUL" } }),
      0
    );
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id, isRevoked: false } }), 2);
  });

  it("writes a sanitized browser result when the journey times out", () => {
    const blocked = memoryGate("              total        used        free      shared  buff/cache   available\nMem:           15608       11095        1074           6        3785        4512\nSwap:           8191        5607        2584\n");
    assert.equal(blocked.availableMiB, 4512);
    assert.equal(blocked.swapUsedMiB, 5607);
    assert.equal(blocked.allowed, false);
    const open = memoryGate("Mem:           15608        1000        1000           6        1000        9000\nSwap:           8191         100        8000\n");
    assert.equal(open.allowed, true);

    const file = "/tmp/ticket-sandbox-security-evidence.json";
    const secret = "retrieval-key-sentinel";
    const email = "buyer@example.test";
    const phone = "+233200000000";
    const token = "a".repeat(64);
    const error = new Error(`timed out for ${email} ${phone} token ${token}`);
    error.name = "TimeoutError";
    const written = recordCheckoutAttempt(
      file,
      {
        lastAction: "continue-to-sandbox-checkout",
        pageUrl: `http://127.0.0.1:3107/tickets/guest?key=${secret}`,
        redirects: ["http://127.0.0.1:3107/auth/login", "http://localhost:3107/auth/onboarding"],
        failedRequests: [{ status: 401, path: "/api/payments/ticket-sandbox/settle" }],
        consoleErrors: [`session ${email} ${phone}`],
        cookieHostBounce: true,
        secrets: [secret, email, phone, token],
        steps: { termsAccepted: false },
      },
      error
    );
    const disk = fs.readFileSync(file, "utf8");
    assert.equal(disk.includes(secret), false);
    assert.equal(disk.includes(email), false);
    assert.equal(disk.includes(phone), false);
    assert.equal(disk.includes(token), false);
    assert.equal(disk.includes("127.0.0.1"), true);
    assert.equal(disk.includes("localhost"), true);
    assert.equal(written.ok, false);
    assert.equal(written.exitCode, 1);
    assert.equal(written.timeoutLocation, "continue-to-sandbox-checkout");
    assert.equal(written.cookieHostBounce, true);
    fs.unlinkSync(file);
  });
});
