/**
 * An assigned invitation table and seat is stored and readable for that guest.
 * A second guest is refused the same seat by the existing assignment rule.
 *
 * DATABASE_URL=file:/tmp/invitation-seat.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/invitations/__tests__/invitation-seat-persist.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/invitation-seat.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-seat.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db") ||
  DATABASE_URL.includes("ticket-wrong-event.db") ||
  DATABASE_URL.includes("ticket-second-gate.db") ||
  DATABASE_URL.includes("invitation-rsvp.db")
) {
  throw new Error("Refusing to run against a shared database");
}

delete process.env.RESEND_API_KEY;
delete process.env.SMTP_URL;
delete process.env.SENDGRID_API_KEY;

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", ["/tmp/invitation-rsvp.db", `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `invitation-seat-org-${stamp}`;
const TABLE = "Table 12";
const SEAT = "5";

describe("invitation seat persist", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventId = "";
  let planId = "";

  after(async () => {
    if (!prisma) return;
    if (planId) {
      await prisma.seatingAssignment.deleteMany({ where: { seatingPlanId: planId } });
      await prisma.seatingPlan.deleteMany({ where: { id: planId } });
    }
    if (eventId) {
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

  it("stores one guest table and seat and refuses that seat to a second guest", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { seatingService } = await import("@/services/seating/seating.service");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-seat.db"), file);
    assert.equal(file.includes("invitation-rsvp.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("integration-test.db"), false);

    const tables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name IN ('seating_plans', 'seating_assignments') ORDER BY name"
    );
    assert.deepEqual(
      tables.map((row) => row.name),
      ["seating_assignments", "seating_plans"]
    );

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Invitation host", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `invitation-seat-${stamp}`,
        title: "Invitation seating",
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
        name: "Invitation seating",
        slug: `invitation-seat-invite-${stamp}`,
        uniqueLink: `invitation-seat-link-${stamp}`,
        status: "ACTIVE",
      },
    });
    const firstGuest = await prisma.guest.create({
      data: {
        eventId,
        invitationId: invitation.id,
        name: "Seat guest one",
        status: "INVITED",
      },
    });
    const secondGuest = await prisma.guest.create({
      data: {
        eventId,
        invitationId: invitation.id,
        name: "Seat guest two",
        status: "INVITED",
      },
    });

    const plan = await seatingService.upsertPlan(event.id, "Reception", {
      tables: [{ id: "t12", label: TABLE, capacity: 8, zone: "Garden" }],
      status: "published",
    });
    planId = plan.id;

    const before = await prisma.seatingAssignment.count({ where: { guestId: firstGuest.id } });
    assert.equal(before, 0);

    await seatingService.upsertGuestAssignment(plan.id, event.id, {
      guestId: firstGuest.id,
      tableNumber: TABLE,
      seatLabel: SEAT,
      zone: "Garden",
    });

    const stored = await prisma.seatingAssignment.findMany({
      where: { guestId: firstGuest.id, seatingPlanId: plan.id },
      select: { id: true, guestId: true, tableNumber: true, seatLabel: true },
    });
    assert.equal(stored.length, 1);
    assert.equal(stored[0]?.guestId, firstGuest.id);
    assert.equal(stored[0]?.tableNumber, TABLE);
    assert.equal(stored[0]?.seatLabel, SEAT);

    const readable = await seatingService.lookupByGuestId(firstGuest.id);
    assert.equal(readable?.guest.id, firstGuest.id);
    assert.equal(readable?.assignment?.tableNumber, TABLE);
    assert.equal(readable?.assignment?.seatLabel, SEAT);

    await assert.rejects(
      () =>
        seatingService.upsertGuestAssignment(plan.id, event.id, {
          guestId: secondGuest.id,
          tableNumber: TABLE,
          seatLabel: SEAT,
          zone: "Garden",
        }),
      (error: unknown) => {
        assert.ok(error instanceof Error);
        assert.equal(error.message, `Seat ${SEAT} at ${TABLE} is already assigned`);
        return true;
      }
    );

    const secondStored = await prisma.seatingAssignment.findMany({
      where: { guestId: secondGuest.id },
      select: { id: true, guestId: true, tableNumber: true, seatLabel: true },
    });
    assert.equal(secondStored.length, 0);
    const secondReadable = await seatingService.lookupByGuestId(secondGuest.id);
    assert.equal(secondReadable?.guest.id, secondGuest.id);
    assert.equal(secondReadable?.assignment, null);

    const still = await prisma.seatingAssignment.findMany({
      where: { guestId: firstGuest.id, seatingPlanId: plan.id },
      select: { guestId: true, tableNumber: true, seatLabel: true },
    });
    assert.equal(still.length, 1);
    assert.equal(still[0]?.tableNumber, TABLE);
    assert.equal(still[0]?.seatLabel, SEAT);
  });
});
