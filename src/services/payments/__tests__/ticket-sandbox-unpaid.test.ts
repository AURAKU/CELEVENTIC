/**
 * A paid purchase stays PENDING with no ledger line until confirmPurchase.
 * This file calls purchaseTicket only. It does not confirm the order or
 * contact a live provider.
 *
 * DATABASE_URL=file:/tmp/ticket-sandbox-checkout.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-sandbox-unpaid.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { livePaymentNetworkRefusal } from "@/lib/payments/live-charge-guard";
import { sandboxTicketCheckoutAllowed } from "@/lib/payments/ticket-sandbox";
import { ticketService } from "@/services/tickets/ticket.service";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes("/tmp/ticket-sandbox-checkout.db")) {
  throw new Error("Refusing to run outside /tmp/ticket-sandbox-checkout.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

const stamp = randomUUID();
const organizerId = `sandbox-unpaid-org-${stamp}`;

describe("paid sandbox checkout stays unpaid", { concurrency: 1 }, () => {
  let eventId = "";

  after(async () => {
    if (eventId) {
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
      await prisma.walletTransaction.deleteMany({ where: { eventId } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("leaves a paid order PENDING with no ledger line and does not open a live charge", async () => {
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-sandbox-checkout.db"));
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    await prisma.user.create({
      data: { id: organizerId, name: "Sandbox Organizer", updatedAt: new Date() },
    });
    const event = await prisma.event.create({
      data: {
        slug: `sandbox-unpaid-${stamp}`,
        title: "Sandbox Unpaid Checkout",
        eventType: "CONCERT",
        hostName: "Sandbox Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;
    const ticket = await prisma.ticket.create({
      data: {
        eventId: event.id,
        name: "Sandbox Admission",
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
    const listed = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      select: { price: true },
    });

    const purchased = await ticketService.purchaseTicket({
      ticketId: ticket.id,
      buyerName: "Sandbox Buyer",
      quantity: 1,
    });

    const stored = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: purchased.order.id },
      select: { status: true, totalAmount: true, quantity: true },
    });
    const sold = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      select: { soldCount: true },
    });
    assert.equal(purchased.requiresPayment, true);
    assert.equal(purchased.order.status, "PENDING");
    assert.equal(purchased.credentials.length, 0);
    assert.equal(stored.status, "PENDING");
    assert.equal(stored.quantity, 1);
    assert.equal(Number(stored.totalAmount), Number(listed.price));
    assert.equal(sold.soldCount, 0);
    assert.equal(await prisma.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(await prisma.walletTransaction.count({ where: { eventId: event.id } }), 0);
    assert.equal(await prisma.payment.count({ where: { ticketOrderId: purchased.order.id } }), 0);
    assert.equal(await prisma.qrCode.count({ where: { eventId: event.id } }), 0);

    assert.equal(sandboxTicketCheckoutAllowed(), true);
    assert.match(livePaymentNetworkRefusal() ?? "", /cannot open a live payment/);

    const sandboxOff: Record<string, string | undefined> = {
      CELEVENTIC_PAYMENT_ENV: "production",
      DATABASE_URL: "file:/tmp/ticket-sandbox-checkout.db",
      NEXTAUTH_URL: "https://www.celeventic.com",
      NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
    };
    assert.match(livePaymentNetworkRefusal(sandboxOff) ?? "", /local copy/);
  });
});
