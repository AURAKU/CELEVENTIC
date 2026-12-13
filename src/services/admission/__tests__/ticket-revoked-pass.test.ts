/**
 * A revoked ticket pass is rejected at the gate. The guest stays unchecked-in.
 * The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/ticket-revoked-pass.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/ticket-revoked-pass.test.ts
 */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/ticket-revoked-pass.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/ticket-revoked-pass.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}

const stamp = randomUUID();
const organizerId = `revoked-pass-org-${stamp}`;
const gate = "Main";

function admissionToken(): string {
  return randomBytes(18).toString("base64url");
}

describe("revoked ticket admission", { concurrency: 1 }, () => {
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
    await prisma.auditLog.deleteMany({ where: { userId: organizerId } });
    await prisma.user.deleteMany({ where: { id: organizerId } });
    await prisma.$disconnect();
  });

  it("rejects a revoked ticket pass and leaves the guest unchecked-in", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-revoked-pass.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Gate Organizer", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `revoked-pass-${stamp}`,
        title: "Revoked Pass",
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

    const holder = await prisma.guest.create({
      data: { eventId, name: "Pass holder" },
    });
    const ticket = await prisma.ticket.create({
      data: {
        eventId,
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
        eventId,
        guestId: holder.id,
        ticketId: ticket.id,
        token: admissionToken(),
        type: QR_TYPES.TICKET,
      },
    });

    const revoked = await qrService.revokeToken(pass.token, organizerId);
    assert.equal(revoked?.id, pass.id);
    const stored = await prisma.qrCode.findUnique({
      where: { id: pass.id },
      select: { isRevoked: true },
    });
    assert.equal(stored?.isRevoked, true);

    const rejected = await qrService.checkInQr(pass.token, eventId, organizerId, gate);
    assert.equal(rejected.status, "revoked");
    assert.equal(rejected.result, "INVALID");
    assert.equal(rejected.feedback, "This pass has been revoked and cannot be used for entry.");

    const guest = await prisma.guest.findUnique({
      where: { id: holder.id },
      select: { status: true, eventId: true },
    });
    assert.equal(guest?.status, "INVITED");
    assert.equal(guest?.eventId, eventId);

    const checkedIn = await prisma.guest.count({
      where: { eventId, status: "CHECKED_IN" },
    });
    assert.equal(checkedIn, 0);

    const scans = await prisma.qrScan.findMany({
      where: { qrCodeId: pass.id },
      select: { result: true, eventId: true },
    });
    assert.equal(scans.length, 1);
    assert.equal(scans[0]?.result, "INVALID");
    assert.equal(scans[0]?.eventId, eventId);
    assert.equal(scans.filter((scan) => scan.result === "VALID").length, 0);

    const ticketAfter = await prisma.ticket.findUnique({
      where: { id: ticket.id },
      select: { status: true },
    });
    assert.equal(ticketAfter?.status, "PAID");

    const settings = await prisma.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
