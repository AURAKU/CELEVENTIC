/**
 * An individual guest QR is stored for that guest. Issuing a QR for a second
 * guest does not reuse it, and the existing unique rule refuses copying it.
 *
 * DATABASE_URL=file:/tmp/invitation-guest-qr.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/invitations/__tests__/invitation-guest-qr-persist.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/invitation-guest-qr.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-guest-qr.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db") ||
  DATABASE_URL.includes("ticket-wrong-event.db") ||
  DATABASE_URL.includes("ticket-second-gate.db") ||
  DATABASE_URL.includes("invitation-rsvp.db") ||
  DATABASE_URL.includes("invitation-seat.db")
) {
  throw new Error("Refusing to run against a shared database");
}

delete process.env.RESEND_API_KEY;
delete process.env.SMTP_URL;
delete process.env.SENDGRID_API_KEY;

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", ["/tmp/invitation-seat.db", `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `invitation-guest-qr-org-${stamp}`;

describe("invitation guest QR persist", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";

  after(async () => {
    if (!prisma) return;
    if (eventId) {
      await prisma.qrCode.deleteMany({ where: { eventId } });
      await prisma.guest.deleteMany({ where: { eventId } });
      await prisma.invitation.deleteMany({ where: { eventId } });
      await prisma.eventCollaborator.deleteMany({ where: { eventId } });
      await prisma.event.deleteMany({ where: { id: eventId } });
    }
    await prisma.notification.deleteMany({ where: { userId: organizerId } });
    await prisma.auditLog.deleteMany({ where: { userId: organizerId } });
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("stores one guest QR and refuses that QR for a second guest", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-guest-qr.db"), file);
    assert.equal(file.includes("invitation-seat.db"), false);
    assert.equal(file.includes("invitation-rsvp.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);

    const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('guests', 'qr_codes') ORDER BY name"
    );
    assert.deepEqual(
      tables.map((row) => row.name),
      ["guests", "qr_codes"]
    );
    const indexes = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name IN ('guests_qrToken_key', 'qr_codes_token_key') ORDER BY name"
    );
    assert.deepEqual(
      indexes.map((row) => row.name),
      ["guests_qrToken_key", "qr_codes_token_key"]
    );

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Invitation host", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `invitation-guest-qr-${stamp}`,
        title: "Invitation guest QR",
        eventType: "WEDDING",
        hostName: "Invitation host",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    eventId = event.id;
    const invitation = await prisma.invitation.create({
      data: {
        eventId,
        name: "Invitation guest QR",
        slug: `invitation-guest-qr-invite-${stamp}`,
        uniqueLink: `invitation-guest-qr-link-${stamp}`,
        status: "ACTIVE",
      },
    });
    const firstGuest = await prisma.guest.create({
      data: {
        eventId,
        invitationId: invitation.id,
        name: "QR guest one",
        status: "INVITED",
      },
    });
    const secondGuest = await prisma.guest.create({
      data: {
        eventId,
        invitationId: invitation.id,
        name: "QR guest two",
        status: "INVITED",
      },
    });

    const beforeCodes = await prisma.qrCode.count({
      where: { guestId: { in: [firstGuest.id, secondGuest.id] } },
    });
    assert.equal(beforeCodes, 0);

    const firstIssued = await qrService.createGuestQr(event.id, firstGuest.id);
    const firstStored = await prisma.guest.findUnique({
      where: { id: firstGuest.id },
      select: { id: true, qrToken: true },
    });
    const firstCode = await prisma.qrCode.findFirst({
      where: { guestId: firstGuest.id, type: QR_TYPES.GUEST_INVITE },
      select: { id: true, guestId: true, eventId: true, token: true },
    });
    assert.equal(firstStored?.id, firstGuest.id);
    assert.equal(firstCode?.guestId, firstGuest.id);
    assert.equal(firstCode?.eventId, event.id);
    assert.equal(firstStored?.qrToken === firstIssued.token, true);
    assert.equal(firstCode?.token === firstStored?.qrToken, true);
    assert.equal(
      await prisma.qrCode.count({ where: { guestId: firstGuest.id, type: QR_TYPES.GUEST_INVITE } }),
      1
    );
    assert.equal(await prisma.guest.count({ where: { qrToken: firstStored?.qrToken } }), 1);
    assert.equal(await prisma.qrCode.count({ where: { token: firstStored?.qrToken } }), 1);

    const secondIssued = await qrService.createGuestQr(event.id, secondGuest.id);
    const secondStored = await prisma.guest.findUnique({
      where: { id: secondGuest.id },
      select: { id: true, qrToken: true },
    });
    const secondCode = await prisma.qrCode.findFirst({
      where: { guestId: secondGuest.id, type: QR_TYPES.GUEST_INVITE },
      select: { id: true, guestId: true, token: true },
    });
    const firstStill = await prisma.guest.findUnique({
      where: { id: firstGuest.id },
      select: { qrToken: true },
    });
    assert.equal(secondStored?.id, secondGuest.id);
    assert.equal(secondCode?.guestId, secondGuest.id);
    assert.equal(secondStored?.qrToken === secondIssued.token, true);
    assert.equal(secondCode?.token === secondStored?.qrToken, true);
    assert.equal(secondStored?.qrToken === firstStored?.qrToken, false);
    assert.equal(secondCode?.token === firstCode?.token, false);
    assert.equal(secondCode?.id === firstCode?.id, false);
    assert.equal(firstStill?.qrToken === firstStored?.qrToken, true);
    assert.equal(await prisma.guest.count({ where: { qrToken: firstStored?.qrToken } }), 1);
    assert.equal(
      await prisma.guest.count({ where: { id: secondGuest.id, qrToken: firstStored?.qrToken } }),
      0
    );
    assert.equal(
      await prisma.qrCode.count({ where: { guestId: secondGuest.id, token: firstStored?.qrToken } }),
      0
    );

    let guestCopyRefused = false;
    try {
      await prisma.$executeRaw`
        UPDATE guests
        SET qrToken = (SELECT qrToken FROM guests WHERE id = ${firstGuest.id})
        WHERE id = ${secondGuest.id}
      `;
    } catch (error) {
      guestCopyRefused = error instanceof Error && error.message.includes("UNIQUE constraint failed");
    }
    assert.equal(guestCopyRefused, true);

    let codeCopyRefused = false;
    try {
      await prisma.$executeRaw`
        UPDATE qr_codes
        SET token = (
          SELECT token FROM qr_codes
          WHERE guestId = ${firstGuest.id} AND type = ${QR_TYPES.GUEST_INVITE}
        )
        WHERE guestId = ${secondGuest.id} AND type = ${QR_TYPES.GUEST_INVITE}
      `;
    } catch (error) {
      codeCopyRefused = error instanceof Error && error.message.includes("UNIQUE constraint failed");
    }
    assert.equal(codeCopyRefused, true);

    const firstAfterRefuse = await prisma.guest.findUnique({
      where: { id: firstGuest.id },
      select: { qrToken: true },
    });
    const secondAfterRefuse = await prisma.guest.findUnique({
      where: { id: secondGuest.id },
      select: { qrToken: true },
    });
    const firstCodeAfter = await prisma.qrCode.findFirst({
      where: { id: firstCode?.id },
      select: { guestId: true, token: true },
    });
    const secondCodeAfter = await prisma.qrCode.findFirst({
      where: { id: secondCode?.id },
      select: { guestId: true, token: true },
    });
    assert.equal(firstAfterRefuse?.qrToken === firstStored?.qrToken, true);
    assert.equal(secondAfterRefuse?.qrToken === secondStored?.qrToken, true);
    assert.equal(secondAfterRefuse?.qrToken === firstStored?.qrToken, false);
    assert.equal(firstCodeAfter?.guestId, firstGuest.id);
    assert.equal(firstCodeAfter?.token === firstStored?.qrToken, true);
    assert.equal(secondCodeAfter?.guestId, secondGuest.id);
    assert.equal(secondCodeAfter?.token === secondStored?.qrToken, true);
    assert.equal(await prisma.guest.count({ where: { qrToken: firstStored?.qrToken } }), 1);
    assert.equal(await prisma.qrCode.count({ where: { token: firstStored?.qrToken } }), 1);
  });
});
