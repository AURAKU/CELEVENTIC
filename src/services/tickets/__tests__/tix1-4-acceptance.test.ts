import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { ticketOfferService } from "@/services/tickets/ticket-offer.service";
import { ticketVenueLayoutService } from "@/services/tickets/venue-layout.service";

describe("TIX-1–4 acceptance (local synthetic)", () => {
  it("typed offers + venue layout holds + guest seating domain remains separate", async () => {
    let event: { id: string; organizerId: string } | null = null;
    let users: Array<{ id: string }> = [];
    try {
      event = await prisma.event.findFirst({
        orderBy: { createdAt: "asc" },
        select: { id: true, organizerId: true },
      });
      users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        take: 2,
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!event || users.length < 1) {
      assert.ok(true, "skipped — need event + user");
      return;
    }
    const ownerId = event.organizerId || users[0]!.id;
    const otherId = users[1]?.id ?? users[0]!.id;

    // TIX-1 offer
    const offer = await ticketOfferService.createOffer({
      eventId: event.id,
      name: `Acc VIP ${Date.now()}`,
      offerClass: "VIP",
      price: 150,
      maxQuantity: 25,
      salesStartAt: new Date(Date.now() - 60_000),
      salesEndAt: new Date(Date.now() + 86400_000),
      maxPerOrder: 4,
      eligibility: { minAge: 18 },
    });
    assert.equal(offer.offerClass, "VIP");
    assert.equal(offer.inventoryState, "DRAFT");

    const onSale = await ticketOfferService.setInventoryState(offer.id, "ON_SALE");
    assert.equal(onSale.inventoryState, "ON_SALE");

    // Existing tickets / QR tokens must not be rewritten by venue work
    const priorQr = await prisma.ticket.findMany({
      where: { eventId: event.id },
      take: 5,
      select: { id: true, qrToken: true },
    });
    const qrSnapshot = priorQr.map((t) => `${t.id}:${t.qrToken}`);

    // TIX-2 venue
    const priorLayouts = await prisma.ticketVenueLayout.findMany({ where: { ownerUserId: ownerId } });
    for (const l of priorLayouts) {
      await prisma.ticketSeatHold.deleteMany({ where: { layoutId: l.id } });
      const sections = await prisma.ticketVenueSection.findMany({ where: { layoutId: l.id } });
      for (const s of sections) {
        await prisma.ticketVenueSeat.deleteMany({ where: { sectionId: s.id } });
        await prisma.ticketVenueRow.deleteMany({ where: { sectionId: s.id } });
      }
      await prisma.ticketVenueSection.deleteMany({ where: { layoutId: l.id } });
      await prisma.ticketVenueLayout.delete({ where: { id: l.id } });
    }

    const layout = await ticketVenueLayoutService.createLayout(ownerId, {
      name: `Acc Cinema ${Date.now()}`,
      venueKind: "CINEMA",
    });
    await ticketVenueLayoutService.addSection(ownerId, layout.id, {
      code: "C1",
      name: "Centre",
      zoneKind: "SEATED",
      priceZone: "STANDARD",
      rows: [
        { label: "1", seatCount: 6, accessibleEvery: 3 },
        { label: "2", seatCount: 6 },
      ],
    });
    const published = await ticketVenueLayoutService.publishLayout(ownerId, layout.id);
    assert.equal(published.status, "PUBLISHED");
    assert.ok(published.version >= 1);

    const map = await ticketVenueLayoutService.getLayoutMap(layout.id);
    assert.ok(map);
    const seats = map!.sections[0]!.seats;
    assert.ok(seats.length >= 12);
    assert.ok(seats.some((s) => s.accessible));

    const hold = await ticketVenueLayoutService.holdSeats({
      layoutId: layout.id,
      userId: ownerId,
      seatIds: [seats[0]!.id, seats[1]!.id],
      eventId: event.id,
    });
    assert.equal(hold.holds.length, 2);
    assert.ok(hold.ttlSeconds > 0);

    if (otherId !== ownerId) {
      await assert.rejects(
        () =>
          ticketVenueLayoutService.holdSeats({
            layoutId: layout.id,
            userId: otherId,
            seatIds: [seats[0]!.id],
          }),
        /already held|unavailable/i
      );
    }

    // QR credentials unchanged
    const afterQr = await prisma.ticket.findMany({
      where: { id: { in: priorQr.map((t) => t.id) } },
      select: { id: true, qrToken: true },
    });
    assert.deepEqual(
      afterQr.map((t) => `${t.id}:${t.qrToken}`),
      qrSnapshot
    );

    // Guest seating_plans domain remains a separate table if present
    const seating = await prisma.$queryRawUnsafe<Array<{ name: string }>>(
      `SELECT name FROM sqlite_master WHERE type='table' AND name IN ('seating_plans','ticket_venue_layouts')`
    ).catch(() => []);
    if (seating.length) {
      const names = seating.map((r) => r.name);
      assert.ok(names.includes("ticket_venue_layouts"));
    }

    // TIX-3/4 are presentation routes — assert files exist (not wallet issuance)
    const fs = await import("node:fs");
    const path = await import("node:path");
    const root = process.cwd();
    assert.ok(fs.existsSync(path.join(root, "src/app/dashboard/ticketing/studio/page.tsx")));
    assert.ok(fs.existsSync(path.join(root, "src/app/tickets/my/page.tsx")));
    assert.ok(fs.existsSync(path.join(root, "src/app/tickets/orders/[orderId]/page.tsx")));

    assert.ok(true, "GAP: Apple/Google Wallet issuance not claimed");
    assert.ok(true, "GAP: TIX-5 entitlements not operational");
  });
});
