/**
 * A published invitation thank-you is readable for the event that owns it.
 * Another event's read does not return that message.
 *
 * DATABASE_URL=file:/tmp/invitation-thanks.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/invitations/__tests__/invitation-thank-you-read.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/invitation-thanks.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-thanks.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db") ||
  DATABASE_URL.includes("ticket-wrong-event.db") ||
  DATABASE_URL.includes("ticket-second-gate.db") ||
  DATABASE_URL.includes("invitation-rsvp.db") ||
  DATABASE_URL.includes("invitation-seat.db") ||
  DATABASE_URL.includes("invitation-guest-qr.db")
) {
  throw new Error("Refusing to run against a shared database");
}

delete process.env.RESEND_API_KEY;
delete process.env.SMTP_URL;
delete process.env.SENDGRID_API_KEY;

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", ["/tmp/invitation-guest-qr.db", `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `invitation-thanks-org-${stamp}`;
const OWNER_MESSAGE = "Gratitude kept for this celebration.";

describe("invitation thank-you read", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  const eventIds: string[] = [];

  after(async () => {
    if (!prisma) return;
    if (eventIds.length) {
      await prisma.thankYouPage.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.invitation.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventCollaborator.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    }
    await prisma.notification.deleteMany({ where: { userId: organizerId } });
    await prisma.auditLog.deleteMany({ where: { userId: organizerId } });
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("returns the owning event thank-you and not another event's message", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { thankYouService } = await import("@/services/thank-you/thank-you.service");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-thanks.db"), file);
    assert.equal(file.includes("invitation-guest-qr.db"), false);
    assert.equal(file.includes("invitation-seat.db"), false);
    assert.equal(file.includes("invitation-rsvp.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);

    const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'thank_you_pages'"
    );
    assert.equal(tables.length, 1);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Invitation host", updatedAt: now },
    });

    const owner = await prisma.event.create({
      data: {
        slug: `invitation-thanks-owner-${stamp}`,
        title: "Owning celebration",
        eventType: "WEDDING",
        hostName: "Invitation host",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        status: "PUBLISHED",
        organizerId,
      },
    });
    const other = await prisma.event.create({
      data: {
        slug: `invitation-thanks-other-${stamp}`,
        title: "Other celebration",
        eventType: "WEDDING",
        hostName: "Invitation host",
        startDate: new Date("2027-07-14T16:00:00.000Z"),
        status: "PUBLISHED",
        organizerId,
      },
    });
    eventIds.push(owner.id, other.id);

    await prisma.invitation.create({
      data: {
        eventId: owner.id,
        name: "Owning celebration",
        slug: `invitation-thanks-owner-invite-${stamp}`,
        uniqueLink: `invitation-thanks-owner-link-${stamp}`,
        status: "ACTIVE",
      },
    });
    await prisma.invitation.create({
      data: {
        eventId: other.id,
        name: "Other celebration",
        slug: `invitation-thanks-other-invite-${stamp}`,
        uniqueLink: `invitation-thanks-other-link-${stamp}`,
        status: "ACTIVE",
      },
    });

    await thankYouService.update(owner.id, { message: OWNER_MESSAGE });
    await thankYouService.publish(owner.id, organizerId);

    const ownerPage = await thankYouService.getPublishedBySlug(owner.slug);
    const ownerPublic = thankYouService.formatPublicPage(ownerPage);
    assert.equal(ownerPublic?.eventId, owner.id);
    assert.equal(ownerPublic?.message, OWNER_MESSAGE);
    assert.equal(ownerPublic?.status, "PUBLISHED");

    const otherPage = await thankYouService.getPublishedBySlug(other.slug);
    const otherPublic = thankYouService.formatPublicPage(otherPage);
    assert.equal(otherPage, null);
    assert.equal(otherPublic, null);
  });
});
