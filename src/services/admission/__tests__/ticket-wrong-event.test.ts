/**
 * A ticket pass issued for event A is rejected when scanned for event B.
 * Both guests stay unchecked-in. The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/ticket-wrong-event.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/ticket-wrong-event.test.ts
 */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/ticket-wrong-event.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/ticket-wrong-event.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}

const stamp = randomUUID();
const organizerId = `wrong-event-org-${stamp}`;
const eventATitle = "Event A";
const eventBTitle = "Event B";
const gate = "Main";

function admissionToken(): string {
  return randomBytes(18).toString("base64url");
}

describe("wrong-event ticket admission", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventAId = "";
  let eventBId = "";

  after(async () => {
    if (!prisma) return;
    const eventIds = [eventAId, eventBId].filter(Boolean);
    if (eventIds.length) {
      await prisma.qrScan.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.qrCode.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.ticketOrder.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.guest.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.ticket.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    }
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("rejects a ticket pass issued for event A when it is scanned for event B", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-wrong-event.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Gate Organizer", updatedAt: now },
    });

    const eventA = await prisma.event.create({
      data: {
        slug: `wrong-event-a-${stamp}`,
        title: eventATitle,
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    const eventB = await prisma.event.create({
      data: {
        slug: `wrong-event-b-${stamp}`,
        title: eventBTitle,
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T18:00:00.000Z"),
        organizerId,
      },
    });
    eventAId = eventA.id;
    eventBId = eventB.id;
    await prisma.eventAdmissionSettings.createMany({
      data: [
        { eventId: eventAId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
        { eventId: eventBId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
      ],
    });

    const holder = await prisma.guest.create({
      data: { eventId: eventAId, name: "Pass holder" },
    });
    const otherGuest = await prisma.guest.create({
      data: { eventId: eventBId, name: "Other guest" },
    });
    const ticket = await prisma.ticket.create({
      data: {
        eventId: eventAId,
        guestId: holder.id,
        name: "Pass holder",
        type: "FREE",
        price: "0",
        currency: "GHS",
        quantity: 1,
        soldCount: 0,
        status: "PAID",
        inventoryState: "ON_SALE",
      },
    });
    const pass = await prisma.qrCode.create({
      data: {
        eventId: eventAId,
        guestId: holder.id,
        ticketId: ticket.id,
        token: admissionToken(),
        type: QR_TYPES.TICKET,
      },
    });

    const rejected = await qrService.checkInQr(pass.token, eventBId, organizerId, gate);
    assert.equal(rejected.status, "wrong_event");
    assert.equal(rejected.result, "WRONG_EVENT");
    assert.equal(
      rejected.feedback,
      `This QR belongs to “${eventATitle}”, not “${eventBTitle}”. Please use a pass issued for this gate’s event.`
    );

    const guests = await prisma.guest.findMany({
      where: { id: { in: [holder.id, otherGuest.id] } },
      select: { id: true, eventId: true, status: true },
    });
    assert.equal(guests.find((guest) => guest.id === holder.id)?.status, "INVITED");
    assert.equal(guests.find((guest) => guest.id === holder.id)?.eventId, eventAId);
    assert.equal(guests.find((guest) => guest.id === otherGuest.id)?.status, "INVITED");
    assert.equal(guests.find((guest) => guest.id === otherGuest.id)?.eventId, eventBId);

    const checkedIn = await prisma.guest.count({
      where: { eventId: { in: [eventAId, eventBId] }, status: "CHECKED_IN" },
    });
    assert.equal(checkedIn, 0);

    const scans = await prisma.qrScan.findMany({
      where: { qrCodeId: pass.id },
      select: { result: true, eventId: true },
    });
    assert.equal(scans.length, 1);
    assert.equal(scans[0]?.result, "WRONG_EVENT");
    assert.equal(scans.filter((scan) => scan.result === "VALID").length, 0);

    const settings = await prisma.eventAdmissionSettings.findMany({
      where: { eventId: { in: [eventAId, eventBId] } },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.length, 2);
    assert.ok(settings.every((row) => row.duplicatePolicy === "BLOCK"));
  });
});
