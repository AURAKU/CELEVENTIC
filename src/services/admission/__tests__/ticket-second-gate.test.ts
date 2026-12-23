/**
 * A guest already admitted at one gate is rejected at a second gate.
 * A different guest can still be admitted at that second gate.
 * The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/ticket-second-gate.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/ticket-second-gate.test.ts
 */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/ticket-second-gate.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/ticket-second-gate.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}

const stamp = randomUUID();
const organizerId = `second-gate-org-${stamp}`;
const firstGate = "North";
const secondGate = "South";

function admissionToken(): string {
  return randomBytes(18).toString("base64url");
}

describe("multi-gate ticket admission", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";

  after(async () => {
    if (!prisma) return;
    if (eventId) {
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.ticketOrder.deleteMany({ where: { eventId } });
      await prisma.guest.deleteMany({ where: { eventId } });
      await prisma.ticket.deleteMany({ where: { eventId } });
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("rejects an already admitted guest at a second gate and admits a different guest there", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-second-gate.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Gate Organizer", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `second-gate-${stamp}`,
        title: "Second Gate",
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;
    await prisma.eventAdmissionSettings.create({
      data: { eventId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
    });

    const firstGuest = await prisma.guest.create({
      data: { eventId, name: "First arrival" },
    });
    const secondGuest = await prisma.guest.create({
      data: { eventId, name: "Second arrival" },
    });
    const firstTicket = await prisma.ticket.create({
      data: {
        eventId,
        guestId: firstGuest.id,
        name: "First arrival",
        type: "FREE",
        price: "0",
        currency: "GHS",
        quantity: 1,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const secondTicket = await prisma.ticket.create({
      data: {
        eventId,
        guestId: secondGuest.id,
        name: "Second arrival",
        type: "FREE",
        price: "0",
        currency: "GHS",
        quantity: 1,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const firstPass = await prisma.qrCode.create({
      data: {
        eventId,
        guestId: firstGuest.id,
        ticketId: firstTicket.id,
        token: admissionToken(),
        type: QR_TYPES.TICKET,
      },
    });
    const secondPass = await prisma.qrCode.create({
      data: {
        eventId,
        guestId: secondGuest.id,
        ticketId: secondTicket.id,
        token: admissionToken(),
        type: QR_TYPES.TICKET,
      },
    });

    const admitted = await qrService.checkInQr(firstPass.token, eventId, organizerId, firstGate);
    assert.equal(admitted.status, "valid", admitted.feedback);
    assert.equal(admitted.result, "VALID");

    const rejected = await qrService.checkInQr(firstPass.token, eventId, organizerId, secondGate);
    assert.equal(rejected.status, "already_checked_in", rejected.feedback);
    assert.equal(rejected.result, "ALREADY_USED");

    const other = await qrService.checkInQr(secondPass.token, eventId, organizerId, secondGate);
    assert.equal(other.status, "valid", other.feedback);
    assert.equal(other.result, "VALID");

    const firstScans = await prisma.qrScan.findMany({
      where: { qrCodeId: firstPass.id },
      select: { result: true, gate: true },
    });
    const firstValid = firstScans.filter((scan) => scan.result === "VALID");
    const firstDuplicate = firstScans.filter((scan) => scan.result === "ALREADY_USED");
    assert.equal(firstValid.length, 1);
    assert.equal(firstValid[0]?.gate, firstGate);
    assert.equal(firstDuplicate.length, 1);
    assert.equal(firstDuplicate[0]?.gate, secondGate);

    const secondValid = await prisma.qrScan.findMany({
      where: { qrCodeId: secondPass.id, result: "VALID" },
      select: { gate: true },
    });
    assert.equal(secondValid.length, 1);
    assert.equal(secondValid[0]?.gate, secondGate);

    const admittedGuests = await prisma.guest.findMany({
      where: { id: { in: [firstGuest.id, secondGuest.id] } },
      select: { id: true, status: true },
    });
    assert.equal(admittedGuests.find((guest) => guest.id === firstGuest.id)?.status, "CHECKED_IN");
    assert.equal(admittedGuests.find((guest) => guest.id === secondGuest.id)?.status, "CHECKED_IN");

    const settings = await prisma.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
