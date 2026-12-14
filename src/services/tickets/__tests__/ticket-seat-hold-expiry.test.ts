/**
 * An expired venue seat hold must release that seat so someone else can hold it.
 * A hold still inside the existing TTL must keep the seat.
 * This calls holdSeats, which expires stale TicketSeatHold rows. It does not
 * change the TTL, prices, inventory, or who may release a live hold.
 *
 * DATABASE_URL=file:/tmp/ticket-seat-hold.db \
 *   npx tsx --test --test-concurrency=1 src/services/tickets/__tests__/ticket-seat-hold-expiry.test.ts
 */
import "@/lib/testing/isolated-sqlite/marks/ticket-seat-hold";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ticketVenueLayoutService } from "@/services/tickets/venue-layout.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/ticket-seat-hold.db");

const stamp = randomUUID();
const holderId = `seat-hold-holder-${stamp}`;
const otherId = `seat-hold-other-${stamp}`;

describe("venue seat hold expiry", { concurrency: 1 }, () => {
  let layoutId = "";

  after(async () => {
    if (layoutId) {
      await prisma.ticketSeatHold.deleteMany({ where: { layoutId } });
      const sections = await prisma.ticketVenueSection.findMany({ where: { layoutId } });
      for (const section of sections) {
        await prisma.ticketVenueSeat.deleteMany({ where: { sectionId: section.id } });
        await prisma.ticketVenueRow.deleteMany({ where: { sectionId: section.id } });
      }
      await prisma.ticketVenueSection.deleteMany({ where: { layoutId } });
      await prisma.ticketVenueLayout.deleteMany({ where: { id: layoutId } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [holderId, otherId] } } });
    await prisma.$disconnect();
  });

  it("releases a seat after its hold expires and keeps a seat whose hold is still inside the TTL", async () => {
    const files = await prisma.$queryRawUnsafe<Array<{ file: string }>>("PRAGMA database_list");
    const file = files.map((row) => row.file).join(" ");
    assert.ok(file.includes("ticket-seat-hold.db"), file);
    assert.equal(file.includes("integration-test.db"), false);
    assert.equal(file.includes("production.db"), false);

    const now = new Date();
    await prisma.user.create({ data: { id: holderId, name: "Seat Hold Holder", updatedAt: now } });
    await prisma.user.create({ data: { id: otherId, name: "Seat Hold Other", updatedAt: now } });

    const layout = await ticketVenueLayoutService.createLayout(holderId, {
      name: `Seat Hold ${stamp}`,
      venueKind: "THEATRE",
    });
    layoutId = layout.id;
    await ticketVenueLayoutService.addSection(holderId, layout.id, {
      code: "A",
      name: "Floor",
      rows: [{ label: "1", seatCount: 2 }],
    });
    await ticketVenueLayoutService.publishLayout(holderId, layout.id);

    const map = await ticketVenueLayoutService.getLayoutMap(layout.id);
    const seats = map?.sections[0]?.seats ?? [];
    assert.equal(seats.length, 2);
    const expiredSeatId = seats[0]!.id;
    const liveSeatId = seats[1]!.id;

    const first = await ticketVenueLayoutService.holdSeats({
      layoutId: layout.id,
      userId: holderId,
      seatIds: [expiredSeatId, liveSeatId],
    });
    assert.equal(first.holds.length, 2);
    assert.ok(first.ttlSeconds > 0);

    const expiring = await prisma.ticketSeatHold.findFirst({
      where: { seatId: expiredSeatId, userId: holderId, status: "HELD" },
      select: { id: true },
    });
    assert.ok(expiring);
    await prisma.ticketSeatHold.update({
      where: { id: expiring.id },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const liveBefore = await prisma.ticketSeatHold.findFirst({
      where: { seatId: liveSeatId, userId: holderId, status: "HELD" },
      select: { id: true, expiresAt: true },
    });
    assert.ok(liveBefore);
    assert.ok(liveBefore.expiresAt.getTime() > Date.now());

    const taken = await ticketVenueLayoutService.holdSeats({
      layoutId: layout.id,
      userId: otherId,
      seatIds: [expiredSeatId],
    });
    assert.equal(taken.holds.length, 1);
    assert.equal(taken.ttlSeconds, first.ttlSeconds);

    const expiredHold = await prisma.ticketSeatHold.findUnique({
      where: { id: expiring.id },
      select: { status: true },
    });
    assert.equal(expiredHold?.status, "EXPIRED");
    const releasedSeat = await prisma.ticketVenueSeat.findUnique({
      where: { id: expiredSeatId },
      select: { status: true },
    });
    assert.equal(releasedSeat?.status, "HELD");
    const activeOnReleased = await prisma.ticketSeatHold.findFirst({
      where: { seatId: expiredSeatId, status: "HELD", expiresAt: { gt: new Date() } },
      select: { userId: true },
    });
    assert.equal(activeOnReleased?.userId, otherId);

    await assert.rejects(
      () =>
        ticketVenueLayoutService.holdSeats({
          layoutId: layout.id,
          userId: otherId,
          seatIds: [liveSeatId],
        }),
      /already held/
    );

    const liveSeat = await prisma.ticketVenueSeat.findUnique({
      where: { id: liveSeatId },
      select: { status: true },
    });
    assert.equal(liveSeat?.status, "HELD");
    const liveHold = await prisma.ticketSeatHold.findUnique({
      where: { id: liveBefore.id },
      select: { status: true, userId: true, expiresAt: true },
    });
    assert.equal(liveHold?.status, "HELD");
    assert.equal(liveHold?.userId, holderId);
    assert.equal(liveHold?.expiresAt.getTime(), liveBefore.expiresAt.getTime());
    assert.ok(liveHold && liveHold.expiresAt.getTime() > Date.now());
  });
});
