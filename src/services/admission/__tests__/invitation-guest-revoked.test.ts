/**
 * A guest invitation admits once. Revoking that admission credential with the
 * existing revoke keeps the invitation from minting a replacement or checking
 * the guest in again. The invitation token and duplicatePolicy BLOCK stay put.
 *
 * DATABASE_URL=file:/tmp/invitation-guest-revoked.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/invitation-guest-revoked.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/invitation-guest-revoked.db";
const SOURCE_DB = "/tmp/invitation-guest-qr.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-guest-revoked.db");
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
const organizerId = `guest-revoked-org-${stamp}`;
const eventTitle = "Event A";
const gate = "Main";

function sameStoredSecret(left: string | null | undefined, right: string | null | undefined) {
  return Boolean(left) && left === right;
}

describe("revoked guest admission is not replaced", { concurrency: 1 }, () => {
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

  it("does not mint a replacement admission when a revoked guest scans the same invitation", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-guest-revoked.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);
    assert.equal(file.includes("invitation-guest-qr.db"), false);
    assert.equal(file.includes("invitation-guest-duplicate.db"), false);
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
        slug: `guest-revoked-${stamp}`,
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
    await qrService.createGuestQr(event.id, guest.id);

    const invite = await prisma.qrCode.findFirst({
      where: { guestId: guest.id, type: QR_TYPES.GUEST_INVITE },
      select: { id: true, eventId: true, type: true, token: true, isRevoked: true },
    });
    const guestBeforeScan = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { qrToken: true, status: true },
    });
    assert.equal(invite?.eventId, eventId);
    assert.equal(invite?.type, QR_TYPES.GUEST_INVITE);
    assert.equal(invite?.isRevoked, false);
    assert.equal(sameStoredSecret(invite?.token, guestBeforeScan.qrToken), true);
    assert.equal(guestBeforeScan.status, "INVITED");
    const invitationToken = invite?.token ?? "";
    const inviteId = invite?.id ?? "";

    const firstScan = await qrService.checkInQr(invitationToken, eventId, organizerId, gate);
    assert.equal(firstScan.status, "valid");
    assert.equal(firstScan.result, "VALID");

    const afterFirst = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { status: true, eventId: true, qrToken: true },
    });
    assert.equal(afterFirst.status, "CHECKED_IN");
    assert.equal(afterFirst.eventId, eventId);
    assert.equal(sameStoredSecret(afterFirst.qrToken, invitationToken), true);

    const admissionsAfterFirst = await prisma.qrCode.findMany({
      where: { guestId: guest.id, eventId, type: QR_TYPES.GUEST_ADMISSION },
      select: { id: true, token: true, isRevoked: true, revokedAt: true },
    });
    assert.equal(admissionsAfterFirst.length, 1);
    assert.equal(admissionsAfterFirst[0]?.isRevoked, false);
    assert.equal(admissionsAfterFirst[0]?.revokedAt, null);
    assert.equal(admissionsAfterFirst[0]?.id === inviteId, false);
    const admissionId = admissionsAfterFirst[0]?.id ?? "";
    const admissionToken = admissionsAfterFirst[0]?.token ?? "";
    assert.equal(sameStoredSecret(admissionToken, invitationToken), false);

    const validAfterFirst = await prisma.qrScan.findMany({
      where: { guestId: guest.id, result: "VALID" },
      select: { id: true, qrCodeId: true, gate: true },
    });
    assert.equal(validAfterFirst.length, 1);
    assert.equal(validAfterFirst[0]?.qrCodeId, admissionId);
    assert.equal(validAfterFirst[0]?.gate, gate);
    const firstValidId = validAfterFirst[0]?.id ?? "";

    const revoked = await qrService.revokeToken(admissionToken, organizerId);
    assert.equal(revoked?.id, admissionId);
    const storedRevoked = await prisma.qrCode.findUniqueOrThrow({
      where: { id: admissionId },
      select: { id: true, isRevoked: true, revokedAt: true, token: true, type: true },
    });
    assert.equal(storedRevoked.isRevoked, true);
    assert.equal(storedRevoked.revokedAt instanceof Date, true);
    assert.equal(storedRevoked.type, QR_TYPES.GUEST_ADMISSION);
    assert.equal(sameStoredSecret(storedRevoked.token, admissionToken), true);
    assert.equal(
      await prisma.qrCode.count({
        where: { guestId: guest.id, eventId, type: QR_TYPES.GUEST_ADMISSION },
      }),
      1
    );

    const inviteBeforeRescan = await prisma.qrCode.findUniqueOrThrow({
      where: { id: inviteId },
      select: { token: true, isRevoked: true, type: true },
    });
    assert.equal(sameStoredSecret(inviteBeforeRescan.token, invitationToken), true);
    assert.equal(inviteBeforeRescan.isRevoked, false);
    assert.equal(inviteBeforeRescan.type, QR_TYPES.GUEST_INVITE);

    const secondScan = await qrService.checkInQr(invitationToken, eventId, organizerId, gate);
    assert.equal(secondScan.status, "wrong_pass");
    assert.equal(secondScan.result, "INVALID");
    assert.equal(secondScan.qrType, QR_TYPES.GUEST_INVITE);
    assert.equal(
      secondScan.feedback,
      "This is an invitation QR, not an admission pass. Ask the guest for their Admission QR or 4-digit gate code."
    );

    const afterSecond = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { status: true, eventId: true, qrToken: true },
    });
    assert.equal(afterSecond.status, "CHECKED_IN");
    assert.equal(afterSecond.eventId, eventId);
    assert.equal(sameStoredSecret(afterSecond.qrToken, invitationToken), true);
    assert.equal(
      await prisma.guest.count({ where: { id: guest.id, status: "CHECKED_IN" } }),
      1
    );

    const admissionsAfterSecond = await prisma.qrCode.findMany({
      where: { guestId: guest.id, eventId, type: QR_TYPES.GUEST_ADMISSION },
      select: { id: true, token: true, isRevoked: true },
    });
    assert.equal(admissionsAfterSecond.length, 1);
    assert.equal(admissionsAfterSecond[0]?.id, admissionId);
    assert.equal(admissionsAfterSecond[0]?.isRevoked, true);
    assert.equal(sameStoredSecret(admissionsAfterSecond[0]?.token, admissionToken), true);
    assert.equal(
      await prisma.qrCode.count({
        where: {
          guestId: guest.id,
          eventId,
          type: QR_TYPES.GUEST_ADMISSION,
          isRevoked: false,
        },
      }),
      0
    );

    const inviteAfter = await prisma.qrCode.findUniqueOrThrow({
      where: { id: inviteId },
      select: { token: true, type: true, isRevoked: true },
    });
    assert.equal(sameStoredSecret(inviteAfter.token, invitationToken), true);
    assert.equal(inviteAfter.type, QR_TYPES.GUEST_INVITE);
    assert.equal(inviteAfter.isRevoked, false);

    const validAfterSecond = await prisma.qrScan.findMany({
      where: { guestId: guest.id, result: "VALID" },
      select: { id: true, qrCodeId: true },
    });
    assert.equal(validAfterSecond.length, 1);
    assert.equal(validAfterSecond[0]?.id, firstValidId);
    assert.equal(validAfterSecond[0]?.qrCodeId, admissionId);

    const invalidScans = await prisma.qrScan.findMany({
      where: { guestId: guest.id, result: "INVALID" },
      select: { qrCodeId: true },
    });
    assert.equal(invalidScans.length, 1);
    assert.equal(invalidScans[0]?.qrCodeId, inviteId);

    const settings = await prisma.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
