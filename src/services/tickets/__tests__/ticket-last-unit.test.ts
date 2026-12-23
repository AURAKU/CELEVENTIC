/**
 * Two overlapping purchases of the last remaining unit must not both succeed.
 * Sold count plus pending quantity stays within maxQuantity.
 *
 * DATABASE_URL=file:/tmp/ticket-last-unit.db \
 *   npx tsx --test --test-concurrency=1 src/services/tickets/__tests__/ticket-last-unit.test.ts
 */
import "@/lib/testing/isolated-sqlite/marks/ticket-last-unit";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ticketService } from "@/services/tickets/ticket.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-last-unit.db");

const stamp = randomUUID();
const organizerId = `last-unit-org-${stamp}`;
const capacity = 1;

function publicFailure(reason: unknown): string {
  const raw = reason instanceof Error ? reason.message : "purchase rejected";
  return raw
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, "[email]")
    .replace(/[A-Za-z0-9_-]{20,}/g, "[token]")
    .slice(0, 180);
}

async function claimedInventory(ticketId: string) {
  const ticket = await prisma.ticket.findUniqueOrThrow({
    where: { id: ticketId },
    select: { soldCount: true, maxQuantity: true },
  });
  const pending = await prisma.ticketOrder.aggregate({
    where: { ticketId, status: "PENDING" },
    _sum: { quantity: true },
  });
  const pendingQty = Number(pending._sum.quantity ?? 0);
  return {
    soldCount: ticket.soldCount,
    pendingQty,
    claimed: ticket.soldCount + pendingQty,
    maxQuantity: ticket.maxQuantity,
  };
}

describe("last ticket unit admission", { concurrency: 1 }, () => {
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

  it("accepts one overlapping purchase of the last unit and rejects the other", async () => {
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-last-unit.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    await prisma.user.create({
      data: { id: organizerId, name: "Last Unit Organizer", updatedAt: new Date() },
    });
    const event = await prisma.event.create({
      data: {
        slug: `last-unit-${stamp}`,
        title: "Last Unit",
        eventType: "CONCERT",
        hostName: "Last Unit Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;

    const ticket = await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "Last Unit",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity: capacity,
        maxQuantity: capacity,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });

    const before = await claimedInventory(ticket.id);
    assert.equal(before.soldCount, 0);
    assert.equal(before.pendingQty, 0);
    assert.equal(before.maxQuantity, capacity);

    const attempts = await Promise.allSettled([
      ticketService.purchaseTicket({
        ticketId: ticket.id,
        buyerName: "Last Unit A",
        quantity: 1,
      }),
      ticketService.purchaseTicket({
        ticketId: ticket.id,
        buyerName: "Last Unit B",
        quantity: 1,
      }),
    ]);

    const accepted = attempts.filter((attempt) => attempt.status === "fulfilled");
    const rejected = attempts.filter((attempt) => attempt.status === "rejected");
    assert.equal(
      accepted.length,
      1,
      `expected one accepted purchase, got ${accepted.length} accepted and ${rejected.length} rejected (${rejected
        .map((attempt) => publicFailure(attempt.reason))
        .join("; ")})`
    );
    assert.equal(rejected.length, 1);
    const reason = rejected[0]?.status === "rejected" ? rejected[0].reason : undefined;
    assert.match(publicFailure(reason), /Not enough tickets available/);

    const after = await claimedInventory(ticket.id);
    assert.equal(after.maxQuantity, capacity);
    assert.ok(after.claimed <= capacity);
    assert.equal(after.claimed, capacity);
    assert.equal(after.soldCount + after.pendingQty, after.claimed);
    assert.equal(await prisma.ticketOrder.count({ where: { ticketId: ticket.id, status: "PENDING" } }), 1);
    assert.equal(await prisma.ticketOrder.count({ where: { ticketId: ticket.id, status: "PAID" } }), 0);
  });
});
