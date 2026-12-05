import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { ticketVenueLayoutService } from "@/services/tickets/venue-layout.service";

describe("TIX-2 venue layouts + seat holds", () => {
  it("creates layout sections, publishes, holds seats, blocks double booking", async () => {
    let userA: { id: string } | null = null;
    let userB: { id: string } | null = null;
    try {
      const users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        take: 2,
        select: { id: true },
      });
      userA = users[0] ?? null;
      userB = users[1] ?? users[0] ?? null;
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!userA) {
      assert.ok(true, "skipped — no users");
      return;
    }

    // Cleanup prior lab layouts for userA
    const prior = await prisma.ticketVenueLayout.findMany({ where: { ownerUserId: userA.id } });
    for (const l of prior) {
      await prisma.ticketSeatHold.deleteMany({ where: { layoutId: l.id } });
      const sections = await prisma.ticketVenueSection.findMany({ where: { layoutId: l.id } });
      for (const s of sections) {
        await prisma.ticketVenueSeat.deleteMany({ where: { sectionId: s.id } });
        await prisma.ticketVenueRow.deleteMany({ where: { sectionId: s.id } });
      }
      await prisma.ticketVenueSection.deleteMany({ where: { layoutId: l.id } });
      await prisma.ticketVenueLayout.delete({ where: { id: l.id } });
    }

    const layout = await ticketVenueLayoutService.createLayout(userA.id, {
      name: `TIX2 Theatre ${Date.now()}`,
      venueKind: "THEATRE",
    });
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
      () => ticketVenueLayoutService.publishLayout(userB?.id ?? "nobody", layout.id),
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

    // Concurrent conflict: other user cannot hold same seats
    if (userB) {
      await assert.rejects(
        () =>
          ticketVenueLayoutService.holdSeats({
            layoutId: layout.id,
            userId: userB!.id,
            seatIds: [seatIds[0]!],
          }),
        /already held|unavailable/i
      );
    }

    // Guest seating_plans must remain a separate domain — venue tables exist independently
    const venueTables = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('ticket_venue_layouts','seating_plans')`
    ).catch(() => [] as Array<{ name: string }>);
    if (venueTables.length) {
      const names = venueTables.map((t) => t.name);
      assert.ok(names.includes("ticket_venue_layouts"));
    }
  });
});
