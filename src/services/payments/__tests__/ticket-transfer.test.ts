/**
 * A paid sandbox order of two admissions transfers once through ticketService.transferOrder.
 * The original credentials are revoked and cannot be admitted. The replacement pair is
 * a different set of stored ids and serials. A second transfer is refused, so it does
 * not mint another pair or post another ledger line. Live charges stay refused.
 *
 * DATABASE_URL=file:/tmp/ticket-transfer.db \
 *   npx tsx --test --test-concurrency=1 src/services/payments/__tests__/ticket-transfer.test.ts
 */
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";

const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes("/tmp/ticket-transfer.db") ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-transfer.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

const stamp = randomUUID();
const organizerId = `transfer-org-${stamp}`;
const quantity = 2;
const holderName = "Replacement Holder";
const laterHolderName = "Later Holder";
const gate = "Main";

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

function markedReplaced(details: unknown): boolean {
  if (!details || typeof details !== "object" || Array.isArray(details)) return false;
  return (details as { replaced?: unknown }).replaced === true;
}

function distinct(values: string[]): boolean {
  return values.length > 0 && values.every((value) => value.length > 0) && new Set(values).size === values.length;
}

function disjoint(left: string[], right: string[]): boolean {
  if (left.length === 0 || right.length === 0) return false;
  const rightSet = new Set(right);
  return left.every((value) => value.length > 0 && !rightSet.has(value));
}

function sameMembers(left: string[], right: string[]): boolean {
  if (left.length === 0 || left.length !== right.length) return false;
  const rightSet = new Set(right);
  return left.every((value) => value.length > 0 && rightSet.has(value));
}

describe("paid ticket transfer", { concurrency: 1 }, () => {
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
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("revokes the paid pair, issues one replacement pair, and refuses a second transfer", async () => {
    ({ prisma } = await import("@/lib/prisma"));
    const db = prisma;
    const { ticketService } = await import("@/services/tickets/ticket.service");
    const { initializeSandboxTicketPayment, settleSandboxTicketPayment } = await import(
      "@/services/payments/ticket-sandbox.service"
    );
    const { livePaymentNetworkRefusal } = await import("@/lib/payments/live-charge-guard");
    const { qrService } = await import("@/services/qr/qr.service");

    const files = await db.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.equal(file.includes("/tmp/ticket-transfer.db"), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Transfer Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `ticket-transfer-${stamp}`,
        title: "Ticket Transfer",
        eventType: "CONCERT",
        hostName: "Transfer Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventIds.push(event.id);
    await db.eventAdmissionSettings.create({
      data: { eventId: event.id, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
    });
    const created = await db.ticket.create({
      data: {
        eventId: event.id,
        name: "Transfer Admission",
        type: "PAID",
        price: "25.00",
        currency: "GHS",
        quantity,
        maxQuantity: quantity,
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

    const paid = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, quantity: true, buyerName: true },
    });
    const sold = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(paid.status, "PAID");
    assert.equal(paid.quantity, quantity);
    assert.equal(paid.buyerName, "Sandbox Buyer");
    assert.equal(sold.soldCount, quantity);
    assert.equal(sold.maxQuantity != null && sold.soldCount <= sold.maxQuantity, true);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      1
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 2);

    const issued = await db.eventActivityLog.findFirst({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const originals = storedCredentials(issued?.details);
    assert.equal(originals.length, quantity);
    assert.equal(distinct(originals.map((row) => row.id)), true);
    assert.equal(distinct(originals.map((row) => row.serial)), true);
    assert.equal(markedReplaced(issued?.details), false);

    const transferred = await ticketService.transferOrder(orderId, { buyerName: holderName });
    assert.equal(transferred.status, "PAID");
    assert.equal(transferred.buyerName, holderName);

    const issuedLogs = await db.eventActivityLog.findMany({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    assert.equal(issuedLogs.length, 2);
    const replacements = storedCredentials(issuedLogs[0]?.details);
    const prior = storedCredentials(issuedLogs[1]?.details);
    assert.equal(replacements.length, quantity);
    assert.equal(markedReplaced(issuedLogs[0]?.details), true);
    assert.equal(markedReplaced(issuedLogs[1]?.details), false);
    assert.equal(sameMembers(prior.map((row) => row.id), originals.map((row) => row.id)), true);
    assert.equal(distinct(replacements.map((row) => row.id)), true);
    assert.equal(distinct(replacements.map((row) => row.serial)), true);
    assert.equal(disjoint(replacements.map((row) => row.id), originals.map((row) => row.id)), true);
    assert.equal(disjoint(replacements.map((row) => row.serial), originals.map((row) => row.serial)), true);

    const originalIds = originals.map((row) => row.id);
    const replacementIds = replacements.map((row) => row.id);
    const originalRows = await db.qrCode.findMany({
      where: { id: { in: originalIds }, eventId: event.id },
      select: { id: true, token: true, isRevoked: true },
    });
    assert.equal(originalRows.length, quantity);
    assert.equal(originalRows.every((row) => row.isRevoked), true);
    for (const row of originalRows) {
      assert.equal(row.token.length > 0, true);
      const firstScan = await qrService.checkInQr(row.token, event.id, organizerId, gate);
      assert.equal(firstScan.status, "revoked");
      assert.equal(firstScan.result, "INVALID");
      const secondScan = await qrService.checkInQr(row.token, event.id, organizerId, gate);
      assert.equal(secondScan.status, "revoked");
      assert.equal(secondScan.result, "INVALID");
    }
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: { in: originalIds }, result: "VALID" } }),
      0
    );

    const replacementRows = await db.qrCode.findMany({
      where: { id: { in: replacementIds }, eventId: event.id },
      select: { id: true, isRevoked: true },
    });
    assert.equal(replacementRows.length, quantity);
    assert.equal(replacementRows.every((row) => row.isRevoked === false), true);
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: { in: replacementIds }, result: "VALID" } }),
      0
    );
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id } }), quantity * 2);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, isRevoked: false } }), quantity);
    assert.equal(
      await db.eventActivityLog.count({
        where: { eventId: event.id, action: "ticket.credential", entity: "QrCode" },
      }),
      quantity * 2
    );

    const soldAfter = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(soldAfter.soldCount, quantity);
    assert.equal(soldAfter.maxQuantity != null && soldAfter.soldCount <= soldAfter.maxQuantity, true);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      1
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 2);
    assert.equal(await db.payment.count({ where: { ticketOrderId: orderId } }), 1);

    let refused = false;
    try {
      await ticketService.transferOrder(orderId, { buyerName: laterHolderName });
    } catch (error) {
      refused = true;
      assert.equal(error instanceof Error ? error.message : "", "This order can no longer be transferred");
    }
    assert.equal(refused, true);

    const issuedAfterRepeat = await db.eventActivityLog.findMany({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    assert.equal(issuedAfterRepeat.length, 2);
    const stillReplacements = storedCredentials(issuedAfterRepeat[0]?.details);
    assert.equal(sameMembers(stillReplacements.map((row) => row.id), replacementIds), true);
    assert.equal(
      sameMembers(stillReplacements.map((row) => row.serial), replacements.map((row) => row.serial)),
      true
    );
    const activeAfter = await db.qrCode.findMany({
      where: { id: { in: replacementIds }, eventId: event.id },
      select: { isRevoked: true },
    });
    assert.equal(activeAfter.length, quantity);
    assert.equal(activeAfter.every((row) => row.isRevoked === false), true);
    const originalsAfter = await db.qrCode.findMany({
      where: { id: { in: originalIds }, eventId: event.id },
      select: { isRevoked: true },
    });
    assert.equal(originalsAfter.length, quantity);
    assert.equal(originalsAfter.every((row) => row.isRevoked), true);
    assert.equal(await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id } }), quantity * 2);
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: { in: originalIds }, result: "VALID" } }),
      0
    );
    assert.equal(
      await db.eventActivityLog.count({
        where: { eventId: event.id, action: "ticket.credential", entity: "QrCode" },
      }),
      quantity * 2
    );

    const orderAfter = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, buyerName: true, quantity: true },
    });
    assert.equal(orderAfter.status, "PAID");
    assert.equal(orderAfter.buyerName, holderName);
    assert.equal(orderAfter.quantity, quantity);
    const soldRepeat = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true, maxQuantity: true },
    });
    assert.equal(soldRepeat.soldCount, quantity);
    assert.equal(soldRepeat.maxQuantity != null && soldRepeat.soldCount <= soldRepeat.maxQuantity, true);
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" } }),
      1
    );
    assert.equal(
      await db.eventWalletLedgerEntry.count({ where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" } }),
      1
    );
    assert.equal(await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }), 2);

    const refusal = livePaymentNetworkRefusal({
      CELEVENTIC_PAYMENT_ENV: "production",
      DATABASE_URL,
      NEXTAUTH_URL: "https://www.celeventic.com",
      NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
    });
    assert.match(refusal ?? "", /local copy/);

    const settings = await db.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId: event.id },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
