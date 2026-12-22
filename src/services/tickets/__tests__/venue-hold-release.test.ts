import "@/lib/testing/isolated-sqlite/marks/venue-release";
import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { ticketVenueLayoutService } from "@/services/tickets/venue-layout.service";
import { assertDisposableDatabaseUrl } from "@/lib/testing/isolated-sqlite";

assertDisposableDatabaseUrl(process.env.DATABASE_URL ?? "", "/tmp/venue-release.db");

const stamp = randomUUID();
const ownerId = `venue-owner-${stamp}`;
const guestId = `venue-guest-${stamp}`;
const strangerId = `venue-stranger-${stamp}`;

describe(
  "organizer venue hold release",
  { concurrency: 1 },
  () => {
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
      await prisma.user.deleteMany({ where: { id: { in: [ownerId, guestId, strangerId] } } });
      await prisma.$disconnect();
    });

    it("lets the owner or the holder release an unsold seat and leaves a sold seat sold", async () => {
      const now = new Date();
      await prisma.user.create({ data: { id: ownerId, name: "Venue Owner", email: `${ownerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: guestId, name: "Venue Guest", email: `${guestId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: strangerId, name: "Venue Stranger", email: `${strangerId}@celeventic.test`, updatedAt: now } });

      const layout = await ticketVenueLayoutService.createLayout(ownerId, {
        name: `Release Theatre ${stamp}`,
        venueKind: "THEATRE",
      });
      layoutId = layout.id;
      await ticketVenueLayoutService.addSection(ownerId, layout.id, {
        code: "A",
        name: "Orchestra",
        rows: [{ label: "1", seatCount: 3 }],
      });
      await ticketVenueLayoutService.publishLayout(ownerId, layout.id);
      const map = await ticketVenueLayoutService.getLayoutMap(layout.id);
      const seats = map?.sections[0]?.seats ?? [];
      assert.equal(seats.length, 3);
      const [first, second, third] = seats;

      await ticketVenueLayoutService.holdSeats({
        layoutId: layout.id,
        userId: guestId,
        seatIds: [first.id, second.id, third.id],
      });

      await assert.rejects(
        () => ticketVenueLayoutService.releaseHolds({ layoutId: layout.id, actorId: strangerId, seatIds: [first.id] }),
        /Not allowed/
      );
      const stillHeld = await prisma.ticketVenueSeat.findUnique({ where: { id: first.id } });
      assert.equal(stillHeld?.status, "HELD");

      const guestRelease = await ticketVenueLayoutService.releaseHolds({
        layoutId: layout.id,
        actorId: guestId,
        seatIds: [first.id],
      });
      assert.deepEqual(guestRelease.freedSeatIds, [first.id]);
      const freed = await prisma.ticketVenueSeat.findUnique({ where: { id: first.id } });
      assert.equal(freed?.status, "AVAILABLE");
      const guestHold = await prisma.ticketSeatHold.findFirst({ where: { seatId: first.id, userId: guestId } });
      assert.equal(guestHold?.status, "RELEASED");

      await prisma.ticketVenueSeat.update({ where: { id: second.id }, data: { status: "SOLD" } });
      const soldRelease = await ticketVenueLayoutService.releaseHolds({
        layoutId: layout.id,
        actorId: ownerId,
        seatIds: [second.id],
      });
      assert.equal(soldRelease.released, 1);
      assert.deepEqual(soldRelease.freedSeatIds, []);
      const sold = await prisma.ticketVenueSeat.findUnique({ where: { id: second.id } });
      assert.equal(sold?.status, "SOLD");

      const ownerRelease = await ticketVenueLayoutService.releaseHolds({
        layoutId: layout.id,
        actorId: ownerId,
        seatIds: [third.id],
      });
      assert.deepEqual(ownerRelease.freedSeatIds, [third.id]);
      const opened = await prisma.ticketVenueSeat.findUnique({ where: { id: third.id } });
      assert.equal(opened?.status, "AVAILABLE");

      await assert.rejects(
        () => ticketVenueLayoutService.releaseHolds({ layoutId: layout.id, actorId: ownerId, seatIds: [third.id] }),
        /No active holds/
      );
      await assert.rejects(
        () => ticketVenueLayoutService.releaseHolds({ layoutId: layout.id, actorId: ownerId }),
        /Choose seats or holds/
      );
    });
  }
);
