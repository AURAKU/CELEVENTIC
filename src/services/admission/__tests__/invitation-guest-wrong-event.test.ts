/**
 * A guest invitation QR issued for event A is rejected when scanned for event B.
 * Staff assigned only to event B, and a user with no assignment, cannot check
 * that guest in on event A. The guest stays unadmitted.
 *
 * DATABASE_URL=file:/tmp/invitation-guest-wrong-event.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/invitation-guest-wrong-event.test.ts
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";
import { randomUUID } from "node:crypto";
import { rmSync } from "node:fs";
import { after, describe, it } from "node:test";
import type { PrismaClient, UserRole } from "@prisma/client";

const DB_MARK = "/tmp/invitation-guest-wrong-event.db";
const SOURCE_DB = "/tmp/invitation-guest-qr.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/invitation-guest-wrong-event.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}
process.env.REDIS_URL = "";

const require = createRequire(import.meta.url);
const nextAuthNext = require("next-auth/next") as {
  getServerSession: (options?: unknown) => Promise<{ user?: { id?: string; role?: UserRole } } | null>;
};

let actorSession: { user: { id: string; role: UserRole } } | null = null;
nextAuthNext.getServerSession = async () => actorSession;

for (const suffix of ["", "-wal", "-shm"]) {
  rmSync(`${DB_MARK}${suffix}`, { force: true });
}
execFileSync("sqlite3", [SOURCE_DB, `VACUUM INTO '${DB_MARK}'`]);

const stamp = randomUUID();
const organizerId = `guest-wrong-event-org-${stamp}`;
const scannerId = `guest-wrong-event-staff-${stamp}`;
const unassignedId = `guest-wrong-event-none-${stamp}`;
const eventATitle = "Event A";
const eventBTitle = "Event B";
const gate = "Main";

describe("invitation guest QR wrong event", { concurrency: 1 }, () => {
  let prisma: PrismaClient | null = null;
  let eventAId = "";
  let eventBId = "";

  after(async () => {
    if (!prisma) return;
    const eventIds = [eventAId, eventBId].filter(Boolean);
    const userIds = [organizerId, scannerId, unassignedId];
    if (eventIds.length) {
      await prisma.qrScan.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventActivityLog.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.qrCode.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.guest.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventStaff.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    }
    await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("rejects a guest invitation QR at another event and refuses staff who are not assigned to it", async () => {
    const { getServerSession } = await import("next-auth");
    actorSession = { user: { id: "session-probe", role: "STAFF" } };
    const probed = await getServerSession();
    assert.equal(probed?.user?.id, "session-probe");
    actorSession = null;

    const { POST } = await import("@/app/api/qr/check-in/route");
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("invitation-guest-wrong-event.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("prisma/dev.db"), false);
    assert.equal(file.includes("invitation-guest-qr.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);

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
    await prisma.user.create({
      data: { id: scannerId, name: "Event B Scanner", role: "STAFF", updatedAt: now },
    });
    await prisma.user.create({
      data: { id: unassignedId, name: "Unassigned Staff", role: "STAFF", updatedAt: now },
    });

    const eventA = await prisma.event.create({
      data: {
        slug: `guest-wrong-event-a-${stamp}`,
        title: eventATitle,
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    const eventB = await prisma.event.create({
      data: {
        slug: `guest-wrong-event-b-${stamp}`,
        title: eventBTitle,
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T18:00:00.000Z"),
        organizerId,
      },
    });
    eventAId = eventA.id;
    eventBId = eventB.id;
    await prisma.eventStaff.create({
      data: { eventId: eventBId, userId: scannerId, role: "scanner", isActive: true },
    });
    await prisma.eventAdmissionSettings.createMany({
      data: [
        { eventId: eventAId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
        { eventId: eventBId, duplicatePolicy: "BLOCK", fastAdmissionMode: false },
      ],
    });

    const activeAssignments = await prisma.eventStaff.findMany({
      where: { userId: scannerId, isActive: true },
      select: { eventId: true },
    });
    assert.equal(activeAssignments.length, 1);
    assert.equal(activeAssignments[0]?.eventId, eventBId);
    assert.equal(await prisma.eventStaff.count({ where: { userId: unassignedId } }), 0);
    assert.equal(await prisma.eventStaff.count({ where: { userId: scannerId, eventId: eventAId } }), 0);

    const guest = await prisma.guest.create({
      data: { eventId: eventAId, name: "Invitation guest", status: "INVITED" },
    });
    const issued = await qrService.createGuestQr(eventA.id, guest.id);
    const invite = await prisma.qrCode.findFirst({
      where: { guestId: guest.id, type: QR_TYPES.GUEST_INVITE },
      select: { id: true, eventId: true, type: true, token: true },
    });
    const storedGuest = await prisma.guest.findUnique({
      where: { id: guest.id },
      select: { status: true, eventId: true, qrToken: true, updatedAt: true },
    });
    assert.equal(invite?.eventId, eventAId);
    assert.equal(invite?.type, QR_TYPES.GUEST_INVITE);
    assert.equal(invite?.token === issued.token, true);
    assert.equal(storedGuest?.qrToken === issued.token, true);
    assert.equal(storedGuest?.status, "INVITED");
    assert.equal(storedGuest?.eventId, eventAId);
    assert.equal(
      await prisma.qrCode.count({ where: { guestId: guest.id, type: QR_TYPES.TICKET } }),
      0
    );

    const rejected = await qrService.checkInQr(issued.token, eventBId, organizerId, gate);
    assert.equal(rejected.status, "wrong_event");
    assert.equal(rejected.result, "WRONG_EVENT");
    assert.equal(rejected.qrType, QR_TYPES.GUEST_INVITE);
    assert.equal(
      rejected.feedback,
      `This QR belongs to “${eventATitle}”, not “${eventBTitle}”. Please use a pass issued for this gate’s event.`
    );

    const afterWrongEvent = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { status: true, eventId: true, updatedAt: true },
    });
    assert.equal(afterWrongEvent.status, "INVITED");
    assert.equal(afterWrongEvent.eventId, eventAId);
    assert.equal(afterWrongEvent.updatedAt.getTime(), storedGuest?.updatedAt.getTime());
    assert.equal(
      await prisma.guest.count({ where: { id: guest.id, status: "CHECKED_IN" } }),
      0
    );

    const scans = await prisma.qrScan.findMany({
      where: { qrCodeId: invite?.id },
      select: { result: true, eventId: true },
    });
    assert.equal(scans.length, 1);
    assert.equal(scans[0]?.result, "WRONG_EVENT");
    assert.equal(scans[0]?.eventId === eventBId, false);
    assert.equal(scans.filter((scan) => scan.result === "VALID").length, 0);
    assert.equal(await prisma.qrScan.count({ where: { eventId: eventBId, result: "VALID" } }), 0);
    assert.equal(await prisma.qrScan.count({ where: { eventId: eventBId } }), 0);

    async function denyAdmit(userId: string) {
      actorSession = { user: { id: userId, role: "STAFF" } };
      const response = await POST(
        new Request("http://127.0.0.1/api/qr/check-in", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token: issued.token, eventId: eventAId, gate }),
        })
      );
      const body = (await response.json()) as {
        success?: boolean;
        status?: string;
        error?: string;
        data?: unknown;
      };
      assert.equal(response.status, 403);
      assert.equal(body.success, false);
      assert.equal(body.status, "unauthorized");
      assert.equal(body.error, "You do not have permission to work this gate");
      assert.equal(body.data, undefined);
    }

    await denyAdmit(scannerId);
    await denyAdmit(unassignedId);
    actorSession = null;

    const afterDeny = await prisma.guest.findUniqueOrThrow({
      where: { id: guest.id },
      select: { status: true, eventId: true, updatedAt: true },
    });
    assert.equal(afterDeny.status, "INVITED");
    assert.equal(afterDeny.eventId, eventAId);
    assert.equal(afterDeny.updatedAt.getTime(), storedGuest?.updatedAt.getTime());
    assert.equal(
      await prisma.guest.count({ where: { id: guest.id, status: "CHECKED_IN" } }),
      0
    );
    assert.equal(await prisma.qrScan.count({ where: { qrCodeId: invite?.id } }), 1);
    assert.equal(
      await prisma.qrScan.count({ where: { qrCodeId: invite?.id, result: "VALID" } }),
      0
    );
    assert.equal(await prisma.qrScan.count({ where: { eventId: eventBId, result: "VALID" } }), 0);
    assert.equal(await prisma.qrScan.count({ where: { eventId: eventAId, result: "VALID" } }), 0);

    const settings = await prisma.eventAdmissionSettings.findMany({
      where: { eventId: { in: [eventAId, eventBId] } },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.length, 2);
    assert.ok(settings.every((row) => row.duplicatePolicy === "BLOCK"));
  });
});
