/**
 * A pending paid sandbox order is cancelled when settlement uses the existing
 * cancelled outcome. That path marks the order cancelled and the checkout
 * payment failed, and it does not confirm the order, so it must not post a
 * ticket gross line, a ticket fee line, or a credential. Repeating it must
 * not add another payment row. Sold count stays unchanged and the pending
 * hold is released. Live charges stay refused on this local database.
 *
 * DATABASE_URL=file:/tmp/ticket-settlement-cancelled.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-settlement-cancelled.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes("/tmp/ticket-settlement-cancelled.db") ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-settlement-cancelled.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";
process.env.REDIS_URL = "";

const stamp = randomUUID();
const organizerId = `settlement-cancelled-org-${stamp}`;
const quantity = 1;

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma | undefined;

describe("cancelled sandbox settlement", { concurrency: 1 }, () => {
  const eventIds: string[] = [];

  after(async () => {
    if (!prisma) return;
    for (const eventId of eventIds) {
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.eventWalletLedgerEntry.deleteMany({ where: { eventId } });
      await prisma.eventWalletAccount.deleteMany({ where: { eventId } });
      await prisma.walletTransaction.deleteMany({ where: { eventId } });
      await prisma.wallet.deleteMany({ where: { eventId } });
      await prisma.paymentLog.deleteMany({ where: { payment: { ticketOrder: { eventId } } } });
      await prisma.payment.deleteMany({ where: { ticketOrder: { eventId } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("keeps a cancelled sandbox settlement unpaid with no ledger line and no credential", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );
    const { livePaymentNetworkRefusal } = await import("@/lib/payments/live-charge-guard");

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-settlement-cancelled.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Cancelled Settlement Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `settlement-cancelled-${stamp}`,
        title: "Cancelled Sandbox Settlement",
        eventType: "CONCERT",
        hostName: "Cancelled Settlement Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventIds.push(event.id);
    const created = await db.ticket.create({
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

    const purchased = await ticketService.purchaseTicket({
      ticketId: created.id,
      buyerName: "Sandbox Buyer",
      quantity,
    });
    const orderId = purchased.order.id;
    const retrievalKey = purchased.retrievalKey;
    assert.equal(purchased.requiresPayment, true);
    assert.equal(purchased.order.status, "PENDING");
    assert.equal(purchased.credentials.length, 0);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), 0);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 0);

    const pendingOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, quantity: true, totalAmount: true, currency: true },
    });
    assert.equal(pendingOrder.status, "PENDING");
    assert.equal(pendingOrder.quantity, quantity);
    const heldBefore = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(heldBefore.soldCount, 0);

    if (!retrievalKey) throw new Error("Sandbox settlement session was not issued");
    const started = await initializeSandboxTicketPayment({
      ticketOrderId: orderId,
      retrievalKey,
    });
    if (!started.settlementToken) throw new Error("Sandbox settlement session was not issued");
    assert.equal(started.alreadySettled, false);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);
    const pendingPayment = await db.payment.findUniqueOrThrow({
      where: { reference: started.reference },
      select: { status: true, amount: true, currency: true },
    });
    assert.equal(pendingPayment.status, "PENDING");
    assert.equal(Number(pendingPayment.amount), Number(pendingOrder.totalAmount));
    assert.equal(pendingPayment.currency, pendingOrder.currency);
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "PENDING"
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      0
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      0
    );
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), 0);

    const receipt = await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "cancelled",
    });
    assert.equal(receipt.orderStatus, "CANCELLED");
    assert.equal(receipt.paymentStatus, "FAILED");
    assert.equal(receipt.issuedCount, 0);
    assert.equal(receipt.amount, Number(pendingOrder.totalAmount));
    assert.equal(receipt.currency, pendingOrder.currency);
    assert.equal(receipt.providerContacted, false);
    assert.equal(receipt.environment, "sandbox");

    const cancelledOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, quantity: true },
    });
    assert.equal(cancelledOrder.status, "CANCELLED");
    assert.notEqual(String(cancelledOrder.status), "PAID");
    const payment = await db.payment.findUniqueOrThrow({
      where: { reference: started.reference },
      select: { status: true },
    });
    assert.equal(payment.status, "FAILED");
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);

    const ledgerCount = await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } });
    const grossCount = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" },
    });
    const feeCount = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" },
    });
    const credentialCount = await db.qrCode.count({ where: { eventId: event.id } });
    const issuedLogs = await db.eventActivityLog.count({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
    });
    assert.equal(ledgerCount, 0);
    assert.equal(grossCount, 0);
    assert.equal(feeCount, 0);
    assert.equal(credentialCount, 0);
    assert.equal(issuedLogs, 0);

    const stock = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    const pending = await db.ticketOrder.aggregate({
      where: { ticketId: created.id, status: "PENDING" },
      _sum: { quantity: true },
    });
    const pendingQty = Number(pending._sum.quantity ?? 0);
    assert.equal(stock.soldCount, heldBefore.soldCount);
    assert.equal(stock.soldCount, 0);
    assert.equal(pendingQty, 0);
    assert.equal(stock.maxQuantity != null && stock.soldCount + pendingQty <= stock.maxQuantity, true);

    const paymentsBeforeRetry = await db.payment.count({ where: { ticketOrderId: orderId } });
    await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "cancelled",
    });

    const ledgerAfter = await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } });
    const grossAfter = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" },
    });
    const feeAfter = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" },
    });
    const credentialsAfter = await db.qrCode.count({ where: { eventId: event.id } });
    const issuedAfter = await db.eventActivityLog.count({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
    });
    const paymentsAfter = await db.payment.count({ where: { ticketOrderId: orderId } });
    const orderAfter = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true },
    });
    const soldAfter = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true },
    });
    const pendingAfter = await db.ticketOrder.aggregate({
      where: { ticketId: created.id, status: "PENDING" },
      _sum: { quantity: true },
    });
    assert.equal(orderAfter.status, "CANCELLED");
    assert.equal(ledgerAfter, ledgerCount);
    assert.equal(grossAfter, grossCount);
    assert.equal(feeAfter, feeCount);
    assert.equal(credentialsAfter, credentialCount);
    assert.equal(issuedAfter, issuedLogs);
    assert.equal(paymentsAfter, paymentsBeforeRetry);
    assert.equal(paymentsAfter, 1);
    assert.equal(soldAfter.soldCount, stock.soldCount);
    assert.equal(Number(pendingAfter._sum.quantity ?? 0), 0);
    assert.equal(
      (await db.payment.findUniqueOrThrow({ where: { reference: started.reference }, select: { status: true } }))
        .status,
      "FAILED"
    );

    const refusal = livePaymentNetworkRefusal({
      CELEVENTIC_PAYMENT_ENV: "production",
      DATABASE_URL,
      NEXTAUTH_URL: "https://www.celeventic.com",
      NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
    });
    assert.match(refusal ?? "", /local copy/);
  });
});
