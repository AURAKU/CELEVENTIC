import "@/lib/testing/isolated-sqlite/marks/ticket-cancel";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { ticketService } from "@/services/tickets/ticket.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-cancel.db");

const stamp = randomUUID();
const organizerId = `ticket-org-${stamp}`;
const buyerId = `ticket-buyer-${stamp}`;
const strangerId = `ticket-stranger-${stamp}`;

describe(
  "buyer cancellation of an unpaid ticket reservation",
  { concurrency: 1 },
  () => {
    let eventId = "";
    let ticketId = "";

    after(async () => {
      if (ticketId) {
        await prisma.ticketOrder.deleteMany({ where: { ticketId } });
        await prisma.ticket.deleteMany({ where: { id: ticketId } });
      }
      if (eventId) await prisma.event.deleteMany({ where: { id: eventId } });
      await prisma.user.deleteMany({ where: { id: { in: [organizerId, buyerId, strangerId] } } });
      await prisma.$disconnect();
    });

    it("cancels the buyer's pending reservation and refuses a paid order", async () => {
      const now = new Date();
      await prisma.user.create({ data: { id: organizerId, name: "Ticket Organizer", email: `${organizerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: buyerId, name: "Ticket Buyer", email: `${buyerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: strangerId, name: "Ticket Stranger", email: `${strangerId}@celeventic.test`, updatedAt: now } });

      const event = await prisma.event.create({
        data: {
          slug: `ticket-cancel-${stamp}`,
          title: "Reservation Night",
          eventType: "CONCERT",
          hostName: "Celeventic",
          startDate: new Date("2027-06-14T16:00:00.000Z"),
          organizerId,
        },
      });
      eventId = event.id;
      const ticket = await prisma.ticket.create({
        data: {
          eventId: event.id,
          name: "General",
          price: new Prisma.Decimal("40.00"),
          maxQuantity: 2,
          soldCount: 0,
          status: "PAID",
          inventoryState: "ON_SALE",
        },
      });
      ticketId = ticket.id;

      const pending = await prisma.ticketOrder.create({
        data: {
          eventId: event.id,
          ticketId: ticket.id,
          userId: buyerId,
          buyerName: "Ticket Buyer",
          quantity: 2,
          totalAmount: new Prisma.Decimal("80.00"),
          status: "PENDING",
        },
      });
      const paid = await prisma.ticketOrder.create({
        data: {
          eventId: event.id,
          ticketId: ticket.id,
          userId: buyerId,
          buyerName: "Ticket Buyer",
          quantity: 1,
          totalAmount: new Prisma.Decimal("40.00"),
          status: "PAID",
        },
      });

      const heldBefore = await prisma.ticketOrder.aggregate({
        where: { ticketId: ticket.id, status: "PENDING" },
        _sum: { quantity: true },
      });
      assert.equal(heldBefore._sum.quantity, 2);

      await assert.rejects(
        () => ticketService.cancelOwnPendingOrder(pending.id, strangerId),
        /Order not found/
      );
      await assert.rejects(
        () => ticketService.cancelOwnPendingOrder(paid.id, buyerId),
        /unpaid pending/
      );

      const cancelled = await ticketService.cancelOwnPendingOrder(pending.id, buyerId);
      assert.equal(cancelled.status, "CANCELLED");

      const heldAfter = await prisma.ticketOrder.aggregate({
        where: { ticketId: ticket.id, status: "PENDING" },
        _sum: { quantity: true },
      });
      assert.equal(heldAfter._sum.quantity ?? 0, 0);
      const stock = await prisma.ticket.findUnique({ where: { id: ticket.id } });
      assert.equal(stock?.soldCount, 0);
      const paidAfter = await prisma.ticketOrder.findUnique({ where: { id: paid.id } });
      assert.equal(paidAfter?.status, "PAID");
    });
  }
);
