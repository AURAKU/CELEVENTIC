/**
 * A purchase before salesStartAt or after salesEndAt must be rejected.
 * Sold count and pending quantity stay unchanged. No paid order and no ledger line.
 *
 * DATABASE_URL=file:/tmp/ticket-sales-window.db \
 *   npx tsx --test --test-concurrency=1 src/services/tickets/__tests__/ticket-sales-window.test.ts
 */
import "@/lib/testing/isolated-sqlite/marks/ticket-sales-window";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ticketService } from "@/services/tickets/ticket.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-sales-window.db");

const stamp = randomUUID();
const organizerId = `window-org-${stamp}`;
const hourMs = 60 * 60 * 1000;

async function inventory(ticketId: string) {
  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: { soldCount: true },
  });
  const pending = await prisma.ticketOrder.aggregate({
    where: { ticketId, status: "PENDING" },
    _sum: { quantity: true },
  });
  return {
    soldCount: ticket.soldCount,
    pendingQty: Number(pending._sum.quantity ?? 0),
  };
}

describe("ticket purchase sales window", { concurrency: 1 }, () => {
  let eventId = "";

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

  it("rejects a purchase before sales start and after sales end without claiming inventory", async () => {
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-sales-window.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    const now = Date.now();
    await prisma.user.create({
      data: { id: organizerId, name: "Window Organizer", updatedAt: new Date(now) },
    });
    const event = await prisma.event.create({
      data: {
        slug: `sales-window-${stamp}`,
        title: "Sales Window",
        eventType: "CONCERT",
        hostName: "Window Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;

    const beforeStart = await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "Before Start",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity: 2,
        maxQuantity: 2,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
        salesStartAt: new Date(now + 24 * hourMs),
        salesEndAt: new Date(now + 48 * hourMs),
      },
    });
    const afterEnd = await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "After End",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity: 2,
        maxQuantity: 2,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
        salesStartAt: new Date(now - 48 * hourMs),
        salesEndAt: new Date(now - hourMs),
      },
    });

    const beforeStartInventory = await inventory(beforeStart.id);
    const afterEndInventory = await inventory(afterEnd.id);
    const paidBefore = await prisma.ticketOrder.count({
      where: { eventId: event.id, status: "PAID" },
    });
    const ledgerBefore = await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } });
    assert.equal(beforeStartInventory.soldCount, 0);
    assert.equal(beforeStartInventory.pendingQty, 0);
    assert.equal(afterEndInventory.soldCount, 0);
    assert.equal(afterEndInventory.pendingQty, 0);
    assert.equal(paidBefore, 0);
    assert.equal(ledgerBefore, 0);

    await assert.rejects(
      () =>
        ticketService.purchaseTicket({
          ticketId: beforeStart.id,
          buyerName: "Before Start",
          quantity: 1,
        }),
      /Sales have not started/
    );
    await assert.rejects(
      () =>
        ticketService.purchaseTicket({
          ticketId: afterEnd.id,
          buyerName: "After End",
          quantity: 1,
        }),
      /Sales have ended/
    );

    const beforeStartAfter = await inventory(beforeStart.id);
    const afterEndAfter = await inventory(afterEnd.id);
    assert.equal(beforeStartAfter.soldCount, beforeStartInventory.soldCount);
    assert.equal(beforeStartAfter.pendingQty, beforeStartInventory.pendingQty);
    assert.equal(afterEndAfter.soldCount, afterEndInventory.soldCount);
    assert.equal(afterEndAfter.pendingQty, afterEndInventory.pendingQty);
    assert.equal(await prisma.ticketOrder.count({ where: { eventId: event.id } }), 0);
    assert.equal(await prisma.ticketOrder.count({ where: { eventId: event.id, status: "PAID" } }), paidBefore);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), ledgerBefore);
    assert.equal(await prisma.payment.count({ where: { ticketOrder: { eventId: event.id } } }), 0);
  });
});
