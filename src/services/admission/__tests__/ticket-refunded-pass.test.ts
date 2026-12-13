/**
 * A ticket whose order is already REFUNDED is rejected at the gate.
 * The same order-status block also rejects CANCELLED. Both guests stay
 * unchecked-in. The duplicate-scan policy stays BLOCK.
 *
 * DATABASE_URL=file:/tmp/ticket-refunded-pass.db \
 *   npx tsx --test --test-concurrency=1 \
 *   src/services/admission/__tests__/ticket-refunded-pass.test.ts
 */
import assert from "node:assert/strict";
import { randomBytes, randomUUID } from "node:crypto";
import { after, describe, it } from "node:test";
import type { PrismaClient } from "@prisma/client";

const DB_MARK = "/tmp/ticket-refunded-pass.db";
const DATABASE_URL = process.env.DATABASE_URL ?? "";
if (!DATABASE_URL.includes(DB_MARK)) {
  throw new Error("Refusing to run outside /tmp/ticket-refunded-pass.db");
}
if (
  DATABASE_URL.includes("integration-test.db") ||
  DATABASE_URL.includes("production.db") ||
  DATABASE_URL.includes("prisma/dev.db")
) {
  throw new Error("Refusing to run against a shared database");
}

const stamp = randomUUID();
const organizerId = `refunded-pass-org-${stamp}`;
const gate = "Main";

function admissionToken(): string {
  return randomBytes(18).toString("base64url");
}

describe("refunded ticket admission", { concurrency: 1 }, () => {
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

  it("rejects a refunded order and a cancelled order and leaves both guests unchecked-in", async () => {
    const { prisma: client } = await import("@/lib/prisma");
    const { qrService } = await import("@/services/qr/qr.service");
    const { QR_TYPES } = await import("@/lib/qr/qr-types");
    prisma = client;

    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-refunded-pass.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);
    assert.equal(file.includes("ticket-wrong-event.db"), false);
    assert.equal(file.includes("ticket-second-gate.db"), false);
    assert.equal(file.includes("ticket-revoked-pass.db"), false);

    const now = new Date();
    await prisma.user.create({
      data: { id: organizerId, name: "Gate Organizer", updatedAt: now },
    });
    const event = await prisma.event.create({
      data: {
        slug: `refunded-pass-${stamp}`,
        title: "Refunded Pass",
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

    async function issuedPass(orderStatus: "REFUNDED" | "CANCELLED", guestName: string) {
      const holder = await prisma!.guest.create({
        data: { eventId, name: guestName },
      });
      const ticket = await prisma!.ticket.create({
        data: {
          eventId,
          guestId: holder.id,
          name: guestName,
          type: "FREE",
          price: "0",
          currency: "GHS",
          quantity: 1,
          soldCount: 0,
          status: "PAID",
          inventoryState: "ON_SALE",
        },
      });
      const order = await prisma!.ticketOrder.create({
        data: {
          eventId,
          ticketId: ticket.id,
          buyerName: guestName,
          quantity: 1,
          totalAmount: "0",
          currency: "GHS",
          status: orderStatus,
        },
      });
      const pass = await prisma!.qrCode.create({
        data: {
          eventId,
          guestId: holder.id,
          ticketId: ticket.id,
          token: admissionToken(),
          type: QR_TYPES.TICKET,
        },
      });
      await prisma!.eventActivityLog.create({
        data: {
          eventId,
          action: "ticket.credential",
          entity: "QrCode",
          entityId: pass.id,
          details: { orderId: order.id },
        },
      });
      return { holder, ticket, order, pass };
    }

    const refunded = await issuedPass("REFUNDED", "Refunded guest");
    const cancelled = await issuedPass("CANCELLED", "Cancelled guest");
    assert.equal(refunded.order.status, "REFUNDED");
    assert.equal(cancelled.order.status, "CANCELLED");

    const refundedScan = await qrService.checkInQr(refunded.pass.token, eventId, organizerId, gate);
    assert.equal(refundedScan.status, "refunded");
    assert.equal(refundedScan.result, "INVALID");
    assert.equal(refundedScan.feedback, "This ticket was refunded and cannot be used for entry.");

    const cancelledScan = await qrService.checkInQr(cancelled.pass.token, eventId, organizerId, gate);
    assert.equal(cancelledScan.status, "cancelled");
    assert.equal(cancelledScan.result, "INVALID");
    assert.equal(cancelledScan.feedback, "This ticket was cancelled and cannot be used for entry.");

    const guests = await prisma.guest.findMany({
      where: { id: { in: [refunded.holder.id, cancelled.holder.id] } },
      select: { id: true, status: true, eventId: true },
    });
    assert.equal(guests.find((guest) => guest.id === refunded.holder.id)?.status, "INVITED");
    assert.equal(guests.find((guest) => guest.id === refunded.holder.id)?.eventId, eventId);
    assert.equal(guests.find((guest) => guest.id === cancelled.holder.id)?.status, "INVITED");
    assert.equal(guests.find((guest) => guest.id === cancelled.holder.id)?.eventId, eventId);

    const checkedIn = await prisma.guest.count({
      where: { eventId, status: "CHECKED_IN" },
    });
    assert.equal(checkedIn, 0);

    const scans = await prisma.qrScan.findMany({
      where: { qrCodeId: { in: [refunded.pass.id, cancelled.pass.id] } },
      select: { qrCodeId: true, result: true, eventId: true },
    });
    assert.equal(scans.length, 2);
    assert.ok(scans.every((scan) => scan.result === "INVALID" && scan.eventId === eventId));
    assert.equal(scans.filter((scan) => scan.result === "VALID").length, 0);

    const orders = await prisma.ticketOrder.findMany({
      where: { id: { in: [refunded.order.id, cancelled.order.id] } },
      select: { id: true, status: true },
    });
    assert.equal(orders.find((order) => order.id === refunded.order.id)?.status, "REFUNDED");
    assert.equal(orders.find((order) => order.id === cancelled.order.id)?.status, "CANCELLED");

    const tickets = await prisma.ticket.findMany({
      where: { id: { in: [refunded.ticket.id, cancelled.ticket.id] } },
      select: { status: true },
    });
    assert.ok(tickets.every((ticket) => ticket.status === "PAID"));

    const settings = await prisma.eventAdmissionSettings.findUniqueOrThrow({
      where: { eventId },
      select: { duplicatePolicy: true },
    });
    assert.equal(settings.duplicatePolicy, "BLOCK");
  });
});
