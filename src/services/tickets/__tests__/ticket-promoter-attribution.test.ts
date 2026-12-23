/**
 * A ticket order stores the supplied promo code, or the literal direct when
 * no code is supplied. The order row has no commission, fee, or payout field.
 *
 * DATABASE_URL=file:/tmp/ticket-promoter.db \
 *   npx tsx --test --test-concurrency=1 src/services/tickets/__tests__/ticket-promoter-attribution.test.ts
 */
import "@/lib/testing/isolated-sqlite/marks/ticket-promoter";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ticketService } from "@/services/tickets/ticket.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-promoter.db");

const stamp = randomUUID();
const organizerId = `promoter-org-${stamp}`;
const suppliedCode = "RADIO";

const commissionFields = ["commission", "commissionRate", "commissionPercent", "fee", "payout"] as const;

describe("ticket order promoter attribution", { concurrency: 1 }, () => {
  let eventId = "";

  after(async () => {
    if (eventId) {
      await prisma.ticketPromoRedemption.deleteMany({ where: { eventId } });
      await prisma.ticketPromo.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("stores the supplied promo code, or direct when no code is supplied, with no commission field", async () => {
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-promoter.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    await prisma.user.create({
      data: { id: organizerId, name: "Promoter Organizer", updatedAt: new Date() },
    });
    const event = await prisma.event.create({
      data: {
        slug: `promoter-${stamp}`,
        title: "Promoter Attribution",
        eventType: "CONCERT",
        hostName: "Promoter Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;

    const ticket = await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "Promoter Admission",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity: 4,
        maxQuantity: 4,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    await prisma.ticketPromo.create({
      data: {
        eventId: event.id,
        code: suppliedCode,
        discountPercent: 0,
      },
    });

    const listedPrice = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      select: { price: true },
    });

    const coded = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Coded Buyer",
      quantity: 1,
      promoCode: suppliedCode,
    });
    const direct = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Direct Buyer",
      quantity: 1,
    });

    const stored = await prisma.ticketOrder.findMany({
      where: { ticketId: ticket.id },
      select: { buyerName: true, promoCode: true, totalAmount: true },
    });
    const byBuyer = new Map(stored.map((row) => [row.buyerName, row]));
    const codedRow = byBuyer.get("Coded Buyer");
    const directRow = byBuyer.get("Direct Buyer");
    assert.ok(codedRow);
    assert.ok(directRow);
    assert.equal(codedRow.promoCode, suppliedCode);
    assert.equal(coded.order.promoCode, suppliedCode);
    assert.equal(directRow.promoCode, "direct");
    assert.equal(direct.order.promoCode, "direct");
    assert.equal(Number(codedRow.totalAmount), Number(listedPrice.price));
    assert.equal(Number(directRow.totalAmount), Number(listedPrice.price));

    const columns = await prisma.$queryRawUnsafe<Array<{ name: string }>>("PRAGMA table_info(ticket_orders)");
    const columnNames = new Set(columns.map((column) => column.name));
    for (const field of commissionFields) {
      assert.equal(columnNames.has(field), false, field);
      assert.equal(field in coded.order, false);
      assert.equal(field in direct.order, false);
    }
  });
});
