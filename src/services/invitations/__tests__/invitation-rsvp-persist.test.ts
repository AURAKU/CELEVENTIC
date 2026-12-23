/**
 * A submitted invitation RSVP is stored as one row. A repeat submit for the
 * same guest follows the existing duplicate rule and does not add a second row.
 *
 * DATABASE_URL=file:/tmp/invitation-rsvp.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/invitations/__tests__/invitation-rsvp-persist.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/invitation-rsvp.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-rsvp.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db") ||
  DATABASE_URL.includes("ticket-wrong-event.db") ||
  DATABASE_URL.includes("ticket-second-gate.db")
) {
  throw new Error("Refusing to run against a shared database");
}

delete process.env.RESEND_API_KEY;
delete process.env.SMTP_URL;
delete process.env.SENDGRID_API_KEY;

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", ["/tmp/ticket-wrong-event.db", `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `invitation-rsvp-org-${stamp}`;

describe("invitation RSVP persist", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";

  after(async () => {
    if (!prisma) return;
    if (eventId) {
      await prisma.rsvp.deleteMany({ where: { guest: { eventId } } });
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

  it("stores one RSVP row and a repeat submit does not add a second row", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { invitationService } = await import("@/services/invitations/invitation.service");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-rsvp.db"), file);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);

    const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'rsvps'"
    );
    assert.equal(tables.length, 1);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Invitation host", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `invitation-rsvp-${stamp}`,
        title: "Invitation RSVP",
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
        name: "Invitation RSVP",
        slug: `invitation-rsvp-invite-${stamp}`,
        uniqueLink: `invitation-rsvp-link-${stamp}`,
        status: "ACTIVE",
      },
    });
    const guest = await prisma.guest.create({
      data: {
        eventId,
        invitationId: invitation.id,
        name: "Invitation guest",
        status: "INVITED",
      },
    });

    const before = await prisma.rsvp.count({ where: { guestId: guest.id } });
    assert.equal(before, 0);

    const first = await invitationService.submitRsvp(guest.id, "ACCEPTED", "Attending");
    const stored = await prisma.rsvp.findMany({
      where: { guestId: guest.id },
      select: { id: true, guestId: true, response: true, message: true },
    });
    assert.equal(stored.length, 1);
    assert.equal(stored[0]?.id, first.id);
    assert.equal(stored[0]?.guestId, guest.id);
    assert.equal(stored[0]?.response, "ACCEPTED");
    assert.equal(stored[0]?.message, "Attending");
    const guestAfter = await prisma.guest.findUnique({
      where: { id: guest.id },
      select: { status: true },
    });
    assert.equal(guestAfter?.status, "ACCEPTED");

    const second = await invitationService.submitRsvp(guest.id, "ACCEPTED", "Attending");
    const afterRepeat = await prisma.rsvp.count({ where: { guestId: guest.id } });
    assert.equal(afterRepeat, 1);
    assert.equal(second.id, first.id);
    const still = await prisma.rsvp.findMany({
      where: { guestId: guest.id },
      select: { id: true, response: true, message: true },
    });
    assert.equal(still.length, 1);
    assert.equal(still[0]?.response, "ACCEPTED");
    assert.equal(still[0]?.message, "Attending");
  });
});
