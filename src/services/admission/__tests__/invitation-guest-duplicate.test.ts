/**
 * A guest invitation QR admits once at its own event.
 * A second scan, including another gate, is already used. A different guest
 * on that event can still be admitted once. The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/invitation-guest-duplicate.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/invitation-guest-duplicate.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/invitation-guest-duplicate.db";
const SOURCE_DB = "/tmp/invitation-guest-qr.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-guest-duplicate.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}
process.env.REDIS_URL = "";

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", [SOURCE_DB, `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `guest-duplicate-org-${stamp}`;
const eventTitle = "Event A";
const firstGate = "Main";
const secondGate = "Garden";

describe("invitation guest QR admits once", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";

  after(async () => {
    if (!prisma) return;
    if (eventId) {
      await prisma.qrScan.deleteMany({ where: { eventId } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId } });
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.guest.deleteMany({ where: { eventId } });
      await prisma.eventStaff.deleteMany({ where: { eventId } });
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.auditLog.deleteMany({ where: { userId: organizerId } });
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("admits a guest invitation once and rejects the next scan of that same QR", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-guest-duplicate.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);
    assert.equal(file.includes("invitation-guest-qr.db"), false);
    assert.equal(file.includes("invitation-guest-wrong-event.db"), false);

    const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('events', 'guests', 'qr_codes') ORDER BY name"
    );
    assert.deepEqual(
      tables.map((row) => row.name),
      ["events", "guests", "qr_codes"]
    );

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Gate Organizer", role: "ORGANIZER", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `guest-duplicate-${stamp}`,
        title: eventTitle,
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;
    assert.equal(event.organizerId, organizerId);
    await prisma.eventAdmissionSettings.create({
      data: { eventId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
    });

    const guest = await prisma.guest.create({
      data: { eventId, name: "Invitation guest", status: "INVITED" },
    });
    const otherGuest = await prisma.guest.create({
      data: { eventId, name: "Other guest", status: "INVITED" },
    });
    await qrService.createGuestQr(event.id, guest.id);
    await qrService.createGuestQr(event.id, otherGuest.id);

    const invite = await prisma.qrCode.findFirst({
      where: { guestId: guest.id, type: QR_TYPES.GUEST_INVITE },
      select: { id: true, eventId: true, type: true, token: true },
    });
    const otherInvite = await prisma.qrCode.findFirst({
      where: { guestId: otherGuest.id, type: QR_TYPES.GUEST_INVITE },
      select: { id: true, token: true },
    });
    assert.equal(invite?.eventId, eventId);
    assert.equal(invite?.type, QR_TYPES.GUEST_INVITE);
    assert.equal(Boolean(invite?.token), true);
    assert.equal(Boolean(otherInvite?.token), true);
    assert.equal(invite?.token === otherInvite?.token, false);
    assert.equal(
      await prisma.qrCode.count({ where: { guestId: guest.id, type: QR_TYPES.TICKET } }),
      0
    );
    assert.equal(
      await prisma.qrCode.count({ where: { guestId: otherGuest.id, type: QR_TYPES.TICKET } }),
      0
    );

    const firstScan = await qrService.checkInQr(invite?.token ?? "", eventId, organizerId, firstGate);
    assert.equal(firstScan.status, "valid", `${firstScan.status}:${firstScan.result}`);
    assert.equal(firstScan.result, "VALID");

    const afterFirst = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { status: true, eventId: true },
    });
    assert.equal(afterFirst.status, "CHECKED_IN");
    assert.equal(afterFirst.eventId, eventId);

    const validAfterFirst = await prisma.qrScan.findMany({
      where: { guestId: guest.id, result: "VALID" },
      select: { id: true, gate: true, qrCodeId: true },
    });
    assert.equal(validAfterFirst.length, 1);
    assert.equal(validAfterFirst[0]?.gate, firstGate);
    const firstValidId = validAfterFirst[0]?.id;

    const secondScan = await qrService.checkInQr(invite?.token ?? "", eventId, organizerId, secondGate);
    assert.equal(secondScan.status, "already_checked_in", `${secondScan.status}:${secondScan.result}`);
    assert.equal(secondScan.result, "ALREADY_USED");

    const afterSecond = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { status: true, eventId: true },
    });
    assert.equal(afterSecond.status, "CHECKED_IN");
    assert.equal(afterSecond.eventId, eventId);
    assert.equal(
      await prisma.guest.count({ where: { id: guest.id, status: "CHECKED_IN" } }),
      1
    );

    const validAfterSecond = await prisma.qrScan.findMany({
      where: { guestId: guest.id, result: "VALID" },
      select: { id: true, gate: true },
    });
    assert.equal(validAfterSecond.length, 1);
    assert.equal(validAfterSecond[0]?.id, firstValidId);
    assert.equal(validAfterSecond[0]?.gate, firstGate);

    const duplicateScans = await prisma.qrScan.findMany({
      where: { guestId: guest.id, result: "ALREADY_USED" },
      select: { gate: true },
    });
    assert.equal(duplicateScans.length, 1);
    assert.equal(duplicateScans[0]?.gate, secondGate);

    const otherScan = await qrService.checkInQr(otherInvite?.token ?? "", eventId, organizerId, secondGate);
    assert.equal(otherScan.status, "valid", `${otherScan.status}:${otherScan.result}`);
    assert.equal(otherScan.result, "VALID");

    const otherAfter = await prisma.guest.findUniqueOrThrow({
      where: { id: otherGuest.id },
      select: { status: true },
    });
    assert.equal(otherAfter.status, "CHECKED_IN");
    const otherValid = await prisma.qrScan.count({
      where: { guestId: otherGuest.id, result: "VALID" },
    });
    assert.equal(otherValid, 1);
    assert.equal(
      await prisma.qrScan.count({ where: { guestId: guest.id, result: "VALID" } }),
      1
    );

    const settings = await prisma.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
