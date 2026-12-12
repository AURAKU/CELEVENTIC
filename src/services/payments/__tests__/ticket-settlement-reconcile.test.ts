/**
 * A pending paid sandbox order settles through the existing sandbox path.
 * settleSandboxTicketPayment marks the stored payment successful, which
 * confirms the order and posts the ticket ledger. No provider is contacted.
 * Repeating that settlement must not add a second gross line, fee line,
 * or payment row. A separate order for two admissions stores two credential
 * ids and serials, and repeating that settlement does not mint another.
 * Live charges stay refused on this local database.
 *
 * DATABASE_URL=file:/tmp/ticket-settlement-reconcile.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-settlement-reconcile.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes("/tmp/ticket-settlement-reconcile.db") ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-settlement-reconcile.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

const stamp = randomUUID();
const organizerId = `settlement-org-${stamp}`;
const credentialOrganizerId = `settlement-cred-org-${stamp}`;
const quantity = 1;
const admissionQuantity = 2;

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma | undefined;

function storedCredentials(details: unknown): Array<{ id: string; serial: string }> {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const credentials = (details as { credentials?: unknown }).credentials;
  if (!Array.isArray(credentials)) return [];
  const stored: Array<{ id: string; serial: string }> = [];
  for (const item of credentials) {
    if (!item || typeof item !== "object") continue;
    const row = item as { qrCodeId?: unknown; serial?: unknown };
    if (typeof row.qrCodeId !== "string" || typeof row.serial !== "string") continue;
    stored.push({ id: row.qrCodeId, serial: row.serial });
  }
  return stored;
}

describe("paid sandbox settlement reconciliation", { concurrency: 1 }, () => {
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
    await prisma.user.deleteMany({ where: { id: { in: [organizerId, credentialOrganizerId] } } });
    await prisma.$disconnect();
  });

  it("settles one pending paid order onto one gross line and one fee line", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );
    const { walletService } = await import("@/services/wallet/wallet.service");
    const { livePaymentNetworkRefusal } = await import("@/lib/payments/live-charge-guard");
    const { decimalToMinorUnits } = await import("@/lib/gifts/money");
    const {
      readTicketCommissionPercent,
      splitTicketRevenue,
      ticketFeeIdempotencyKey,
      ticketGrossIdempotencyKey,
    } = await import("@/services/tickets/ticket-ledger.service");

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-settlement-reconcile.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Settlement Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `settlement-${stamp}`,
        title: "Sandbox Settlement",
        eventType: "CONCERT",
        hostName: "Settlement Organizer",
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
    const listed = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { price: true, currency: true, maxQuantity: true },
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

    const pendingOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, totalAmount: true, quantity: true, currency: true },
    });
    assert.equal(pendingOrder.status, "PENDING");
    assert.equal(pendingOrder.quantity, quantity);
    assert.equal(Number(pendingOrder.totalAmount), Number(listed.price) * pendingOrder.quantity);
    assert.equal(
      (await db.ticket.findUniqueOrThrow({ where: { id: created.id }, select: { soldCount: true } })).soldCount,
      0
    );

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
      select: { id: true, status: true, amount: true, currency: true },
    });
    assert.equal(pendingPayment.status, "PENDING");
    assert.equal(Number(pendingPayment.amount), Number(pendingOrder.totalAmount));
    assert.equal(pendingPayment.currency, pendingOrder.currency);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 0);

    const receipt = await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "paid",
    });
    assert.equal(receipt.orderStatus, "PAID");
    assert.equal(receipt.paymentStatus, "SUCCESSFUL");
    assert.equal(receipt.providerContacted, false);
    assert.equal(receipt.issuedCount, quantity);
    assert.equal(receipt.environment, "sandbox");

    const paidOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, totalAmount: true, quantity: true, currency: true },
    });
    const sold = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(paidOrder.status, "PAID");
    assert.equal(sold.soldCount, paidOrder.quantity);
    assert.equal(sold.maxQuantity, listed.maxQuantity);
    assert.equal(sold.maxQuantity != null && sold.soldCount <= sold.maxQuantity, true);

    const payment = await db.payment.findUniqueOrThrow({
      where: { reference: started.reference },
      select: { id: true, status: true, amount: true, currency: true, reference: true },
    });
    assert.equal(payment.status, "SUCCESSFUL");
    assert.equal(Number(payment.amount), Number(paidOrder.totalAmount));
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);

    const grossKey = `ticket_gross:payment:${payment.id}`;
    const feeKey = `ticket_fee:payment:${payment.id}`;
    assert.equal(ticketGrossIdempotencyKey(payment.id), grossKey);
    assert.equal(ticketFeeIdempotencyKey(payment.id), feeKey);

    const gross = await db.eventWalletLedgerEntry.findUnique({
      where: { idempotencyKey: grossKey },
      select: { amountMinor: true, type: true, eventId: true },
    });
    const fee = await db.eventWalletLedgerEntry.findUnique({
      where: { idempotencyKey: feeKey },
      select: { amountMinor: true, type: true, eventId: true },
    });
    const grossMinor = decimalToMinorUnits(paidOrder.totalAmount, paidOrder.currency);
    const split = splitTicketRevenue(grossMinor, await readTicketCommissionPercent());
    assert.ok(gross);
    assert.equal(gross.type, "TICKET_GROSS_CREDIT");
    assert.equal(gross.eventId, event.id);
    assert.equal(gross.amountMinor, grossMinor);
    assert.ok(fee);
    assert.equal(fee.type, "TICKET_COMMISSION_DEBIT");
    assert.equal(fee.eventId, event.id);
    assert.equal(fee.amountMinor, -split.feeMinor);
    assert.equal(split.feeMinor > 0, true);

    const grossLineCount = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" },
    });
    const feeLineCount = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" },
    });
    assert.equal(grossLineCount, 1);
    assert.equal(feeLineCount, 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: grossKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: feeKey } }), 1);

    await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "paid",
    });
    await walletService.settleTicketPayment(event.id, {
      id: payment.id,
      amount: payment.amount,
      currency: payment.currency,
      reference: payment.reference,
      ticketOrderId: orderId,
    });

    const grossAfter = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" },
    });
    const feeAfter = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" },
    });
    const soldAfter = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true },
    });
    assert.equal(grossAfter, grossLineCount);
    assert.equal(feeAfter, feeLineCount);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: grossKey } }), 1);
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { idempotencyKey: feeKey } }), 1);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);
    assert.equal((await db.ticketOrder.findUniqueOrThrow({ where: { id: orderId }, select: { status: true } })).status, "PAID");
    assert.equal(soldAfter.soldCount, sold.soldCount);

    const refusal = livePaymentNetworkRefusal({
      CELEVENTIC_PAYMENT_ENV: "production",
      DATABASE_URL,
      NEXTAUTH_URL: "https://www.celeventic.com",
      NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
    });
    assert.match(refusal ?? "", /local copy/);
  });

  it("issues one stored credential per admission and does not mint more on a second settle", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-settlement-reconcile.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: credentialOrganizerId, name: "Credential Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `settlement-credentials-${stamp}`,
        title: "Sandbox Credential Settlement",
        eventType: "CONCERT",
        hostName: "Credential Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId: credentialOrganizerId,
      },
    });
    eventIds.push(event.id);
    const created = await db.ticket.create({
      data: {
        eventId: event.id,
        name: "Sandbox Admission Pair",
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
      quantity: admissionQuantity,
    });
    const orderId = purchased.order.id;
    const retrievalKey = purchased.retrievalKey;
    assert.equal(purchased.credentials.length, 0);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id } }), 0);

    if (!retrievalKey) throw new Error("Sandbox settlement session was not issued");
    const started = await initializeSandboxTicketPayment({
      ticketOrderId: orderId,
      retrievalKey,
    });
    if (!started.settlementToken) throw new Error("Sandbox settlement session was not issued");

    const receipt = await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "paid",
    });
    const paidOrder = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, quantity: true },
    });
    assert.equal(paidOrder.status, "PAID");
    assert.equal(paidOrder.quantity, admissionQuantity);
    assert.equal(paidOrder.quantity > 1, true);
    assert.equal(receipt.issuedCount, paidOrder.quantity);

    const issued = await db.eventActivityLog.findFirst({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const stored = storedCredentials(issued?.details);
    assert.equal(stored.length, paidOrder.quantity);
    const activeIds = new Set(
      (
        await db.qrCode.findMany({
          where: { id: { in: stored.map((row) => row.id) }, eventId: event.id, isRevoked: false },
          select: { id: true },
        })
      ).map((row) => row.id)
    );
    assert.equal(activeIds.size, paidOrder.quantity);
    assert.equal(stored.every((row) => activeIds.has(row.id)), true);
    assert.equal(new Set(stored.map((row) => row.id)).size, paidOrder.quantity);
    assert.equal(new Set(stored.map((row) => row.serial)).size, paidOrder.quantity);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id } }), paidOrder.quantity);
    assert.equal(
      await db.eventActivityLog.count({
        where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      }),
      1
    );
    assert.equal(
      await db.eventActivityLog.count({
        where: { eventId: event.id, action: "ticket.credential", entity: "QrCode" },
      }),
      paidOrder.quantity
    );

    await settleSandboxTicketPayment({
      reference: started.reference,
      token: started.settlementToken,
      outcome: "paid",
    });

    const issuedAgain = await db.eventActivityLog.findFirst({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const storedAgain = storedCredentials(issuedAgain?.details);
    const againIds = new Set(storedAgain.map((row) => row.id));
    assert.equal(storedAgain.length, paidOrder.quantity);
    assert.equal(stored.every((row) => againIds.has(row.id)), true);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id } }), paidOrder.quantity);
    assert.equal(
      await db.eventActivityLog.count({
        where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      }),
      1
    );
    assert.equal(
      await db.eventActivityLog.count({
        where: { eventId: event.id, action: "ticket.credential", entity: "QrCode" },
      }),
      paidOrder.quantity
    );
  });
});
