/**
 * A paid sandbox order of two admissions transfers once. Each replacement
 * credential admits once. A repeat scan of the first replacement does not
 * record another entry, and the second replacement still admits on its own.
 * The original pair stays revoked. A further transfer mints nothing.
 * Live charges stay refused.
 *
 * DATABASE_URL=file:/tmp/ticket-transfer-admit.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/payments/__tests__/ticket-transfer-admit.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";

const DB_MARK = "/tmp/ticket-transfer-admit.db";
const SOURCE_DB = "/tmp/ticket-settlement-reconcile.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (
  !DATABASE_URL.includes(DB_MARK) ||
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run outside /tmp/ticket-transfer-admit.db");
}

process.env.CELEVENTIC_PAYMENT_ENV = "sandbox";

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", [SOURCE_DB, `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `transfer-admit-org-${stamp}`;
const quantity = 2;
const holderName = "Replacement Holder";
const laterHolderName = "Later Holder";
const gate = "Main";
const refusedMessages = new Set([
  "This order can no longer be transferred",
  "This ticket has already been admitted",
]);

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

describe("paid ticket transfer admission", { concurrency: 1 }, () => {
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

  it("admits each replacement credential once and mints nothing on a further transfer", async () => {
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
      data: { id: organizerId, name: "Transfer Admit Organizer", updatedAt: new Date() },
    });
    const event = await db.event.create({
      data: {
        slug: `ticket-transfer-admit-${stamp}`,
        title: "Ticket Transfer Admit",
        eventType: "CONCERT",
        hostName: "Transfer Admit Organizer",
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
    assert.equal(receipt.issuedCount, quantity);

    const sold = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true },
    });
    assert.equal(sold.soldCount, quantity);

    const issued = await db.eventActivityLog.findFirst({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
      orderBy: { createdAt: "desc" },
      select: { details: true },
    });
    const originalIds = storedIds(issued?.details);
    assert.equal(originalIds.length, quantity);
    assert.equal(new Set(originalIds).size, quantity);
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
    const replacementIds = storedIds(issuedLogs[0]?.details);
    assert.equal(replacementIds.length, quantity);
    assert.equal(new Set(replacementIds).size, quantity);
    assert.equal(markedReplaced(issuedLogs[0]?.details), true);
    assert.equal(replacementIds.every((id) => !originalIds.includes(id)), true);

    const originalRows = await db.qrCode.findMany({
      where: { id: { in: originalIds }, eventId: event.id },
      select: { id: true, token: true, isRevoked: true },
    });
    assert.equal(originalRows.length, quantity);
    assert.equal(originalRows.every((row) => row.isRevoked && row.token.length > 0), true);
    for (const row of originalRows) {
      const scan = await qrService.checkInQr(row.token, event.id, organizerId, gate);
      assert.equal(scan.status, "revoked");
      assert.equal(scan.result, "INVALID");
    }
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: { in: originalIds }, result: "VALID" } }),
      0
    );
    const originalsStillRevoked = await db.qrCode.count({
      where: { id: { in: originalIds }, eventId: event.id, isRevoked: true },
    });
    assert.equal(originalsStillRevoked, quantity);

    const replacementRows = await db.qrCode.findMany({
      where: { id: { in: replacementIds }, eventId: event.id },
      select: { id: true, token: true, isRevoked: true },
    });
    const firstId = replacementIds[0] ?? "";
    const secondId = replacementIds[1] ?? "";
    const firstRow = replacementRows.find((row) => row.id === firstId);
    const secondRow = replacementRows.find((row) => row.id === secondId);
    assert.equal(replacementRows.length, quantity);
    assert.equal(firstRow?.isRevoked, false);
    assert.equal(secondRow?.isRevoked, false);
    assert.equal(
      Boolean(firstRow?.token) &&
        Boolean(secondRow?.token) &&
        firstRow?.token !== secondRow?.token,
      true
    );

    const firstScan = await qrService.checkInQr(firstRow?.token ?? "", event.id, organizerId, gate);
    assert.equal(firstScan.status, "valid");
    assert.equal(firstScan.result, "VALID");
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: firstId, eventId: event.id, result: "VALID" } }),
      1
    );

    const repeatScan = await qrService.checkInQr(firstRow?.token ?? "", event.id, organizerId, gate);
    assert.equal(repeatScan.status, "already_checked_in");
    assert.equal(repeatScan.result, "ALREADY_USED");
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: firstId, eventId: event.id, result: "VALID" } }),
      1
    );
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: secondId, eventId: event.id, result: "VALID" } }),
      0
    );

    const secondScan = await qrService.checkInQr(secondRow?.token ?? "", event.id, organizerId, gate);
    assert.equal(secondScan.status, "valid");
    assert.equal(secondScan.result, "VALID");
    const validCounts = await db.qrScan.groupBy({
      by: ["qrCodeId"],
      where: { qrCodeId: { in: replacementIds }, eventId: event.id, result: "VALID" },
      _count: { _all: true },
    });
    const validById = new Map(validCounts.map((row) => [row.qrCodeId, row._count._all]));
    assert.equal(validById.get(firstId), 1);
    assert.equal(validById.get(secondId), 1);
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: { in: originalIds }, result: "VALID" } }),
      0
    );

    const soldAfterAdmit = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true },
    });
    assert.equal(soldAfterAdmit.soldCount, quantity);

    const credentialsBeforeRepeat = await db.qrCode.count({
      where: { eventId: event.id, ticketId: created.id },
    });
    assert.equal(credentialsBeforeRepeat, quantity * 2);

    let refusal = "";
    try {
      await ticketService.transferOrder(orderId, { buyerName: laterHolderName });
    } catch (error) {
      refusal = error instanceof Error ? error.message : "";
    }
    assert.equal(refusedMessages.has(refusal), true, refusal);

    const issuedAfterRepeat = await db.eventActivityLog.count({
      where: { eventId: event.id, action: "ticket.issued", entity: "TicketOrder", entityId: orderId },
    });
    const credentialsAfterRepeat = await db.qrCode.count({
      where: { eventId: event.id, ticketId: created.id },
    });
    const activeAfterRepeat = await db.qrCode.count({
      where: { id: { in: replacementIds }, eventId: event.id, isRevoked: false },
    });
    const originalsAfterRepeat = await db.qrCode.count({
      where: { id: { in: originalIds }, eventId: event.id, isRevoked: true },
    });
    const soldAfterRepeat = await db.ticket.findUniqueOrThrow({
      where: { id: created.id },
      select: { soldCount: true },
    });
    assert.equal(issuedAfterRepeat, 2);
    assert.equal(credentialsAfterRepeat, quantity * 2);
    assert.equal(activeAfterRepeat, quantity);
    assert.equal(originalsAfterRepeat, quantity);
    assert.equal(soldAfterRepeat.soldCount, quantity);
    assert.equal(validById.get(firstId), 1);
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: firstId, eventId: event.id, result: "VALID" } }),
      1
    );
    assert.equal(
      await db.qrScan.count({ where: { qrCodeId: secondId, eventId: event.id, result: "VALID" } }),
      1
    );

    const liveRefusal = livePaymentNetworkRefusal({
      CELEVENTIC_PAYMENT_ENV: "production",
      DATABASE_URL,
      NEXTAUTH_URL: "https://www.celeventic.com",
      NEXT_PUBLIC_APP_URL: "https://www.celeventic.com",
    });
    assert.match(liveRefusal ?? "", /local copy/);

    const settings = await db.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId: event.id },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
