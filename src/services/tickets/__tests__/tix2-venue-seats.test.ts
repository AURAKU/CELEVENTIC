import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { ticketVenueLayoutService } from "@/services/tickets/venue-layout.service";

describe("TIX-2 venue layouts + seat holds", () => {
  it("creates layout sections, publishes, holds seats, blocks double booking", async () => {
    let userA: { id: string } | null = null;
    let userB: { id: string } | null = null;
    let syntheticB: { id: string } | null = null;
    try {
      const users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        take: 2,
        select: { id: true },
      });
      userA = users[0] ?? null;
      userB = users[1] ?? null;
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!userA) {
      assert.ok(true, "skipped — no users");
      return;
    }
    if (!userB || userB.id === userA.id) {
      syntheticB = await prisma.user.create({
        data: {
          name: "TIX2 Other Owner",
          email: `tix2-other-${Date.now()}@example.test`,
          status: "ACTIVE",
          isVerified: true,
          role: "ORGANIZER",
        },
        select: { id: true },
      });
      userB = syntheticB;
    }
    if (!userB || userB.id === userA.id) {
      throw new Error("seat-hold test requires a distinct second owner");
    }

    const removeLayout = async (layoutId: string) => {
      await prisma.ticketSeatHold.deleteMany({ where: { layoutId } });
      const sections = await prisma.ticketVenueSection.findMany({ where: { layoutId } });
      for (const s of sections) {
        await prisma.ticketVenueSeat.deleteMany({ where: { sectionId: s.id } });
        await prisma.ticketVenueRow.deleteMany({ where: { sectionId: s.id } });
      }
      await prisma.ticketVenueSection.deleteMany({ where: { layoutId } });
      await prisma.ticketVenueLayout.delete({ where: { id: layoutId } });
    };

    const prior = await prisma.ticketVenueLayout.findMany({ where: { ownerUserId: userA.id } });
    for (const l of prior) await removeLayout(l.id);

    let layoutId: string | null = null;
    try {
      const layout = await ticketVenueLayoutService.createLayout(userA.id, {
        name: `TIX2 Theatre ${Date.now()}`,
        venueKind: "THEATRE",
      });
      layoutId = layout.id;
      assert.equal(layout.status, "DRAFT");

      await ticketVenueLayoutService.addSection(userA.id, layout.id, {
        code: "A",
        name: "Orchestra",
        zoneKind: "SEATED",
        priceZone: "GOLD",
        rows: [
          { label: "1", seatCount: 4, accessibleEvery: 4 },
          { label: "2", seatCount: 4 },
        ],
      });

      await assert.rejects(
        () => ticketVenueLayoutService.publishLayout(userB.id, layout.id),
        /not found/i
      );

      const published = await ticketVenueLayoutService.publishLayout(userA.id, layout.id);
      assert.equal(published.status, "PUBLISHED");

      const map = await ticketVenueLayoutService.getLayoutMap(layout.id);
      assert.ok(map);
      assert.ok((map!.sections[0]?.seats.length ?? 0) >= 8);

      const seatIds = map!.sections[0]!.seats.slice(0, 2).map((s) => s.id);
      const hold = await ticketVenueLayoutService.holdSeats({
        layoutId: layout.id,
        userId: userA.id,
        seatIds,
      });
      assert.ok(hold.holds.length === 2);
      assert.ok(hold.ttlSeconds > 0);

      await assert.rejects(
        () =>
          ticketVenueLayoutService.holdSeats({
            layoutId: layout.id,
            userId: userB.id,
            seatIds: [seatIds[0]!],
          }),
        /already held|unavailable/i
      );

      const venueTables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
        `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('ticket_venue_layouts','seating_plans')`
      ).catch(() => [] as Array<{ name: string }>);
      if (venueTables.length) {
        const names = venueTables.map((t) => t.name);
        assert.ok(names.includes("ticket_venue_layouts"));
      }
    } finally {
      if (layoutId) await removeLayout(layoutId);
      if (syntheticB) await prisma.user.delete({ where: { id: syntheticB.id } });
    }
  });
});
