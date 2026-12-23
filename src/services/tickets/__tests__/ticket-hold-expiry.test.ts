/**
 * An unpaid reservation that is past the hold TTL must leave sold inventory.
 * A reservation still inside the TTL must keep counting. Expiry must not pay
 * the order or post a ledger line.
 *
 * DATABASE_URL=file:/tmp/ticket-hold-expiry.db \
 *   npx tsx --test --test-concurrency=1 src/services/tickets/__tests__/ticket-hold-expiry.test.ts
 */
import "@/lib/testing/isolated-sqlite/marks/ticket-hold-expiry";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ticketReservationTtlMs } from "@/lib/tickets/lifecycle";
import { ticketService } from "@/services/tickets/ticket.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-hold-expiry.db");

const stamp = randomUUID();
const organizerId = `hold-org-${stamp}`;

async function claimedSold(ticketId: string) {
  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: { soldCount: true },
  });
  const pending = await prisma.ticketOrder.aggregate({
    where: { ticketId, status: "PENDING" },
    _sum: { quantity: true },
  });
  const pendingQty = Number(pending._sum.quantity ?? 0);
  return { soldCount: ticket.soldCount, pendingQty, claimed: ticket.soldCount + pendingQty };
}

describe("unpaid ticket reservation expiry", { concurrency: 1 }, () => {
  let eventId = "";
  let ticketId = "";

  after(async () => {
    if (eventId) {
      await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("releases an expired unpaid hold and keeps a still-valid hold in the sold count", async () => {
    const now = new Date();
    const ttlMs = ticketReservationTtlMs();
    await prisma.user.create({ data: { id: organizerId, name: "Hold Organizer", updatedAt: now } });
    const event = await prisma.event.create({
      data: {
        slug: `hold-expiry-${stamp}`,
        title: "Hold Expiry",
        eventType: "CONCERT",
        hostName: "Hold Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;
    const ticket = await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "General",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity: 2,
        maxQuantity: 2,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    ticketId = ticket.id;

    const stalePurchase = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Expired Hold",
      quantity: 1,
    });
    const livePurchase = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Live Hold",
      quantity: 1,
    });
    assert.equal(stalePurchase.requiresPayment, true);
    assert.equal(livePurchase.requiresPayment, true);
    assert.equal(stalePurchase.order.status, "PENDING");
    assert.equal(livePurchase.order.status, "PENDING");
    const staleId = stalePurchase.order.id;
    const liveId = livePurchase.order.id;

    await prisma.ticketOrder.update({
      where: { id: staleId },
      data: { createdAt: new Date(now.getTime() - ttlMs - 1000) },
    });
    await prisma.ticketOrder.update({
      where: { id: liveId },
      data: { createdAt: new Date(now.getTime() - ttlMs + 1000) },
    });

    const before = await claimedSold(ticket.id);
    assert.equal(before.soldCount, 0);
    assert.equal(before.pendingQty, 2);
    assert.equal(before.claimed, 2);
    const ledgerBefore = await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } });
    assert.equal(ledgerBefore, 0);

    const expiredCount = await ticketService.expireStalePendingOrders(now);
    assert.equal(expiredCount, 1);

    const stale = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: staleId },
      select: { status: true, quantity: true },
    });
    const live = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: liveId },
      select: { status: true, quantity: true },
    });
    assert.equal(stale.status, "EXPIRED");
    assert.equal(live.status, "PENDING");
    const afterExpiry = await claimedSold(ticket.id);
    assert.equal(afterExpiry.soldCount, 0);
    assert.equal(afterExpiry.pendingQty, live.quantity);
    assert.equal(afterExpiry.claimed, live.quantity);
    assert.equal(await prisma.ticketOrder.count({ where: { ticketId: ticket.id, status: "PAID" } }), 0);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), ledgerBefore);

    await assert.rejects(() => ticketService.confirmPurchase(staleId), /expired|no longer be confirmed/i);
    const staleAfterConfirm = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: staleId },
      select: { status: true },
    });
    assert.equal(staleAfterConfirm.status, "EXPIRED");
    assert.equal(await prisma.ticketOrder.count({ where: { ticketId: ticket.id, status: "PAID" } }), 0);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal((await claimedSold(ticket.id)).claimed, live.quantity);

    const released = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Next Hold",
      quantity: 1,
    });
    assert.equal(released.requiresPayment, true);
    assert.equal(released.order.status, "PENDING");
    const afterRelease = await claimedSold(ticket.id);
    assert.equal(afterRelease.soldCount, 0);
    assert.equal(afterRelease.claimed, live.quantity + released.order.quantity);
    assert.equal(await prisma.ticketOrder.count({ where: { ticketId: ticket.id, status: "PAID" } }), 0);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);

    await assert.rejects(
      () =>
        ticketService.purchaseTicket({
          ticketId: ticket.id,
          buyerName: "Overflow Hold",
          quantity: 1,
        }),
      /Not enough tickets available/
    );
    const stillLive = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: liveId },
      select: { status: true },
    });
    const stillStale = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: staleId },
      select: { status: true },
    });
    assert.equal(stillLive.status, "PENDING");
    assert.equal(stillStale.status, "EXPIRED");
    const occupied = await claimedSold(ticket.id);
    assert.equal(occupied.soldCount, 0);
    assert.equal(occupied.pendingQty, 2);
    assert.equal(occupied.claimed, 2);
    assert.equal(await prisma.ticketOrder.count({ where: { ticketId: ticket.id, status: "PAID" } }), 0);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(await prisma.payment.count({ where: { ticketOrder: { eventId: event.id } } }), 0);
  });
});
