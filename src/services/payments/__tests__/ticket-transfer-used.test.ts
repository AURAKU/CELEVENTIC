/**
 * A paid sandbox order of two admissions cannot be transferred after one credential
 * has been admitted. The existing unused-credential check refuses before any
 * replacement is minted, so the admitted pass stays valid and the unused pass
 * stays unused. Live charges stay refused.
 *
 * DATABASE_URL=file:/tmp/ticket-transfer-used.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/payments/__tests__/ticket-transfer-used.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";

const DB_MARK = "/tmp/ticket-transfer-used.db";
const SOURCE_DB = "/tmp/ticket-transfer.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes(DB_MARK) ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-transfer-used.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", [SOURCE_DB, `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `transfer-used-org-${stamp}`;
const quantity = 2;
const buyerName = "Sandbox Buyer";
const holderName = "Used Order Holder";
const gate = "Main";

type Prisma = (typeof import("@/lib/prisma"))["prisma"];
let prisma: Prisma | undefined;

function storedIds(details: unknown): string[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const credentials = (details as { credentials?: unknown }).credentials;
  if (!Array.isArray(credentials)) return [];
  const ids: string[] = [];
  for (const item of credentials) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { qrCodeId?: unknown }).qrCodeId;
    if (typeof id === "string" && id.length > 0) ids.push(id);
  }
  return ids;
}

function markedReplaced(details: unknown): boolean {
  if (!details || typeof details !== "object" || Array.isArray(details)) return false;
  return (details as { replaced?: unknown }).replaced === true;
}

describe("paid ticket transfer after one admission", { concurrency: 1 }, () => {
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

  it("refuses transfer of a paid order once one credential has been admitted", async () => {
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
    assert.equal(file.includes(DB_MARK), true);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);

    await db.user.create({
      data: { id: organizerId, name: "Transfer Used Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `ticket-transfer-used-${stamp}`,
        title: "Ticket Transfer Used",
        eventType: "CONCERT",
        hostName: "Transfer Used Organizer",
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
      buyerName,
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
    assert.equal(paid.buyerName, buyerName);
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
    const originalIds = storedIds(issued?.details);
    assert.equal(originalIds.length, quantity);
    assert.equal(new Set(originalIds).size, quantity);
    assert.equal(markedReplaced(issued?.details), false);

    const activeBefore = await db.qrCode.findMany({
      where: { id: { in: originalIds }, eventId: event.id },
      select: { id: true, isRevoked: true },
    });
    assert.equal(activeBefore.length, quantity);
    assert.equal(activeBefore.every((row) => row.isRevoked === false), true);

    const admittedId = originalIds[0] ?? "";
    const unusedId = originalIds[1] ?? "";
    const admittedToken = await db.qrCode.findUnique({
      where: { id: admittedId },
      select: { token: true },
    });
    const firstScan = await qrService.checkInQr(admittedToken?.token ?? "", event.id, organizerId, gate);
    assert.equal(firstScan.status, "valid");
    assert.equal(firstScan.result, "VALID");
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: admittedId, eventId: event.id, result: "VALID" } }),
      1
    );
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: unusedId, eventId: event.id, result: "VALID" } }),
      0
    );

    let message = "";
    try {
      await ticketService.transferOrder(orderId, { buyerName: holderName });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }

    const issuedAfter = await db.eventActivityLog.findMany({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const admittedAfter = await db.qrCode.findUnique({
      where: { id: admittedId },
      select: { isRevoked: true },
    });
    const unusedAfter = await db.qrCode.findUnique({
      where: { id: unusedId },
      select: { isRevoked: true },
    });
    const orderAfter = await db.ticketOrder.findUniqueOrThrow({
      where: { id: orderId },
      select: { status: true, buyerName: true, quantity: true },
    });
    const soldAfter = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true },
    });
    const gross = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_GROSS_CREDIT" },
    });
    const fee = await db.eventWalletLedgerEntry.count({
      where: { eventId: event.id, type: "TICKET_COMMISSION_DEBIT" },
    });
    const admittedValid = await db.qrScan.count({
      where: { qrCodeId: admittedId, eventId: event.id, result: "VALID" },
    });
    const unusedValid = await db.qrScan.count({
      where: { qrCodeId: unusedId, eventId: event.id, result: "VALID" },
    });

    assert.deepEqual(
      {
        message,
        issuedLogs: issuedAfter.length,
        replaced: issuedAfter.some((log) => markedReplaced(log.details)),
        credentialCount: await db.qrCode.count({ where: { eventId: event.id, ticketId: created.id } }),
        activeIds: storedIds(issuedAfter[0]?.details).slice().sort(),
        admittedRevoked: admittedAfter?.isRevoked === true,
        admittedValid,
        unusedRevoked: unusedAfter?.isRevoked === true,
        unusedValid,
        buyerName: orderAfter.buyerName,
        orderStatus: orderAfter.status,
        quantity: orderAfter.quantity,
        soldCount: soldAfter.soldCount,
        gross,
        fee,
        ledger: await db.eventWalletLedgerEntry.count({ where: { eventId: event.id } }),
      },
      {
        message: "This ticket has already been admitted",
        issuedLogs: 1,
        replaced: false,
        credentialCount: quantity,
        activeIds: originalIds.slice().sort(),
        admittedRevoked: false,
        admittedValid: 1,
        unusedRevoked: false,
        unusedValid: 0,
        buyerName,
        orderStatus: "PAID",
        quantity,
        soldCount: quantity,
        gross: 1,
        fee: 1,
        ledger: 2,
      }
    );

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
