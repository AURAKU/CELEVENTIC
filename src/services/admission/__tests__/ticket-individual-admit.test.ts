/**
 * Two credentials issued for one order are distinct.
 * Admitting the first leaves the second unused, and the second is still admissible.
 *
 * DATABASE_URL=file:/tmp/ticket-individual-admit.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/ticket-individual-admit.test.ts
 */
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/ticket-individual-admit.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/ticket-individual-admit.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}

const stamp = randomUUID();
const organizerId = `individual-admit-org-${stamp}`;
const gate = "Main";

function differs(left: string, right: string): boolean {
  return left.length > 0 && right.length > 0 && left !== right;
}

function listedIds(details: unknown): string[] {
  if (!details || typeof details !== "object" || Array.isArray(details)) return [];
  const credentials = (details as { credentials?: unknown }).credentials;
  if (!Array.isArray(credentials)) return [];
  return credentials.flatMap((item) => {
    if (!item || typeof item !== "object") return [];
    const id = (item as { qrCodeId?: unknown }).qrCodeId;
    return typeof id === "string" ? [id] : [];
  });
}

function linkedOrderId(details: unknown): string {
  if (!details || typeof details !== "object" || Array.isArray(details)) return "";
  const orderId = (details as { orderId?: unknown }).orderId;
  return typeof orderId === "string" ? orderId : "";
}

describe("individual ticket admission", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";

  after(async () => {
    if (!prisma) return;
    if (eventId) {
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("admits one issued credential without using the other, then admits the other on its own", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { issueOrderCredentials } = await import("@/services/tickets/ticket-issuance");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-individual-admit.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("ticket-last-unit.db"), false);
    assert.equal(file.includes("ticket-sandbox-checkout.db"), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Individual Admit Organizer", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `individual-admit-${stamp}`,
        title: "Individual Admit",
        eventType: "CONCERT",
        hostName: "Individual Admit Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;
    await prisma.eventAdmissionSettings.create({
      data: { eventId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
    });

    const ticket = await prisma.ticket.create({
      data: {
        eventId,
        name: "Pair",
        type: "FREE",
        price: "0",
        currency: "GHS",
        quantity: 2,
        soldCount: 2,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const order = await prisma.ticketOrder.create({
      data: {
        eventId,
        ticketId: ticket.id,
        buyerName: "Pair buyer",
        quantity: 2,
        totalAmount: "0",
        currency: "GHS",
        status: "PAID",
      },
    });

    const issued = await issueOrderCredentials({
      id: order.id,
      eventId,
      ticketId: ticket.id,
      quantity: order.quantity,
    });
    assert.equal(issued.length, 2);
    const firstId = issued[0]?.qrCodeId ?? "";
    const secondId = issued[1]?.qrCodeId ?? "";
    const firstSerial = issued[0]?.serial ?? "";
    const secondSerial = issued[1]?.serial ?? "";
    assert.equal(differs(firstId, secondId), true);
    assert.equal(differs(firstSerial, secondSerial), true);
    assert.equal(issued[0]?.admitted, false);
    assert.equal(issued[1]?.admitted, false);

    const stored = await prisma.qrCode.findMany({
      where: { id: { in: [firstId, secondId] }, eventId },
      select: { id: true, token: true, ticketId: true, isRevoked: true },
    });
    const firstRow = stored.find((row) => row.id === firstId);
    const secondRow = stored.find((row) => row.id === secondId);
    assert.equal(stored.length, 2);
    assert.equal(differs(firstRow?.token ?? "", secondRow?.token ?? ""), true);
    assert.equal(firstRow?.ticketId, ticket.id);
    assert.equal(secondRow?.ticketId, ticket.id);
    assert.equal(firstRow?.isRevoked, false);
    assert.equal(secondRow?.isRevoked, false);

    const links = await prisma.eventActivityLog.findMany({
      where: { eventId, action: "ticket.credential", entity: "QrCode", entityId: { in: [firstId, secondId] } },
      select: { entityId: true, details: true },
    });
    assert.equal(links.length, 2);
    assert.equal(links.every((link) => linkedOrderId(link.details) === order.id), true);

    const issuedLog = await prisma.eventActivityLog.findFirst({
      where: { eventId, action: "ticket.issued", entity: "TicketOrder", entityId: order.id },
      select: { details: true },
    });
    const mintedIds = listedIds(issuedLog?.details);
    assert.equal(mintedIds.length, 2);
    assert.equal(mintedIds.includes(firstId) && mintedIds.includes(secondId), true);

    const firstScan = await qrService.checkInQr(firstRow?.token ?? "", eventId, organizerId, gate);
    assert.equal(firstScan.status, "valid");
    assert.equal(firstScan.result, "VALID");

    const firstValid = await prisma.qrScan.count({
      where: { qrCodeId: firstId, eventId, result: "VALID" },
    });
    const secondUnused = await prisma.qrScan.count({
      where: { qrCodeId: secondId, eventId, result: "VALID" },
    });
    assert.equal(firstValid, 1);
    assert.equal(secondUnused, 0);

    const reread = await issueOrderCredentials({
      id: order.id,
      eventId,
      ticketId: ticket.id,
      quantity: order.quantity,
    });
    const rereadFirst = reread.find((row) => row.qrCodeId === firstId);
    const rereadSecond = reread.find((row) => row.qrCodeId === secondId);
    assert.equal(reread.length, 2);
    assert.equal(rereadFirst?.admitted, true);
    assert.equal(rereadSecond?.admitted, false);
    assert.equal(rereadFirst?.serial === firstSerial && rereadSecond?.serial === secondSerial, true);

    const secondScan = await qrService.checkInQr(secondRow?.token ?? "", eventId, organizerId, gate);
    assert.equal(secondScan.status, "valid");
    assert.equal(secondScan.result, "VALID");

    const validScans = await prisma.qrScan.findMany({
      where: { qrCodeId: { in: [firstId, secondId] }, eventId, result: "VALID" },
      select: { qrCodeId: true },
    });
    assert.equal(validScans.filter((scan) => scan.qrCodeId === firstId).length, 1);
    assert.equal(validScans.filter((scan) => scan.qrCodeId === secondId).length, 1);
    assert.equal(validScans.length, 2);

    const settled = await prisma.ticketOrder.findUniqueOrThrow({
      where: { id: order.id },
      select: { status: true, quantity: true },
    });
    assert.equal(settled.status, "PAID");
    assert.equal(settled.quantity, 2);

    const settings = await prisma.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
