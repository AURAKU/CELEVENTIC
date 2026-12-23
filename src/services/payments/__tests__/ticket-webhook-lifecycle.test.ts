/**
 * Isolated ticket settlement through the real Paystack webhook route.
 * Signs with a test-only secret. Never calls api.paystack.co.
 *
 * Run:
 *   DATABASE_URL=file:/tmp/ticket-http.db \
 *   PAYSTACK_SECRET_KEY=celeventic-test-paystack-hmac-only \
 *   npx tsx --test src/services/payments/__tests__/ticket-webhook-lifecycle.test.ts
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, before, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
const SECRET = process.env.PAYSTACK_SECRET_KEY ?? "";
if (!DATABASE_URL.includes("/tmp/ticket-http.db")) {
  throw new Error("Refusing to run the ticket webhook lifecycle outside /tmp/ticket-http.db");
}
if (!SECRET || SECRET.startsWith("sk_live") || SECRET.length < 16) {
  throw new Error("Refusing to run without a test-only Paystack secret");
}

const prisma = new PrismaClient();
const run = crypto.randomBytes(4).toString("hex");

let organizerId = "";
let strangerId = "";
let buyerId = "";
let eventId = "";
let ticketId = "";

function sign(raw: string) {
  return crypto.createHmac("sha512", SECRET).update(raw).digest("hex");
}

function chargeBody(reference: string, event: "charge.success" | "charge.failed", amount: number, currency: string) {
  return JSON.stringify({
    event,
    data: { reference, amount, currency, status: event === "charge.success" ? "success" : "failed" },
  });
}

async function postWebhook(raw: string, signature = sign(raw)) {
  const { POST } = await import("@/app/api/payments/webhook/route");
  return POST(
    new Request("http://127.0.0.1/api/payments/webhook?provider=PAYSTACK", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-paystack-signature": signature,
        host: "evil.example",
        "x-forwarded-host": "evil.example",
      },
      body: raw,
    })
  );
}

async function reserve(ticket: string, quantity = 1) {
  const { ticketService } = await import("@/services/tickets/ticket.service");
  const result = await ticketService.purchaseTicket({
    ticketId: ticket,
    quantity,
    buyerName: "Ama Mensah",
    buyerEmail: `buyer-${run}@example.test`,
    userId: buyerId,
  });
  return result.order;
}

async function pendingPayment(orderId: string, amount: number, reference: string) {
  return prisma.payment.create({
    data: {
      userId: buyerId,
      reference,
      provider: "PAYSTACK",
      purpose: "TICKET_PURCHASE",
      amount,
      currency: "GHS",
      baseCurrency: "GHS",
      baseAmount: amount,
      ticketOrderId: orderId,
      status: "PENDING",
    },
  });
}

describe("ticket webhook lifecycle", { concurrency: 1 }, () => {
  before(async () => {
    const organizer = await prisma.user.create({
      data: {
        name: "Lifecycle Organizer",
        email: `org-${run}@example.test`,
        passwordHash: "not-a-login",
        role: "ORGANIZER",
      },
    });
    const stranger = await prisma.user.create({
      data: {
        name: "Other Organizer",
        email: `stranger-${run}@example.test`,
        passwordHash: "not-a-login",
        role: "ORGANIZER",
      },
    });
    const buyer = await prisma.user.create({
      data: { name: "Ama Mensah", email: `buyer-${run}@example.test`, passwordHash: "not-a-login" },
    });
    organizerId = organizer.id;
    strangerId = stranger.id;
    buyerId = buyer.id;
    const event = await prisma.event.create({
      data: {
        title: `Lifecycle ${run}`,
        slug: `lifecycle-${run}`,
        eventType: "CORPORATE_EVENT",
        hostName: "Lifecycle Organizer",
        status: "PUBLISHED",
        organizerId,
        startDate: new Date("2026-12-20T18:00:00.000Z"),
        endDate: new Date("2026-12-20T23:00:00.000Z"),
        isPublic: true,
      },
    });
    eventId = event.id;
    const ticket = await prisma.ticket.create({
      data: {
        eventId,
        name: "Standard",
        price: 25,
        currency: "GHS",
        quantity: 8,
        soldCount: 0,
        maxQuantity: 8,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    ticketId = ticket.id;
  });

  after(async () => {
    await prisma.qrScan.deleteMany({ where: { eventId } });
    await prisma.qrCode.deleteMany({ where: { eventId } });
    await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
    await prisma.eventWalletAccount.deleteMany({ where: { eventId } });
    await prisma.walletTransaction.deleteMany({ where: { eventId } });
    await prisma.wallet.deleteMany({ where: { eventId } });
    await prisma.paymentLog.deleteMany({ where: { payment: { ticketOrder: { eventId } } } });
    await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
    await prisma.ticketOrder.deleteMany({ where: { eventId } });
    await prisma.ticket.deleteMany({ where: { eventId } });
    await prisma.event.deleteMany({ where: { id: eventId } });
    await prisma.auditLog.deleteMany({ where: { userId: { in: [organizerId, strangerId, buyerId] } } });
    await prisma.notification.deleteMany({ where: { userId: { in: [organizerId, strangerId, buyerId] } } });
    await prisma.user.deleteMany({ where: { id: { in: [organizerId, strangerId, buyerId] } } });
    const { prisma: appPrisma } = await import("@/lib/prisma");
    await appPrisma.$disconnect();
    await prisma.$disconnect();
  });

  it("rejects a body that was changed after the signature was made", async () => {
    const order = await reserve(ticketId);
    const reference = `CEV-tamper-${run}`;
    await pendingPayment(order.id, 25, reference);
    const signed = chargeBody(reference, "charge.success", 2500, "GHS");
    const tampered = signed.replace("2500", "1");
    const response = await postWebhook(tampered, sign(signed));
    assert.equal(response.status, 401);
    const stored = await prisma.payment.findUnique({ where: { reference } });
    const fresh = await prisma.ticketOrder.findUnique({ where: { id: order.id } });
    assert.equal(stored?.status, "PENDING");
    assert.equal(fresh?.status, "PENDING");
  });

  it("rejects a signed payload whose amount or currency does not match the stored payment", async () => {
    const order = await reserve(ticketId);
    const reference = `CEV-amount-${run}`;
    await pendingPayment(order.id, 25, reference);
    const wrongAmount = await postWebhook(chargeBody(reference, "charge.success", 1, "GHS"));
    assert.equal(wrongAmount.status, 409);
    const wrongCurrency = await postWebhook(chargeBody(reference, "charge.success", 2500, "USD"));
    assert.equal(wrongCurrency.status, 409);
    const stored = await prisma.payment.findUnique({ where: { reference } });
    const fresh = await prisma.ticketOrder.findUnique({ where: { id: order.id } });
    assert.equal(stored?.status, "PENDING");
    assert.equal(fresh?.status, "PENDING");
    assert.equal((await prisma.ticket.findUnique({ where: { id: ticketId } }))?.soldCount, 0);
  });

  it("rejects an unknown or incorrect reference without moving the real payment", async () => {
    const order = await reserve(ticketId);
    const reference = `CEV-real-${run}`;
    await pendingPayment(order.id, 25, reference);
    const response = await postWebhook(chargeBody(`CEV-wrong-${run}`, "charge.success", 2500, "GHS"));
    assert.equal(response.status, 404);
    assert.equal(await prisma.payment.findUnique({ where: { reference: `CEV-wrong-${run}` } }), null);
    assert.equal((await prisma.payment.findUnique({ where: { reference } }))?.status, "PENDING");
    assert.equal((await prisma.ticketOrder.findUnique({ where: { id: order.id } }))?.status, "PENDING");
  });

  it("settles a valid signed webhook once, even when the same body arrives twice at once", async () => {
    const order = await reserve(ticketId, 2);
    const reference = `CEV-ok-${run}`;
    await pendingPayment(order.id, 50, reference);
    const raw = chargeBody(reference, "charge.success", 5000, "GHS");
    const codesBefore = await prisma.qrCode.count({ where: { ticketId } });
    const [first, second] = await Promise.all([postWebhook(raw), postWebhook(raw)]);
    assert.equal(first.status, 200);
    assert.equal(second.status, 200);
    const stored = await prisma.payment.findUnique({ where: { reference } });
    const fresh = await prisma.ticketOrder.findUnique({ where: { id: order.id } });
    const codes = await prisma.qrCode.count({ where: { ticketId } });
    const ledger = await prisma.walletTransaction.count({ where: { paymentId: stored?.id, type: "ticket_revenue" } });
    const book = await prisma.eventWalletLedgerEntry.count({ where: { eventId, type: "TICKET_GROSS_CREDIT" } });
    assert.equal(stored?.status, "SUCCESSFUL");
    assert.equal(fresh?.status, "PAID");
    assert.equal(fresh?.userId, buyerId);
    assert.equal(codes - codesBefore, 2);
    assert.equal(ledger, 1);
    assert.equal(book, 1);
    const again = await postWebhook(raw);
    assert.equal(again.status, 200);
    assert.equal(await prisma.qrCode.count({ where: { ticketId } }), codes);
  });

  it("does not let a late failure undo a settled order", async () => {
    const reference = `CEV-ok-${run}`;
    const response = await postWebhook(chargeBody(reference, "charge.failed", 5000, "GHS"));
    assert.equal(response.status, 200);
    const stored = await prisma.payment.findUnique({ where: { reference } });
    assert.equal(stored?.status, "SUCCESSFUL");
  });

  it("keeps a collected payment visible for refund review when the reservation has expired", async () => {
    const order = await reserve(ticketId);
    const reference = `CEV-expired-${run}`;
    await pendingPayment(order.id, 25, reference);
    await prisma.ticketOrder.update({
      where: { id: order.id },
      data: { createdAt: new Date(Date.now() - 16 * 60 * 1000) },
    });
    const codesBefore = await prisma.qrCode.count({ where: { ticketId } });
    const response = await postWebhook(chargeBody(reference, "charge.success", 2500, "GHS"));
    assert.equal(response.status, 200);
    const again = await postWebhook(chargeBody(reference, "charge.success", 2500, "GHS"));
    assert.equal(again.status, 200);
    const stored = await prisma.payment.findUnique({ where: { reference } });
    const fresh = await prisma.ticketOrder.findUnique({ where: { id: order.id } });
    const review = (stored?.metadata as { ticketReconciliation?: { outcome?: string; fulfilled?: boolean } } | null)
      ?.ticketReconciliation;
    assert.equal(stored?.status, "SUCCESSFUL");
    assert.equal(fresh?.status, "EXPIRED");
    assert.equal(review?.outcome, "refund-required");
    assert.equal(review?.fulfilled, false);
    assert.equal(await prisma.qrCode.count({ where: { ticketId } }), codesBefore);
    assert.equal(await prisma.walletTransaction.count({ where: { paymentId: stored?.id } }), 0);
    assert.equal(
      await prisma.paymentLog.count({ where: { paymentId: stored?.id, action: "TICKET_RECONCILIATION" } }),
      1
    );
  });

  it("blocks a second organizer, admits a ticket once, and refunds the full order only once", async () => {
    const { requireEventPermission } = await import("@/lib/workspace/event-access");
    const { EventPermissionKey } = await import("@/lib/workspace/permission-keys");
    await requireEventPermission(eventId, organizerId, "ORGANIZER", EventPermissionKey.MANAGE_TICKETS);
    await assert.rejects(() =>
      requireEventPermission(eventId, strangerId, "ORGANIZER", EventPermissionKey.MANAGE_TICKETS)
    );

    const scarce = await prisma.ticket.create({
      data: {
        eventId,
        name: "Last seat",
        price: 25,
        currency: "GHS",
        quantity: 1,
        soldCount: 0,
        maxQuantity: 1,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const results = await Promise.allSettled([
      ticketService.purchaseTicket({
        ticketId: scarce.id,
        quantity: 1,
        buyerName: "First",
        buyerEmail: `first-${run}@example.test`,
      }),
      ticketService.purchaseTicket({
        ticketId: scarce.id,
        quantity: 1,
        buyerName: "Second",
        buyerEmail: `second-${run}@example.test`,
      }),
    ]);
    const won = results.filter((item) => item.status === "fulfilled");
    assert.equal(won.length, 1);
    const pending = await prisma.ticketOrder.count({ where: { ticketId: scarce.id, status: "PENDING" } });
    assert.equal(pending, 1);

    const order = await reserve(ticketId);
    const reference = `CEV-admit-${run}`;
    await pendingPayment(order.id, 25, reference);
    const settled = await postWebhook(chargeBody(reference, "charge.success", 2500, "GHS"));
    assert.equal(settled.status, 200);
    const qr = await prisma.qrCode.findFirst({ where: { ticketId }, orderBy: { createdAt: "desc" } });
    assert.ok(qr?.token);
    const { qrService } = await import("@/services/qr/qr.service");
    const firstScan = await qrService.checkInQr(qr.token, eventId, organizerId, "Main");
    const secondScan = await qrService.checkInQr(qr.token, eventId, organizerId, "Main");
    assert.equal(firstScan.status, "valid");
    assert.equal(secondScan.status, "already_checked_in");
    await assert.rejects(() =>
      requireEventPermission(eventId, strangerId, "ORGANIZER", EventPermissionKey.SCAN_QR)
    );

    const soldWhileAdmitted = (await prisma.ticket.findUnique({ where: { id: ticketId } }))?.soldCount ?? 0;
    await assert.rejects(() => ticketService.refundOrder(order.id), /already been admitted/i);
    assert.equal((await prisma.ticket.findUnique({ where: { id: ticketId } }))?.soldCount, soldWhileAdmitted);
    assert.equal((await prisma.ticketOrder.findUnique({ where: { id: order.id } }))?.status, "PAID");

    const unused = await reserve(ticketId);
    const unusedReference = `CEV-unused-refund-${run}`;
    await pendingPayment(unused.id, 25, unusedReference);
    const unusedSettled = await postWebhook(chargeBody(unusedReference, "charge.success", 2500, "GHS"));
    assert.equal(unusedSettled.status, 200);
    const beforeSold = (await prisma.ticket.findUnique({ where: { id: ticketId } }))?.soldCount ?? 0;
    const refunded = await ticketService.refundOrder(unused.id);
    assert.equal(refunded.status, "REFUNDED");
    const afterSold = (await prisma.ticket.findUnique({ where: { id: ticketId } }))?.soldCount ?? 0;
    assert.equal(afterSold, beforeSold - 1);
    const refunds = await prisma.eventWalletLedgerEntry.count({
      where: { eventId, type: "TICKET_REFUND_DEBIT" },
    });
    assert.equal(refunds, 1);
    await assert.rejects(() => ticketService.refundOrder(unused.id), /refunded/i);
    assert.equal((await prisma.ticketOrder.findUnique({ where: { id: unused.id } }))?.status, "REFUNDED");
    assert.equal(
      await prisma.eventWalletLedgerEntry.count({ where: { eventId, type: "TICKET_REFUND_DEBIT" } }),
      1
    );
  });
});
