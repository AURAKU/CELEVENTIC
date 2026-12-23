/**
 * Sandbox ticket checkout. No Paystack or Hubtel request is made.
 *
 *   DATABASE_URL=file:/tmp/ticket-sandbox-checkout.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-sandbox-checkout.test.ts
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { after, before, describe, it } from "node:test";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes("/tmp/ticket-sandbox-checkout.db")) {
  throw new Error("Refusing to run sandbox ticket checkout outside /tmp/ticket-sandbox-checkout.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
process.env.PAYSTACK_SECRET_KEY = "celeventic-test-paystack-hmac-only";
delete process.env.PAYSTACK_PUBLIC_KEY;
delete process.env.NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY;

const run = crypto.randomBytes(4).toString("hex");

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma;
let organizerId = "";
let buyerId = "";
let eventId = "";

async function db() {
  if (!prisma) ({ prisma } = await import("@/lib/prisma"));
  return prisma;
}

async function offer(price: number, maxQuantity: number) {
  const client = await db();
  return client.ticket.create({
    data: {
      eventId,
      name: `Sandbox ${price}`,
      price,
      currency: "GHS",
      quantity: maxQuantity,
      soldCount: 0,
      maxQuantity,
      status: "PAID",
      inventoryState: "ON_SALE",
    },
  });
}

async function reserve(ticketId: string, quantity: number) {
  const { ticketService } = await import("@/services/tickets/ticket.service");
  return ticketService.purchaseTicket({
    ticketId,
    quantity,
    buyerName: "Ama Mensah",
    buyerEmail: `buyer-${run}@example.test`,
    userId: buyerId,
  });
}

function cookiePair(response: Response) {
  const header = response.headers.get("set-cookie") ?? "";
  const match = header.match(/celeventic_ticket_sandbox=([^;]+)/);
  if (!match) return "";
  return `celeventic_ticket_sandbox=${decodeURIComponent(match[1])}`;
}

async function startCheckout(orderId: string, retrievalKey: string, extra: Record<string, unknown> = {}) {
  const { POST } = await import("@/app/api/payments/ticket-sandbox/route");
  const response = await POST(
    new Request("http://127.0.0.1/api/payments/ticket-sandbox", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ticketOrderId: orderId, retrievalKey, ...extra }),
    })
  );
  const body = await response.json();
  return { response, body, cookie: cookiePair(response) };
}

async function settle(reference: string, cookie: string, outcome: "paid" | "failed" | "cancelled", extra: Record<string, unknown> = {}) {
  const { POST } = await import("@/app/api/payments/ticket-sandbox/settle/route");
  const response = await POST(
    new Request("http://127.0.0.1/api/payments/ticket-sandbox/settle", {
      method: "POST",
      headers: { "content-type": "application/json", cookie },
      body: JSON.stringify({ reference, outcome, ...extra }),
    })
  );
  const body = await response.json();
  return { response, body };
}

describe("sandbox ticket checkout", { concurrency: 1 }, () => {
  before(async () => {
    const client = await db();
    const organizer = await client.user.create({
      data: { name: "Sandbox Organizer", email: `org-${run}@example.test`, passwordHash: "not-a-login", role: "ORGANIZER" },
    });
    const buyer = await client.user.create({
      data: { name: "Ama Mensah", email: `buyer-${run}@example.test`, passwordHash: "not-a-login" },
    });
    organizerId = organizer.id;
    buyerId = buyer.id;
    const event = await client.event.create({
      data: {
        title: `Sandbox checkout ${run}`,
        slug: `sandbox-checkout-${run}`,
        eventType: "CORPORATE_EVENT",
        hostName: "Sandbox Organizer",
        status: "PUBLISHED",
        isPublic: true,
        organizerId,
        startDate: new Date("2026-12-20T18:00:00.000Z"),
        endDate: new Date("2026-12-20T23:00:00.000Z"),
      },
    });
    eventId = event.id;
  });

  after(async () => {
    const client = await db();
    await client.qrScan.deleteMany({ where: { eventId } });
    await client.qrCode.deleteMany({ where: { eventId } });
    await client.eventActivityLog.deleteMany({ where: { eventId } });
    await client.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
    await client.eventWalletAccount.deleteMany({ where: { eventId } });
    await client.walletTransaction.deleteMany({ where: { eventId } });
    await client.wallet.deleteMany({ where: { eventId } });
    await client.paymentLog.deleteMany({ where: { payment: { ticketOrder: { eventId } } } });
    await client.payment.deleteMany({ where: { ticketOrder: { eventId } } });
    await client.ticketOrder.deleteMany({ where: { eventId } });
    await client.ticket.deleteMany({ where: { eventId } });
    await client.event.deleteMany({ where: { id: eventId } });
    await client.auditLog.deleteMany({ where: { userId: { in: [organizerId, buyerId] } } });
    await client.notification.deleteMany({ where: { userId: { in: [organizerId, buyerId] } } });
    await client.user.deleteMany({ where: { id: { in: [organizerId, buyerId] } } });
    await client.$disconnect();
  });

  it("keeps provider hosts out of the sandbox checkout service", () => {
    const source = fs.readFileSync(new URL("../ticket-sandbox.service.ts", import.meta.url), "utf8");
    const page = fs.readFileSync(new URL("../../../app/events/[slug]/page.tsx", import.meta.url), "utf8");
    assert.doesNotMatch(source, /api\.paystack\.co|hubtel|flutterwave/i);
    assert.match(page, /checkoutMode === "sandbox"/);
    assert.match(page, /\/api\/payments\/ticket-sandbox/);
    const branch = page.split('checkoutMode === "sandbox"')[1]?.split("const payRes")[0] ?? "";
    assert.equal(branch.includes("setIssued"), false);
  });

  it("issues one credential per seat and ignores a client amount and a success flag", async () => {
    const client = await db();
    const ticket = await offer(25, 10);
    const reserved = await reserve(ticket.id, 2);
    const started = await startCheckout(reserved.order.id, reserved.retrievalKey, { amount: 1, success: true });
    assert.equal(started.response.status, 200);
    assert.equal(started.body.data.providerContacted, false);
    assert.equal(started.body.data.settlementToken, undefined);
    assert.ok(started.cookie.includes("CEV-SBX-"));
    const stored = await client.payment.findUnique({ where: { reference: started.body.data.reference } });
    assert.equal(Number(stored?.amount), 50);
    assert.equal(stored?.status, "PENDING");
    assert.equal((stored?.metadata as { providerContacted?: boolean }).providerContacted, false);

    const { paymentService } = await import("@/services/payments/payment.service");
    const untouched = await paymentService.confirmReference(started.body.data.reference);
    assert.equal(untouched.status, "PENDING");
    await assert.rejects(
      () => paymentService.updatePaymentStatus(started.body.data.reference, "SUCCESSFUL"),
      /verified sandbox checkout/
    );

    const unsigned = await settle(started.body.data.reference, "", "paid", { success: true });
    assert.equal(unsigned.response.status, 401);
    assert.equal((await client.ticketOrder.findUnique({ where: { id: reserved.order.id } }))?.status, "PENDING");
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id } }), 0);

    const paid = await settle(started.body.data.reference, started.cookie, "paid", { success: true });
    assert.equal(paid.response.status, 200);
    assert.equal(paid.body.data.orderStatus, "PAID");
    assert.equal(paid.body.data.issuedCount, 2);
    assert.equal(paid.body.data.serials.length, 2);
    assert.equal(paid.body.data.amount, 50);
    assert.equal(paid.body.data.providerContacted, false);
    assert.equal(JSON.stringify(paid.body).includes("retrievalKey"), false);

    const again = await settle(started.body.data.reference, started.cookie, "paid");
    assert.equal(again.response.status, 200);
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id, isRevoked: false } }), 2);
    assert.equal((await client.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 2);
    assert.equal(await client.walletTransaction.count({ where: { paymentId: stored?.id, type: "ticket_revenue" } }), 1);
  });

  it("does not let two confirmations mint two sets of credentials", async () => {
    const client = await db();
    const ticket = await offer(25, 6);
    const reserved = await reserve(ticket.id, 2);
    const started = await startCheckout(reserved.order.id, reserved.retrievalKey);
    const [first, second] = await Promise.all([
      settle(started.body.data.reference, started.cookie, "paid"),
      settle(started.body.data.reference, started.cookie, "paid"),
    ]);
    assert.equal(first.response.status, 200);
    assert.equal(second.response.status, 200);
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id } }), 2);
    assert.equal((await client.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 2);
    assert.equal((await client.ticketOrder.findUnique({ where: { id: reserved.order.id } }))?.status, "PAID");
  });

  it("records failed and cancelled payments without issuing tickets", async () => {
    const client = await db();
    const failedTicket = await offer(25, 4);
    const failedOrder = await reserve(failedTicket.id, 1);
    const failedStart = await startCheckout(failedOrder.order.id, failedOrder.retrievalKey);
    const failed = await settle(failedStart.body.data.reference, failedStart.cookie, "failed");
    assert.equal(failed.response.status, 200);
    assert.equal(failed.body.data.paymentStatus, "FAILED");
    assert.equal(failed.body.data.orderStatus, "PENDING");
    assert.equal(failed.body.data.issuedCount, 0);
    assert.equal(await client.qrCode.count({ where: { ticketId: failedTicket.id } }), 0);

    const cancelledTicket = await offer(25, 4);
    const cancelledOrder = await reserve(cancelledTicket.id, 1);
    const cancelledStart = await startCheckout(cancelledOrder.order.id, cancelledOrder.retrievalKey);
    const cancelled = await settle(cancelledStart.body.data.reference, cancelledStart.cookie, "cancelled");
    assert.equal(cancelled.response.status, 200);
    assert.equal(cancelled.body.data.orderStatus, "CANCELLED");
    assert.equal(cancelled.body.data.paymentStatus, "FAILED");
    assert.equal(cancelled.body.data.issuedCount, 0);
    assert.equal((await client.ticket.findUnique({ where: { id: cancelledTicket.id } }))?.soldCount, 0);
  });

  it("collects an expired reservation without issuing tickets", async () => {
    const client = await db();
    const ticket = await offer(25, 4);
    const reserved = await reserve(ticket.id, 1);
    await client.ticketOrder.update({
      where: { id: reserved.order.id },
      data: { createdAt: new Date(Date.now() - 16 * 60 * 1000) },
    });
    const started = await startCheckout(reserved.order.id, reserved.retrievalKey);
    const paid = await settle(started.body.data.reference, started.cookie, "paid");
    assert.equal(paid.response.status, 200);
    assert.equal(paid.body.data.paymentStatus, "SUCCESSFUL");
    assert.equal(paid.body.data.orderStatus, "EXPIRED");
    assert.equal(paid.body.data.collectedWithoutTickets, true);
    assert.equal(paid.body.data.issuedCount, 0);
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id } }), 0);
    assert.equal((await client.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 0);
    const payment = await client.payment.findUnique({ where: { reference: started.body.data.reference } });
    assert.equal(await client.walletTransaction.count({ where: { paymentId: payment?.id } }), 0);
  });

  it("refuses a signed provider webhook and revokes credentials on refund", async () => {
    const client = await db();
    const ticket = await offer(25, 4);
    const reserved = await reserve(ticket.id, 1);
    const started = await startCheckout(reserved.order.id, reserved.retrievalKey);
    const reference = started.body.data.reference as string;
    const raw = JSON.stringify({
      event: "charge.success",
      data: { reference, amount: 2500, currency: "GHS", status: "success" },
    });
    const signature = crypto.createHmac("sha512", process.env.PAYSTACK_SECRET_KEY ?? "").update(raw).digest("hex");
    const { POST } = await import("@/app/api/payments/webhook/route");
    const webhook = await POST(
      new Request("http://127.0.0.1/api/payments/webhook?provider=PAYSTACK", {
        method: "POST",
        headers: { "content-type": "application/json", "x-paystack-signature": signature },
        body: raw,
      })
    );
    assert.equal(webhook.status, 409);
    assert.equal((await client.payment.findUnique({ where: { reference } }))?.status, "PENDING");
    assert.equal((await client.ticketOrder.findUnique({ where: { id: reserved.order.id } }))?.status, "PENDING");

    const paid = await settle(reference, started.cookie, "paid");
    assert.equal(paid.body.data.orderStatus, "PAID");
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const refunded = await ticketService.refundOrder(reserved.order.id);
    assert.equal(refunded.status, "REFUNDED");
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id, isRevoked: true } }), 1);
    assert.equal(await client.qrCode.count({ where: { ticketId: ticket.id, isRevoked: false } }), 0);
    assert.equal((await client.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 0);
    await assert.rejects(() => ticketService.refundOrder(reserved.order.id), /refunded/i);
  });
});
