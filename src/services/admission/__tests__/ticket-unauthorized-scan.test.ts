/**
 * A staff user whose active scanner assignment is only for event A cannot
 * admit a pass at event B. A user with no scanner assignment cannot admit
 * either. The guest stays unchecked-in. The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/ticket-unauthorized-scan.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/ticket-unauthorized-scan.test.ts
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes, randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { PrismaClient, UserRole } from "@prisma/client";

const DB_MARK = "/tmp/ticket-unauthorized-scan.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/ticket-unauthorized-scan.db");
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

const stamp = randomUUID();
const organizerId = `unauth-scan-org-${stamp}`;
const scannerId = `unauth-scan-staff-${stamp}`;
const unassignedId = `unauth-scan-none-${stamp}`;
const gate = "Main";

function admissionToken(): string {
  return randomBytes(18).toString("base64url");
}

describe("unauthorized scanner admission", { concurrency: 1 }, () => {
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
      await prisma.ticketOrder.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.guest.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.ticket.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventStaff.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.eventAdmissionSettings.deleteMany({ where: { eventId: { in: eventIds } } });
      await prisma.event.deleteMany({ where: { id: { in: eventIds } } });
    }
    await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.$disconnect();
  });

  it("refuses an other-event scanner and an unassigned user, leaving the guest unchecked-in", async () => {
    const { getServerSession } = await import("next-auth");
    actorSession = { user: { id: "session-probe", role: "STAFF" } };
    const probed = await getServerSession();
    assert.equal(probed?.user?.id, "session-probe");
    actorSession = null;

    const { POST } = await import("@/app/api/qr/check-in/route");
    const { prisma: client } = await import("@/lib/prisma");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-unauthorized-scan.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Gate Organizer", role: "ORGANIZER", updatedAt: now },
    });
    await prisma.user.create({
      data: { id: scannerId, name: "Event A Scanner", role: "STAFF", updatedAt: now },
    });
    await prisma.user.create({
      data: { id: unassignedId, name: "Unassigned Staff", role: "STAFF", updatedAt: now },
    });

    const eventA = await prisma.event.create({
      data: {
        slug: `unauth-scan-a-${stamp}`,
        title: "Event A",
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T16:00:00.000Z"),
        organizerId,
      },
    });
    const eventB = await prisma.event.create({
      data: {
        slug: `unauth-scan-b-${stamp}`,
        title: "Event B",
        eventType: "CONCERT",
        hostName: "Gate Organizer",
        startDate: new Date("2027-06-14T18:00:00.000Z"),
        organizerId,
      },
    });
    eventAId = eventA.id;
    eventBId = eventB.id;
    await prisma.eventStaff.create({
      data: { eventId: eventAId, userId: scannerId, role: "scanner", isActive: true },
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
    assert.equal(activeAssignments[0]?.eventId, eventAId);
    assert.equal(await prisma.eventStaff.count({ where: { userId: unassignedId } }), 0);

    const holder = await prisma.guest.create({
      data: { eventId: eventBId, name: "Pass holder" },
    });
    const ticket = await prisma.ticket.create({
      data: {
        eventId: eventBId,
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
    const passToken = admissionToken();
    const pass = await prisma.qrCode.create({
      data: {
        eventId: eventBId,
        guestId: holder.id,
        ticketId: ticket.id,
        token: passToken,
        type: QR_TYPES.TICKET,
      },
    });

    const before = await prisma.guest.findUniqueOrThrow({
      where: { id: holder.id },
      select: { status: true, updatedAt: true },
    });
    assert.equal(before.status, "INVITED");

    async function denyAdmit(userId: string) {
      actorSession = { user: { id: userId, role: "STAFF" } };
      const response = await POST(
        new Request("http://127.0.0.1/api/qr/check-in", {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ token: passToken, eventId: eventBId, gate }),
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

    const after = await prisma.guest.findUniqueOrThrow({
      where: { id: holder.id },
      select: { status: true, eventId: true, updatedAt: true },
    });
    assert.equal(after.status, "INVITED");
    assert.equal(after.eventId, eventBId);
    assert.equal(after.updatedAt.getTime(), before.updatedAt.getTime());
    assert.equal(
      await prisma.guest.count({ where: { id: holder.id, status: "CHECKED_IN" } }),
      0
    );

    const storedTicket = await prisma.ticket.findUniqueOrThrow({
      where: { id: ticket.id },
      select: { status: true },
    });
    assert.equal(storedTicket.status, "PAID");
    assert.equal(await prisma.qrScan.count({ where: { qrCodeId: pass.id } }), 0);
    assert.equal(
      await prisma.qrScan.count({ where: { qrCodeId: pass.id, result: "VALID" } }),
      0
    );

    const settings = await prisma.eventAdmissionSettings.findMany({
      where: { eventId: { in: [eventAId, eventBId] } },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.length, 2);
    assert.ok(settings.every((row) => row.duplicatePolicy === "BLOCK"));
  });
});
