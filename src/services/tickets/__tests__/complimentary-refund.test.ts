/**
 * A complimentary ticket has no payment. Refunding it restores inventory once
 * and does not create a provider refund or a ledger entry.
 *
 * DATABASE_URL=file:/tmp/ticket-http.db \
 *   npx tsx --test src/services/tickets/__tests__/complimentary-refund.test.ts
 */
import "@/lib/testing/isolated-sqlite/marks/ticket-http";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { after, describe, it } from "node:test";
import { PrismaClient } from "@prisma/client";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

process.env.CELEVENTIC_APP_ENV = "production";
process.env.NEXT_PUBLIC_APP_URL = "https://www.celeventic.com";
process.env.NEXTAUTH_URL = "https://www.celeventic.com";
process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-http.db");

const prisma = new PrismaClient();
const run = crypto.randomBytes(4).toString("hex");

describe("complimentary ticket refund", { concurrency: 1 }, () => {
  let organizerId = "";
  let strangerId = "";
  let eventId = "";

  after(async () => {
    if (eventId) {
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
      await prisma.walletTransaction.deleteMany({ where: { eventId } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.auditLog.deleteMany({ where: { userId: { in: [organizerId, strangerId] } } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [organizerId, strangerId] } } });
    const { prisma: appPrisma } = await import("@/lib/prisma");
    await appPrisma.$disconnect();
    await prisma.$disconnect();
  });

  it("restores inventory once and leaves no provider or ledger obligation", async () => {
    const organizer = await prisma.user.create({
      data: { name: "Comp Organizer", email: `comp-org-${run}@example.test`, role: "ORGANIZER" },
    });
    const stranger = await prisma.user.create({
      data: { name: "Comp Stranger", email: `comp-stranger-${run}@example.test`, role: "ORGANIZER" },
    });
    organizerId = organizer.id;
    strangerId = stranger.id;
    const event = await prisma.event.create({
      data: {
        slug: `comp-${run}`,
        title: `Complimentary ${run}`,
        eventType: "CORPORATE_EVENT",
        hostName: "Comp Organizer",
        status: "PUBLISHED",
        organizerId,
        startDate: new Date("2026-12-20T18:00:00.000Z"),
      },
    });
    eventId = event.id;
    const ticket = await prisma.ticket.create({
      data: {
        eventId,
        name: "Guest",
        price: 0,
        currency: "GHS",
        maxQuantity: 4,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });

    const { EventPermissionError, requireEventPermission } = await import("@/lib/workspace/event-access");
    const { EventPermissionKey } = await import("@/lib/workspace/permission-keys");
    await requireEventPermission(eventId, organizerId, "ORGANIZER", EventPermissionKey.MANAGE_TICKETS);
    await assert.rejects(
      () => requireEventPermission(eventId, strangerId, "ORGANIZER", EventPermissionKey.MANAGE_TICKETS),
      EventPermissionError
    );

    const { ticketService } = await import("@/services/tickets/ticket.service");
    const first = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      quantity: 1,
      buyerName: "Ama Mensah",
      buyerEmail: `comp-buyer-${run}@example.test`,
    });
    assert.equal(first.requiresPayment, false);
    assert.equal(first.order.status, "PAID");
    assert.equal((await prisma.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 1);
    assert.equal(await prisma.payment.count({ where: { ticketOrderId: first.order.id } }), 0);

    const qr = await prisma.qrCode.findFirst({ where: { ticketId: ticket.id } });
    assert.ok(qr);
    const { qrRoutingService } = await import("@/services/qr/qr-routing.service");
    const scan = await qrRoutingService.resolveScan(qr.token);
    assert.equal(scan.action, "redirect");
    assert.equal(scan.url, `https://www.celeventic.com/admission/${qr.token}`);

    const before = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    const refunded = await ticketService.refundOrder(first.order.id);
    assert.equal(refunded.status, "REFUNDED");
    const after = await prisma.ticket.findUniqueOrThrow({ where: { id: ticket.id } });
    assert.equal(after.soldCount, before.soldCount - 1);
    assert.equal(await prisma.payment.count({ where: { ticketOrderId: first.order.id } }), 0);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId } }), 0);
    assert.equal(await prisma.walletTransaction.count({ where: { eventId } }), 0);

    await assert.rejects(() => ticketService.refundOrder(first.order.id), /refunded/i);
    assert.equal((await prisma.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 0);

    const second = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      quantity: 1,
      buyerName: "Kojo Mensah",
    });
    const results = await Promise.allSettled([
      ticketService.refundOrder(second.order.id),
      ticketService.refundOrder(second.order.id),
    ]);
    assert.equal(results.filter((item) => item.status === "fulfilled").length, 1);
    assert.equal((await prisma.ticket.findUnique({ where: { id: ticket.id } }))?.soldCount, 0);
    assert.equal((await prisma.ticketOrder.findUnique({ where: { id: second.order.id } }))?.status, "REFUNDED");

    const stats = await ticketService.getEventStats(eventId);
    assert.equal(stats.paidOrders, 0);
    assert.equal(stats.pendingOrders, 0);
    assert.equal(stats.totalSold, 0);
    assert.equal(stats.revenueGhs, 0);
  });
});
