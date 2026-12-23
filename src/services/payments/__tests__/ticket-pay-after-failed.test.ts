/**
 * A pending paid order whose sandbox checkout already failed can be paid once
 * through the existing initializeSandboxTicketPayment session. The failed
 * payment posts no ledger line. The later paid settlement posts one gross line
 * and one fee line and issues one credential per admission. Repeating the paid
 * settlement, or settling the original failed reference again, must not post
 * another ledger line, payment row, or credential. Live charges stay refused
 * on this local database.
 *
 * DATABASE_URL=file:/tmp/ticket-pay-after-failed.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-pay-after-failed.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes("/tmp/ticket-pay-after-failed.db") ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-pay-after-failed.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

const stamp = randomUUID();
const organizerId = `pay-after-failed-org-${stamp}`;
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

describe("pay after a failed sandbox checkout", { concurrency: 1 }, () => {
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

  it("pays one pending order once through a later sandbox session after the first checkout failed", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );
    const { livePaymentNetworkRefusal } = await import("@/lib/payments/live-charge-guard");
    const { ticketFeeIdempotencyKey, ticketGrossIdempotencyKey } = await import(
      "@/services/tickets/ticket-ledger.service"
    );

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-pay-after-failed.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Pay After Failed Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `pay-after-failed-${stamp}`,
        title: "Pay After Failed Sandbox",
        eventType: "CONCERT",
        hostName: "Pay After Failed Organizer",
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

    if (!retrievalKey) throw new Error("Sandbox settlement session was not issued");
    const failedSession = await initializeSandboxTicketPayment({
      ticketOrderId: orderId,
      retrievalKey,
    });
    if (!failedSession.settlementToken) throw new Error("Sandbox settlement session was not issued");
    assert.equal(failedSession.alreadySettled, false);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);

    const failedReceipt = await settleSandboxTicketPayment({
      reference: failedSession.reference,
      token: failedSession.settlementToken,
      outcome: "failed",
    });
    assert.equal(failedReceipt.orderStatus, "PENDING");
    assert.equal(failedReceipt.paymentStatus, "FAILED");
    assert.equal(failedReceipt.issuedCount, 0);
    assert.equal(failedReceipt.providerContacted, false);
    assert.equal(failedReceipt.environment, "sandbox");

    const failedPayment = await db.payment.findUniqueOrThrow({
      where: { reference: failedSession.reference },
      select: { id: true, status: true },
    });
    assert.equal(failedPayment.status, "FAILED");
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "PENDING"
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: ticketGrossIdempotencyKey(failedPayment.id) } }),
      0
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: ticketFeeIdempotencyKey(failedPayment.id) } }),
      0
    );
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), 0);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId, status: "SUCCESSFUL" } }), 0);

    const laterSession = await initializeSandboxTicketPayment({
      ticketOrderId: orderId,
      retrievalKey,
    });
    if (!laterSession.settlementToken) throw new Error("Sandbox settlement session was not issued");
    assert.equal(laterSession.alreadySettled, false);
    assert.equal(laterSession.reference === failedSession.reference, false);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 2);
    const laterPayment = await db.payment.findUniqueOrThrow({
      where: { reference: laterSession.reference },
      select: { id: true, status: true },
    });
    assert.equal(laterPayment.status, "PENDING");
    assert.equal(
      (await db.payment.findUniqueOrThrow({ where: { id: failedPayment.id }, select: { status: true } })).status,
      "FAILED"
    );
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "PENDING"
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), 0);

    const paidReceipt = await settleSandboxTicketPayment({
      reference: laterSession.reference,
      token: laterSession.settlementToken,
      outcome: "paid",
    });
    assert.equal(paidReceipt.orderStatus, "PAID");
    assert.equal(paidReceipt.paymentStatus, "SUCCESSFUL");
    assert.equal(paidReceipt.issuedCount, quantity);
    assert.equal(paidReceipt.providerContacted, false);
    assert.equal(paidReceipt.environment, "sandbox");

    const paidOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, quantity: true },
    });
    assert.equal(paidOrder.status, "PAID");
    assert.equal(paidOrder.quantity, quantity);
    const paidPayment = await db.payment.findUniqueOrThrow({
      where: { reference: laterSession.reference },
      select: { id: true, status: true },
    });
    assert.equal(paidPayment.status, "SUCCESSFUL");
    assert.equal(
      (await db.payment.findUniqueOrThrow({ where: { id: failedPayment.id }, select: { status: true } })).status,
      "FAILED"
    );
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 2);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId, status: "SUCCESSFUL" } }), 1);

    const grossKey = ticketGrossIdempotencyKey(paidPayment.id);
    const feeKey = ticketFeeIdempotencyKey(paidPayment.id);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }), 1);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: grossKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: feeKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 2);
    assert.equal(
      await db.eventWalletLedgerEntry.count({
        where: { idempotencyKey: ticketGrossIdempotencyKey(failedPayment.id) },
      }),
      0
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({
        where: { idempotencyKey: ticketFeeIdempotencyKey(failedPayment.id) },
      }),
      0
    );

    const issued = await db.eventActivityLog.findFirst({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const credentialIds = issuedCredentialIds(issued?.details);
    const credentialCount = await db.qrCode.count({ where: { eventId: event.id } });
    assert.equal(credentialIds.length, paidOrder.quantity);
    assert.equal(new Set(credentialIds).size, paidOrder.quantity);
    assert.equal(credentialCount, paidOrder.quantity);
    const sold = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(sold.soldCount, paidOrder.quantity);
    assert.equal(sold.maxQuantity != null && sold.soldCount <= sold.maxQuantity, true);

    const paymentsBeforeRepeat = await db.payment.count({ where: { ticketOrderId: orderId } });
    const ledgerBeforeRepeat = await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } });
    const grossBeforeRepeat = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" },
    });
    const feeBeforeRepeat = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" },
    });
    await settleSandboxTicketPayment({
      reference: laterSession.reference,
      token: laterSession.settlementToken,
      outcome: "paid",
    });
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), paymentsBeforeRepeat);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId, status: "SUCCESSFUL" } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), ledgerBeforeRepeat);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      grossBeforeRepeat
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      feeBeforeRepeat
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: grossKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: feeKey } }), 1);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), credentialCount);
    assert.equal(
      (await db.ticket.findUniqueOrThrow({ where: { id: created.id }, select: { soldCount: true } })).soldCount,
      sold.soldCount
    );
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "PAID"
    );

    const ledgerBeforeFailedRetry = await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } });
    const paymentsBeforeFailedRetry = await db.payment.count({ where: { ticketOrderId: orderId } });
    const successfulBeforeFailedRetry = await db.payment.count({
      where: { ticketOrderId: orderId, status: "SUCCESSFUL" },
    });
    await settleSandboxTicketPayment({
      reference: failedSession.reference,
      token: failedSession.settlementToken,
      outcome: "failed",
    });
    assert.equal(
      (await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status,
      "PAID"
    );
    assert.equal(
      (await db.payment.findUniqueOrThrow({ where: { id: failedPayment.id }, select: { status: true } })).status,
      "FAILED"
    );
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), paymentsBeforeFailedRetry);
    assert.equal(
      await db.payment.count({ where: { ticketOrderId: orderId, status: "SUCCESSFUL" } }),
      successfulBeforeFailedRetry
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), ledgerBeforeFailedRetry);
    assert.equal(
      await db.eventWalletLedgerEntry.count({
        where: { idempotencyKey: ticketGrossIdempotencyKey(failedPayment.id) },
      }),
      0
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({
        where: { idempotencyKey: ticketFeeIdempotencyKey(failedPayment.id) },
      }),
      0
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }), 1);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), credentialCount);
    assert.equal(
      (await db.ticket.findUniqueOrThrow({ where: { id: created.id }, select: { soldCount: true } })).soldCount,
      sold.soldCount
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
