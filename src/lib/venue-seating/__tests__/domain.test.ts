import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NOT_VENUE_SCHEMA,
  PHASE4,
  dependencyMap,
  describeLayoutMap,
  serverSeatKey,
} from "../architecture";
import {
  CATEGORY_COLUMNS,
  HOLD_TTL_MS,
  SCHEMA_GAPS,
  SEATING_SLICE,
  SEAT_CATEGORIES,
  TABLE_MAP,
  VenueSeating,
  VenueSeatingError,
  createVenueSeating,
  exportSeatLabel,
  parseSectionMeta,
  seatCategory,
  withView,
  type SeatCategory,
} from "../domain";

const ORG_A = "org-accra-house";
const ORG_B = "org-other-house";
const BUYER = "user-buyer-ama";
const TICKET_ID = "clticket000000000000000001";
const START = new Date("2026-12-10T14:00:00.000Z");

function clocked(start = START) {
  let current = start;
  const seating = createVenueSeating({ now: () => current });
  return {
    seating,
    at(next: Date) {
      current = next;
    },
  };
}

function codes(error: unknown): string {
  assert.ok(error instanceof VenueSeatingError);
  return error.code;
}

describe("venue seating domain", () => {
  it("defines cinema, theatre, stadium, arena, conference, banquet, VIP, accessible, and standing zones on the existing tables", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({
      organizerId: ORG_A,
      name: "National House",
      venueKind: "MIXED",
    });
    assert.equal(layout.ownerUserId, ORG_A);
    assert.equal(layout.status, "DRAFT");
    assert.throws(() => seating.defineLayout({ organizerId: ORG_A, name: "Banquet hall", venueKind: "BANQUET" }), (error) => codes(error) === "invalid");

    const specs: Array<{ category: SeatCategory; code: string; name: string; rows?: { label: string; seats: number; accessibleLabels?: string[] }[]; standingPlaces?: number }> = [
      { category: "cinema", code: "CINE", name: "Screen 1", rows: [{ label: "A", seats: 3, accessibleLabels: ["2"] }] },
      { category: "theatre", code: "ORCH", name: "Orchestra", rows: [{ label: "C", seats: 2 }] },
      { category: "stadium", code: "STAND", name: "West Stand", rows: [{ label: "12", seats: 2 }] },
      { category: "arena", code: "BOWL", name: "Lower Bowl", rows: [{ label: "4", seats: 2 }] },
      { category: "conference", code: "HALL", name: "Plenary", rows: [{ label: "1", seats: 2 }] },
      { category: "banquet", code: "TABLES", name: "Banquet floor", rows: [{ label: "T1", seats: 4 }] },
      { category: "vip", code: "BOX", name: "Hospitality box", rows: [{ label: "1", seats: 2 }] },
      { category: "accessible", code: "ACC", name: "Accessible bay", rows: [{ label: "A", seats: 2 }] },
      { category: "general-admission-standing", code: "GA", name: "Standing field", standingPlaces: 4 },
    ];

    for (const spec of specs) {
      const zone = seating.defineZone({ organizerId: ORG_A, layoutId: layout.id, ...spec });
      const meta = parseSectionMeta(zone.section.metaJson);
      assert.equal(meta.category, spec.category);
      assert.equal(zone.section.zoneKind, CATEGORY_COLUMNS[spec.category].zoneKind);
      assert.equal(meta.pricingAssignments.length, 0);
      assert.equal(Object.hasOwn(zone.section, "category"), false);
      for (const seat of zone.seats) {
        assert.equal(serverSeatKey({ seatId: seat.id, sectionCode: zone.section.code, rowLabel: "A", seatLabel: seat.label }).seatId, seat.id);
        assert.deepEqual(Object.keys(seat).sort(), ["accessible", "id", "label", "priceZone", "rowId", "sectionId", "sortOrder", "status"]);
      }
    }

    const graph = seating.readLayout(ORG_A, layout.id);
    assert.equal(graph.sections.length, SEAT_CATEGORIES.length);
    assert.equal(graph.holds.length, 0);

    const cinema = graph.sections.find((section) => section.code === "CINE");
    const cinemaSeats = graph.seats.filter((seat) => seat.sectionId === cinema?.id);
    const accessibleSeat = cinemaSeats.find((seat) => seat.label === "2");
    const standardSeat = cinemaSeats.find((seat) => seat.label === "1");
    assert.equal(accessibleSeat?.accessible, true);
    assert.equal(accessibleSeat?.status, "ACCESSIBLE");
    assert.equal(standardSeat && cinema && seatCategory(cinema, standardSeat), "cinema");
    assert.equal(accessibleSeat && cinema && seatCategory(cinema, accessibleSeat), "accessible");

    const standing = graph.sections.find((section) => section.code === "GA");
    const standingSeats = graph.seats.filter((seat) => seat.sectionId === standing?.id);
    assert.equal(graph.rows.some((row) => row.sectionId === standing?.id), false);
    assert.deepEqual(standingSeats.map((seat) => seat.rowId), [null, null, null, null]);

    const described = describeLayoutMap({
      id: layout.id,
      sections: graph.sections.map((section) => ({
        id: section.id,
        code: section.code,
        name: section.name,
        rows: graph.rows.filter((row) => row.sectionId === section.id).map((row) => ({ id: row.id, label: row.label })),
        seats: graph.seats
          .filter((seat) => seat.sectionId === section.id)
          .map((seat) => ({ id: seat.id, label: seat.label, rowId: seat.rowId, status: seat.status })),
      })),
    });
    const describedStanding = described.sections.find((section) => section.code === "GA");
    assert.equal(described.persists, false);
    assert.equal(describedStanding?.rows.length, 0);
    assert.equal(describedStanding?.unassignedSeats.length, 4);
    assert.equal(describedStanding?.unassignedSeats.some((seat) => seat.seatId.startsWith("vsseat")), true);

    assert.equal(TABLE_MAP.seat.table, "ticket_venue_seats");
    assert.equal(TABLE_MAP.hold.table, "ticket_seat_holds");
    assert.equal(TABLE_MAP.offer.classField, "offerClass");
    assert.deepEqual(NOT_VENUE_SCHEMA.includes("SeatingPlan"), true);
    assert.equal(dependencyMap().venueMap.seatKey.field, "TicketVenueSeat.id");
    assert.equal(SEATING_SLICE.sellsSeats, false);
    assert.equal(SEATING_SLICE.writesIssuance, false);
    assert.equal(SEATING_SLICE.takesPayment, false);
    assert.equal(SEATING_SLICE.admits, false);
    assert.equal(SCHEMA_GAPS.some((gap) => gap.includes("metaJson.category")), true);
  });

  it("assigns a ticket class on the section record without charging a card", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "VIP room", venueKind: "HOSPITALITY" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "vip",
      code: "BOX",
      name: "Box",
      rows: [{ label: "1", seats: 2 }],
    });
    const beforeStatus = zone.seats.map((seat) => seat.status);
    const assignment = seating.assignPricing({
      organizerId: ORG_A,
      layoutId: layout.id,
      sectionId: zone.section.id,
      ticketClass: "vip",
      amountMinor: 25000,
      currency: "ghs",
      ticketId: TICKET_ID,
    });
    assert.equal(assignment.ticketClass, "VIP");
    assert.equal(assignment.ticketId, TICKET_ID);
    assert.equal(assignment.amountMinor, 25000);
    assert.equal(assignment.currency, "GHS");
    assert.equal(assignment.chargesCard, false);
    assert.equal(assignment.paymentProviderChanged, false);
    assert.equal(assignment.priceZone, "VIP");
    assert.deepEqual(Object.keys(assignment).includes("paymentId"), false);

    const graph = seating.readLayout(ORG_A, layout.id);
    const section = graph.sections[0];
    assert.equal(section?.priceZone, "VIP");
    assert.deepEqual(parseSectionMeta(section?.metaJson ?? "{}").pricingAssignments, [assignment]);
    assert.deepEqual(graph.seats.map((seat) => seat.priceZone), ["VIP", "VIP"]);
    assert.deepEqual(graph.seats.map((seat) => seat.status), beforeStatus);
    assert.equal(graph.holds.length, 0);
    assert.equal(TABLE_MAP.offer.table, "tickets");
    assert.equal(TABLE_MAP.order.table, "ticket_orders");

    const other = seating.defineLayout({ organizerId: ORG_A, name: "Second", venueKind: "MIXED" });
    const snapshot = seating.readLayout(ORG_A, layout.id);
    assert.throws(
      () => seating.assignPricing({ organizerId: ORG_A, layoutId: other.id, sectionId: zone.section.id, ticketClass: "TABLE" }),
      (error) => codes(error) === "invalid"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), snapshot);
  });

  it("rejects an unknown ticket class and leaves the section unchanged", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "Hall", venueKind: "CONFERENCE" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "banquet",
      code: "TABLES",
      name: "Tables",
      rows: [{ label: "T1", seats: 2 }],
    });
    const before = seating.readLayout(ORG_A, layout.id);
    assert.equal(CATEGORY_COLUMNS.banquet.defaultOfferClass, "TABLE");
    assert.equal(CATEGORY_COLUMNS.banquet.zoneKind, "SEATED");
    assert.throws(
      () => seating.assignPricing({ organizerId: ORG_A, layoutId: layout.id, sectionId: zone.section.id, ticketClass: "SUPER_VIP", amountMinor: 10 }),
      (error) => codes(error) === "unknown-ticket-class"
    );
    assert.throws(
      () => seating.assignPricing({ organizerId: ORG_A, layoutId: layout.id, sectionId: zone.section.id, ticketClass: "TABLE", amountMinor: 1.5 }),
      (error) => codes(error) === "invalid"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), before);
    assert.equal(before.sections[0]?.priceZone, null);
  });

  it("holds several seats in one action or holds none", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "Cinema", venueKind: "CINEMA" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "cinema",
      code: "CINE",
      name: "Screen",
      rows: [{ label: "A", seats: 4, blockedLabels: ["4"] }],
    });
    const [first, second, third, blocked] = zone.seats;
    assert.ok(first && second && third && blocked);

    const group = seating.holdSeats({
      organizerId: ORG_A,
      layoutId: layout.id,
      seatIds: [first.id, second.id, third.id],
      userId: BUYER,
      eventId: "event-1",
    });
    assert.equal(group.allOrNothing, true);
    assert.equal(group.holds.length, 3);
    assert.equal(group.expiresAt, "2026-12-10T14:10:00.000Z");
    assert.equal(HOLD_TTL_MS, 10 * 60 * 1000);
    for (const hold of group.holds) {
      assert.equal(hold.status, "HELD");
      assert.equal(hold.userId, BUYER);
      assert.equal(hold.layoutId, layout.id);
      assert.equal(hold.expiresAt, group.expiresAt);
      assert.deepEqual(Object.keys(hold).sort(), ["createdAt", "eventId", "expiresAt", "id", "layoutId", "seatId", "status", "userId"]);
    }
    const held = seating.readLayout(ORG_A, layout.id);
    assert.deepEqual(
      held.seats.filter((seat) => seat.label !== "4").map((seat) => seat.status),
      ["HELD", "HELD", "HELD"]
    );
    assert.equal(held.seats.find((seat) => seat.id === blocked.id)?.status, "BLOCKED");

    const partial = seating.readLayout(ORG_A, layout.id);
    assert.throws(
      () => seating.holdSeats({ organizerId: ORG_A, layoutId: layout.id, seatIds: [blocked.id, first.id] }),
      (error) => codes(error) === "unavailable"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), partial);

    const again = seating.readLayout(ORG_A, layout.id);
    assert.throws(
      () => seating.holdSeats({ organizerId: ORG_A, layoutId: layout.id, seatIds: [first.id, second.id] }),
      (error) => codes(error) === "double-booked"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), again);
    assert.equal(seating.readLayout(ORG_A, layout.id).holds.length, 3);
  });

  it("rejects a second unexpired hold and allows a hold after expiration", () => {
    const { seating, at } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "Theatre", venueKind: "THEATRE" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "theatre",
      code: "ORCH",
      name: "Orchestra",
      rows: [{ label: "C", seats: ["14", "15"] }],
    });
    const seat = zone.seats[0];
    const other = zone.seats[1];
    assert.ok(seat && other);
    const first = seating.holdSeats({
      organizerId: ORG_A,
      layoutId: layout.id,
      seatIds: [seat.id, seat.id],
      expiresAt: new Date("2026-12-10T14:05:00.000Z"),
    });
    assert.equal(first.holds.length, 1);
    assert.equal(first.holds[0]?.userId, ORG_A);

    const blocked = seating.readLayout(ORG_A, layout.id);
    at(new Date("2026-12-10T14:04:59.999Z"));
    assert.throws(
      () => seating.holdSeats({ organizerId: ORG_A, layoutId: layout.id, seatIds: [seat.id, other.id], userId: BUYER }),
      (error) => codes(error) === "double-booked"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), blocked);
    assert.equal(blocked.seats.find((item) => item.id === other.id)?.status, "AVAILABLE");

    at(new Date("2026-12-10T14:05:00.000Z"));
    const renewed = seating.holdSeats({
      organizerId: ORG_A,
      layoutId: layout.id,
      seatIds: [seat.id],
      userId: BUYER,
      expiresAt: new Date("2026-12-10T14:20:00.000Z"),
    });
    const graph = seating.readLayout(ORG_A, layout.id);
    assert.equal(renewed.holds.length, 1);
    assert.equal(graph.holds.find((hold) => hold.id === first.holds[0]?.id)?.status, "EXPIRED");
    assert.equal(graph.holds.find((hold) => hold.id === renewed.holds[0]?.id)?.status, "HELD");
    assert.equal(graph.seats.find((item) => item.id === seat.id)?.status, "HELD");
    assert.equal(graph.holds.filter((hold) => hold.status === "HELD").length, 1);

    const failedExpiry = seating.readLayout(ORG_A, layout.id);
    assert.throws(
      () => seating.holdSeats({
        organizerId: ORG_A,
        layoutId: layout.id,
        seatIds: [other.id],
        expiresAt: new Date("2026-12-10T14:05:00.000Z"),
      }),
      (error) => codes(error) === "invalid"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), failedExpiry);
  });

  it("keeps a failed group from expiring or holding any of its seats", () => {
    const { seating, at } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "Arena", venueKind: "ARENA" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "arena",
      code: "BOWL",
      name: "Bowl",
      rows: [{ label: "4", seats: 2 }],
    });
    const [expiredSeat, liveSeat] = zone.seats;
    assert.ok(expiredSeat && liveSeat);
    seating.holdSeats({
      organizerId: ORG_A,
      layoutId: layout.id,
      seatIds: [expiredSeat.id],
      expiresAt: new Date("2026-12-10T14:02:00.000Z"),
    });
    seating.holdSeats({
      organizerId: ORG_A,
      layoutId: layout.id,
      seatIds: [liveSeat.id],
      expiresAt: new Date("2026-12-10T14:30:00.000Z"),
    });
    at(new Date("2026-12-10T14:03:00.000Z"));
    const before = seating.readLayout(ORG_A, layout.id);
    assert.throws(
      () => seating.holdSeats({ organizerId: ORG_A, layoutId: layout.id, seatIds: [expiredSeat.id, liveSeat.id] }),
      (error) => codes(error) === "double-booked"
    );
    const after = seating.readLayout(ORG_A, layout.id);
    assert.deepEqual(after, before);
    assert.equal(after.holds.every((hold) => hold.status === "HELD"), true);
  });

  it("scopes reads and writes to the owning organizer", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "Stadium", venueKind: "STADIUM" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "stadium",
      code: "WEST",
      name: "West",
      rows: [{ label: "1", seats: 2 }],
    });
    const owned = seating.readLayout(ORG_A, layout.id);
    assert.equal(seating.listLayouts(ORG_A).length, 1);
    assert.equal(seating.listLayouts(ORG_B).length, 0);

    assert.throws(() => seating.readLayout(ORG_B, layout.id), (error) => codes(error) === "organizer-scope");
    assert.throws(() => seating.layoutDocument(ORG_B, layout.id), (error) => codes(error) === "organizer-scope");
    assert.throws(
      () => seating.defineZone({
        organizerId: ORG_B,
        layoutId: layout.id,
        category: "vip",
        code: "BOX",
        name: "Box",
        rows: [{ label: "1", seats: 1 }],
      }),
      (error) => codes(error) === "organizer-scope"
    );
    assert.throws(
      () => seating.assignPricing({ organizerId: ORG_B, layoutId: layout.id, sectionId: zone.section.id, ticketClass: "VIP" }),
      (error) => codes(error) === "organizer-scope"
    );
    assert.throws(
      () => seating.holdSeats({ organizerId: ORG_B, layoutId: layout.id, seatIds: zone.seats.map((seat) => seat.id) }),
      (error) => codes(error) === "organizer-scope"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), owned);

    const second = seating.defineLayout({ organizerId: ORG_A, name: "Other bowl", venueKind: "ARENA" });
    const elsewhere = seating.defineZone({
      organizerId: ORG_A,
      layoutId: second.id,
      category: "arena",
      code: "BOWL",
      name: "Bowl",
      rows: [{ label: "1", seats: 1 }],
    });
    const before = seating.readLayout(ORG_A, layout.id);
    assert.throws(
      () => seating.holdSeats({ organizerId: ORG_A, layoutId: layout.id, seatIds: [elsewhere.seats[0]!.id] }),
      (error) => codes(error) === "invalid"
    );
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), before);
    assert.equal(seating.readLayout(ORG_A, second.id).holds.length, 0);
    assert.equal(seating.readLayout(ORG_A, second.id).seats[0]?.status, "AVAILABLE");
  });

  it("builds a pure layout document with viewBox, coordinates, zoom, and pan", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "Screen", venueKind: "CINEMA" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "cinema",
      code: "CINE",
      name: "Screen 1",
      rows: [{ label: "A", seats: 2 }],
    });
    const document = seating.layoutDocument(ORG_A, layout.id);
    const seats = document.sections[0]?.rows[0]?.seats ?? [];
    assert.equal(document.kind, "venue-layout-document");
    assert.equal(document.persists, false);
    assert.equal(document.reservesSeat, false);
    assert.equal(document.zoom, 1);
    assert.deepEqual(document.pan, { x: 0, y: 0 });
    assert.deepEqual(document.viewBox, { x: 0, y: 0, width: 112, height: 76 });
    assert.deepEqual(seats.map((seat) => ({ id: seat.seatId, x: seat.x, y: seat.y, reservesSeat: seat.reservesSeat })), [
      { id: zone.seats[0]?.id, x: 24, y: 24, reservesSeat: false },
      { id: zone.seats[1]?.id, x: 60, y: 24, reservesSeat: false },
    ]);
    assert.equal("x" in (seating.readLayout(ORG_A, layout.id).seats[0] ?? {}), false);

    const zoomed = seating.layoutDocument(ORG_A, layout.id, { zoom: 2, pan: { x: 5, y: -3 } });
    assert.equal(zoomed.zoom, 2);
    assert.deepEqual(zoomed.pan, { x: 5, y: -3 });
    assert.equal(zoomed.sections[0]?.rows[0]?.seats[0]?.x, 24);
    assert.equal(zoomed.reservesSeat, false);
    assert.equal(seating.readLayout(ORG_A, layout.id).holds.length, 0);
    assert.deepEqual(seating.readLayout(ORG_A, layout.id).seats.map((seat) => seat.status), ["AVAILABLE", "AVAILABLE"]);

    const panned = withView(document, { zoom: 3, pan: { x: 1, y: 2 } });
    assert.equal(document.zoom, 1);
    assert.equal(panned.zoom, 3);
    assert.deepEqual(panned.pan, { x: 1, y: 2 });
    assert.equal(panned.persists, false);
    assert.throws(() => withView(document, { zoom: 0, pan: { x: 0, y: 0 } }), (error) => codes(error) === "invalid");

    const standingLayout = seating.defineLayout({ organizerId: ORG_A, name: "Field", venueKind: "MIXED" });
    const standing = seating.defineZone({
      organizerId: ORG_A,
      layoutId: standingLayout.id,
      category: "general-admission-standing",
      code: "GA",
      name: "Field",
      standingPlaces: 4,
    });
    const standingDoc = seating.layoutDocument(ORG_A, standingLayout.id);
    assert.equal(standingDoc.sections[0]?.rows.length, 0);
    assert.equal(standingDoc.sections[0]?.category, "general-admission-standing");
    assert.equal(standingDoc.sections[0]?.zoneKind, "STANDING");
    assert.equal(standingDoc.sections[0]?.unassignedSeats.length, 4);
    assert.equal(standingDoc.sections[0]?.unassignedSeats[0]?.x, 24);
    const held = seating.holdSeats({
      organizerId: ORG_A,
      layoutId: standingLayout.id,
      seatIds: standing.seats.map((seat) => seat.id),
    });
    assert.equal(held.holds.length, 4);
    assert.equal(seating.layoutDocument(ORG_A, standingLayout.id).sections[0]?.unassignedSeats.every((seat) => seat.status === "HELD"), true);
    assert.equal(CATEGORY_COLUMNS["general-admission-standing"].defaultOfferClass, "STANDING");
  });

  it("exports a typed seat label a snapshot can display without reserving the seat", () => {
    const { seating } = clocked();
    const layout = seating.defineLayout({ organizerId: ORG_A, name: "House", venueKind: "THEATRE" });
    const zone = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "accessible",
      code: "ACC",
      name: "Accessible bay",
      rows: [{ label: "A", seats: 1 }],
    });
    seating.assignPricing({
      organizerId: ORG_A,
      layoutId: layout.id,
      sectionId: zone.section.id,
      ticketClass: "RESERVED_SEAT",
      priceZone: "ACC",
    });
    const seat = zone.seats[0];
    assert.ok(seat);
    assert.equal(seat.accessible, true);
    assert.equal(seat.status, "ACCESSIBLE");
    seating.holdSeats({ organizerId: ORG_A, layoutId: layout.id, seatIds: [seat.id] });
    const before = seating.readLayout(ORG_A, layout.id);
    const label = seating.displaySeatLabel(ORG_A, layout.id, seat.id, { gate: "B" });
    assert.deepEqual(label, {
      role: "display",
      section: "Accessible bay",
      row: "A",
      seat: "1",
      gate: "B",
      class: "RESERVED_SEAT",
      variables: {
        section: "{{section}}",
        row: "{{row}}",
        seat: "{{seat}}",
        gate: "{{entry_gate}}",
        class: "{{ticket_class}}",
      },
      seatId: null,
      choosesSeat: false,
      reservesSeat: false,
      integrationPoint: "src/lib/ticketing-studio/model.ts#LOCKED_TICKET_FIELDS",
    });
    assert.equal(seatCategory(before.sections[0]!, before.seats[0]!), "accessible");
    assert.deepEqual(seating.readLayout(ORG_A, layout.id), before);

    const preview = exportSeatLabel({ section: " Orchestra ", row: "C", seat: "14", gate: " B ", class: "VIP" });
    assert.equal(preview.section, "Orchestra");
    assert.equal(preview.gate, "B");
    assert.equal(preview.seatId, null);
    assert.equal(preview.reservesSeat, false);

    const standing = seating.defineZone({
      organizerId: ORG_A,
      layoutId: layout.id,
      category: "general-admission-standing",
      code: "GA",
      name: "Standing",
      standingPlaces: 1,
    });
    const standingLabel = seating.displaySeatLabel(ORG_A, layout.id, standing.seats[0]!.id, { gate: "Field", class: "STANDING" });
    assert.equal(standingLabel.row, "");
    assert.equal(standingLabel.seatId, null);
    assert.equal(standingLabel.reservesSeat, false);
  });

  it("keeps the architecture module descriptive while this slice writes hold records", () => {
    assert.equal(PHASE4.describes, true);
    assert.equal(PHASE4.persists, false);
    assert.equal(PHASE4.writesHolds, false);
    assert.equal(PHASE4.sellsSeats, false);
    assert.equal(PHASE4.takesPayment, false);
    assert.equal(PHASE4.admits, false);
    assert.equal(PHASE4.editsMap, false);
    assert.equal(dependencyMap().holds.writtenByThisPhase, false);
    assert.equal(dependencyMap().designSnapshot.mayReserveSeat, false);
    assert.equal(SEATING_SLICE.writesHoldRecords, true);
    assert.equal(SEATING_SLICE.holdModel, "TicketSeatHold");
    assert.equal(SEATING_SLICE.mapEditorUi, false);
    assert.equal(SEATING_SLICE.realtimeAvailability, false);
    assert.equal(SCHEMA_GAPS.length, 6);
    assert.equal(new VenueSeating(() => START) instanceof VenueSeating, true);
  });
});
