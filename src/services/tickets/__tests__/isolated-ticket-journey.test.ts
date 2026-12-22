import "@/lib/testing/isolated-sqlite/marks/ticket-journey";
import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

/**
 * Ticket purchase, reservation, admission link, refund, and organizer read.
 * Sandbox only: confirmPurchase stands in for a provider webhook and does not
 * call Paystack or Hubtel. Requires file:/tmp/ticket-journey.db.
 */

process.env.CELEVENTIC_APP_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
process.env.NEXTAUTH_URL = "https://www.celeventic.com";
process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
delete process.env.RESEND_API_KEY;

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-journey.db");

const RUN = randomUUID().slice(0, 8);

type Prisma = (typeof import("../../../lib/prisma"))["prisma"];
let prisma: Prisma;
let organizerId = "";
let buyerId = "";
let eventId = "";

async function loadPrisma(): Promise<Prisma> {
  if (!prisma) ({ prisma } = await import("../../../lib/prisma"));
  return prisma;
}

before(async () => {
  assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-journey.db");
  const db = await loadPrisma();
  const organizer = await db.user.create({ data: { name: `Ticket Host ${RUN}` } });
  const buyer = await db.user.create({ data: { name: `Ticket Buyer ${RUN}` } });
  organizerId = organizer.id;
  buyerId = buyer.id;
  const event = await db.event.create({
    data: {
      slug: `ticket-journey-${RUN}`,
      title: `Ticket Journey ${RUN}`,
      eventType: "CONCERT",
      hostName: "Ticket Host",
      startDate: new Date(Date.now() + 14 * 24 * 60 * 60_000),
      status: "PUBLISHED",
      organizerId,
    },
  });
  eventId = event.id;
});

after(async () => {
  const db = await loadPrisma();
  if (eventId) {
    await db.qrCode.deleteMany({ where: { eventId } }).catch(() => {});
    await db.ticketOrder.deleteMany({ where: { eventId } }).catch(() => {});
    await db.ticket.deleteMany({ where: { eventId } }).catch(() => {});
    await db.event.deleteMany({ where: { id: eventId } }).catch(() => {});
  }
  await db.notification.deleteMany({ where: { userId: { in: [organizerId, buyerId] } } }).catch(() => {});
  await db.auditLog.deleteMany({ where: { userId: { in: [organizerId, buyerId] } } }).catch(() => {});
  await db.user.deleteMany({ where: { id: { in: [organizerId, buyerId] } } }).catch(() => {});
  await db.$disconnect();
});

describe("isolated ticket journey", () => {
  it("reserves a paid ticket, admits after sandbox confirm, and refunds without a provider", async () => {
    const db = await loadPrisma();
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { qrRoutingService } = await import("@/services/qr/qr-routing.service");

    const ticket = await db.ticket.create({
      data: {
        eventId,
        name: "Garden",
        price: "25.00",
        currency: "GHS",
        maxQuantity: 4,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
        maxPerOrder: 2,
      },
    });

    await assert.rejects(
      () =>
        ticketService.purchaseTicket({
          ticketId: ticket.id,
          buyerName: `Buyer ${RUN}`,
          quantity: 3,
          userId: buyerId,
        }),
      /Maximum 2/
    );

    const reserved = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: `Buyer ${RUN}`,
      quantity: 1,
      userId: buyerId,
    });
    assert.equal(reserved.requiresPayment, true);
    const orderId = reserved.order.id;
    const pending = await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId } });
    assert.equal(pending.status, "PENDING");
    assert.equal(pending.userId, buyerId);
    const held = await db.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    assert.equal(held.soldCount, 0);

    const confirmed = await ticketService.confirmPurchase(orderId);
    assert.equal(confirmed.order.status, "PAID");
    const sold = await db.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    assert.equal(sold.soldCount, 1);
    const qr = await db.qrCode.findFirst({ where: { eventId, type: "ticket" } });
    assert.ok(qr);
    const scan = await qrRoutingService.resolveScan(qr!.token);
    assert.equal(scan.action, "redirect");
    assert.equal(scan.url, `https://www.celeventic.com/admission/${qr!.token}`);

    const refunded = await ticketService.refundOrder(orderId);
    assert.equal(refunded.status, "REFUNDED");
    const restored = await db.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    assert.equal(restored.soldCount, 0);
    const payments = await db.payment.count({ where: { ticketOrderId: orderId } });
    assert.equal(payments, 0);

    const stats = await ticketService.getEventStats(eventId);
    assert.equal(stats.ticketTypes, 1);
    assert.ok(stats.totalOrders >= 1);
  });

  it("refuses a stranger cancellation and keeps the organizer summary", async () => {
    const db = await loadPrisma();
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const stranger = await db.user.create({ data: { name: `Ticket Stranger ${RUN}` } });
    const ticket = await db.ticket.create({
      data: {
        eventId,
        name: "Hold",
        price: "10.00",
        maxQuantity: 5,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const reserved = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: `Buyer ${RUN}`,
      quantity: 1,
      userId: buyerId,
    });
    await assert.rejects(
      () => ticketService.cancelOwnPendingOrder(reserved.order.id, stranger.id),
      /Order not found/
    );
    const still = await db.ticketOrder.findUniqueOrThrow({ where: { id: reserved.order.id } });
    assert.equal(still.status, "PENDING");
    const stats = await ticketService.getEventStats(eventId);
    assert.ok(stats.pendingOrders >= 1);
    await db.user.delete({ where: { id: stranger.id } });
  });
});
