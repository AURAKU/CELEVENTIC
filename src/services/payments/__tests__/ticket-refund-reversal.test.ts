/**
 * A paid sandbox settlement refunds through the existing ticketService.refundOrder
 * path. That call marks the order refunded, revokes the issued credentials, and
 * posts one reversing ledger pair from the stored sale lines. Repeating it must
 * not add another reversal pair or move soldCount again. Live charges stay
 * refused on this local database.
 *
 * DATABASE_URL=file:/tmp/ticket-refund-reversal.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-refund-reversal.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes("/tmp/ticket-refund-reversal.db") ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-refund-reversal.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

const stamp = randomUUID();
const organizerId = `refund-reversal-org-${stamp}`;
const quantity = 1;

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma | undefined;

function issuedCredentialIds(details: unknown): string[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const credentials = (details as { credentials?: unknown }).credentials;
  if (!Array.isArray(credentials)) return [];
  const ids: string[] = [];
  for (const item of credentials) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { qrCodeId?: unknown }).qrCodeId;
    if (typeof id === "string") ids.push(id);
  }
  return ids;
}

describe("paid sandbox refund reversal", { concurrency: 1 }, () => {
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

  it("reverses one paid sandbox settlement once and leaves a second refund with the same reversal pair", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );
    const { livePaymentNetworkRefusal } = await import("@/lib/payments/live-charge-guard");
    const { admissionBlockForOrderStatus } = await import("@/lib/tickets/lifecycle");
    const { ticketRefundFeeIdempotencyKey, ticketRefundGrossIdempotencyKey } = await import(
      "@/services/tickets/ticket-ledger.service"
    );

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-refund-reversal.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Refund Reversal Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `refund-reversal-${stamp}`,
        title: "Sandbox Refund Reversal",
        eventType: "CONCERT",
        hostName: "Refund Reversal Organizer",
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
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), 0);

    if (!retrievalKey) throw new Error("Sandbox settlement session was not issued");
    const started = await initializeSandboxTicketPayment({
      ticketOrderId: orderId,
      retrievalKey,
    });
    if (!started.settlementToken) throw new Error("Sandbox settlement session was not issued");
    assert.equal(started.alreadySettled, false);

    const receipt = await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "paid",
    });
    assert.equal(receipt.orderStatus, "PAID");
    assert.equal(receipt.paymentStatus, "SUCCESSFUL");
    assert.equal(receipt.issuedCount, quantity);
    assert.equal(receipt.providerContacted, false);

    const paidOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, quantity: true },
    });
    assert.equal(paidOrder.status, "PAID");
    assert.equal(paidOrder.quantity, quantity);
    const soldBefore = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(soldBefore.soldCount, paidOrder.quantity);
    assert.equal(soldBefore.maxQuantity != null && soldBefore.soldCount <= soldBefore.maxQuantity, true);

    const payment = await db.payment.findUniqueOrThrow({
      where: { reference: started.reference },
      select: { id: true, status: true },
    });
    assert.equal(payment.status, "SUCCESSFUL");
    const grossKey = `ticket_gross:payment:${payment.id}`;
    const feeKey = `ticket_fee:payment:${payment.id}`;
    const gross = await db.eventWalletLedgerEntry.findUnique({
      where: { idempotencyKey: grossKey },
      select: { amountMinor: true, type: true },
    });
    const fee = await db.eventWalletLedgerEntry.findUnique({
      where: { idempotencyKey: feeKey },
      select: { amountMinor: true, type: true },
    });
    assert.ok(gross);
    assert.equal(gross.type, "TICKET_GROSS_CREDIT");
    assert.ok(fee);
    assert.equal(fee.type, "TICKET_COMMISSION_DEBIT");
    assert.equal(fee.amountMinor < 0, true);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      1
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );

    const issued = await db.eventActivityLog.findFirst({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const credentialIds = issuedCredentialIds(issued?.details);
    assert.equal(credentialIds.length, paidOrder.quantity);
    assert.equal(new Set(credentialIds).size, paidOrder.quantity);
    const activeBefore = await db.qrCode.findMany({
      where: { id: { in: credentialIds }, eventId: event.id, isRevoked: false },
      select: { id: true },
    });
    assert.equal(activeBefore.length, paidOrder.quantity);

    const refunded = await ticketService.refundOrder(orderId);
    assert.equal(refunded.status, "REFUNDED");
    assert.equal(admissionBlockForOrderStatus(refunded.status)?.status, "refunded");
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "REFUNDED"
    );

    const revoked = await db.qrCode.findMany({
      where: { id: { in: credentialIds }, eventId: event.id },
      select: { id: true, isRevoked: true },
    });
    assert.equal(revoked.length, paidOrder.quantity);
    assert.equal(revoked.every((row) => row.isRevoked), true);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id, isRevoked: false } }), 0);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id } }), paidOrder.quantity);

    const refundGrossKey = ticketRefundGrossIdempotencyKey(orderId);
    const refundFeeKey = ticketRefundFeeIdempotencyKey(orderId);
    const refundGross = await db.eventWalletLedgerEntry.findUnique({
      where: { idempotencyKey: refundGrossKey },
      select: { amountMinor: true, type: true, eventId: true },
    });
    const refundFee = await db.eventWalletLedgerEntry.findUnique({
      where: { idempotencyKey: refundFeeKey },
      select: { amountMinor: true, type: true, eventId: true },
    });
    assert.ok(refundGross);
    assert.equal(refundGross.type, "TICKET_REFUND_DEBIT");
    assert.equal(refundGross.eventId, event.id);
    assert.equal(refundGross.amountMinor, -gross.amountMinor);
    assert.ok(refundFee);
    assert.equal(refundFee.type, "TICKET_COMMISSION_REVERSAL");
    assert.equal(refundFee.eventId, event.id);
    assert.equal(refundFee.amountMinor, -fee.amountMinor);

    const reversalGrossCount = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_REFUND_DEBIT" },
    });
    const reversalFeeCount = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_REVERSAL" },
    });
    assert.equal(reversalGrossCount, 1);
    assert.equal(reversalFeeCount, 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: refundGrossKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: refundFeeKey } }), 1);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      1
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );

    const sold = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(sold.soldCount, soldBefore.soldCount - paidOrder.quantity);
    assert.equal(sold.soldCount >= 0, true);
    assert.equal(sold.maxQuantity != null && sold.soldCount <= sold.maxQuantity, true);

    await assert.rejects(() => ticketService.refundOrder(orderId), /refunded/i);

    const reversalGrossAfter = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_REFUND_DEBIT" },
    });
    const reversalFeeAfter = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_REVERSAL" },
    });
    const soldAfter = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(reversalGrossAfter, reversalGrossCount);
    assert.equal(reversalFeeAfter, reversalFeeCount);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: refundGrossKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: refundFeeKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 4);
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "REFUNDED"
    );
    assert.equal(soldAfter.soldCount, sold.soldCount);
    assert.equal(soldAfter.soldCount >= 0, true);
    assert.equal(soldAfter.maxQuantity != null && soldAfter.soldCount <= soldAfter.maxQuantity, true);
    assert.equal(
      await db.qrCode.count({ where: { id: { in: credentialIds }, eventId: event.id, isRevoked: true } }),
      paidOrder.quantity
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
