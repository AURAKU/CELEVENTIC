import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  NOT_CLAIMED,
  NOT_VENUE_SCHEMA,
  OPEN_LIMITS,
  PHASE4,
  STUDIO_DISPLAY_FIELDS,
  dependencyMap,
  describeLayoutMap,
  describeSeatSelection,
  interpretDesignSnapshot,
  serverSeatKey,
} from "../architecture";

const SERVER_LAYOUT = "cllayout000000000000000001";
const SERVER_SECTION = "clsection00000000000000001";
const SERVER_ROW = "clrow000000000000000000001";
const SERVER_SEAT = "clseat000000000000000000001";
const SERVER_SEAT_B = "clseat000000000000000000002";

describe("venue seating architecture", () => {
  it("describes a venue map as a layout of sections, rows, and seats", () => {
    const map = describeLayoutMap({
      id: SERVER_LAYOUT,
      sections: [
        {
          id: SERVER_SECTION,
          code: "ORCH",
          name: "Orchestra",
          rows: [{ id: SERVER_ROW, label: "C" }],
          seats: [
            { id: SERVER_SEAT, label: "14", rowId: SERVER_ROW, status: "AVAILABLE" },
            { id: SERVER_SEAT_B, label: "15", rowId: null, status: "BLOCKED" },
          ],
        },
      ],
    });

    assert.equal(map.kind, "ticket-venue-layout");
    assert.equal(map.persists, false);
    assert.equal(map.layoutId, SERVER_LAYOUT);
    assert.equal(map.sections.length, 1);
    assert.equal(map.sections[0]?.code, "ORCH");
    assert.equal(map.sections[0]?.rows.length, 1);
    assert.deepEqual(map.sections[0]?.rows[0]?.seats, [
      { seatId: SERVER_SEAT, label: "14", status: "AVAILABLE" },
    ]);
    assert.deepEqual(map.sections[0]?.unassignedSeats, [
      { seatId: SERVER_SEAT_B, label: "15", status: "BLOCKED" },
    ]);
    assert.equal(map.sections[0]?.rows[0]?.labelConflict, false);
  });

  it("keeps the seat key server-owned and rejects label composites", () => {
    assert.deepEqual(serverSeatKey({ seatId: SERVER_SEAT, seatLabel: "14" }), {
      ownedBy: "server",
      seatId: SERVER_SEAT,
    });
    assert.deepEqual(serverSeatKey({ seatLabel: "14", sectionCode: "ORCH", rowLabel: "C" }), {
      ownedBy: "server",
      seatId: null,
      reason: "unassigned",
    });
    assert.equal(
      serverSeatKey({
        seatId: "ORCH:C:14",
        sectionCode: "ORCH",
        rowLabel: "C",
        seatLabel: "14",
      }).seatId,
      null
    );
    const labelKey = serverSeatKey({ seatId: "14", seatLabel: "14" });
    assert.equal(labelKey.seatId, null);
    if (labelKey.seatId === null) assert.equal(labelKey.reason, "label-composite");
    assert.throws(() => describeSeatSelection({ layoutId: SERVER_LAYOUT, seatId: "ORCH/C/14", sectionCode: "ORCH", rowLabel: "C", seatLabel: "14" }));
  });

  it("names an existing seat without holding, selling, paying, or admitting", () => {
    const intent = describeSeatSelection({
      layoutId: `  ${SERVER_LAYOUT}  `,
      seatId: SERVER_SEAT,
      seatLabel: "14",
    });
    assert.deepEqual(intent, {
      kind: "seat-selection-intent",
      layoutId: SERVER_LAYOUT,
      seatId: SERVER_SEAT,
      persists: false,
      holdWritten: false,
      inventoryChanged: false,
      sold: false,
      paid: false,
      admitted: false,
      mapEdited: false,
    });
  });

  it("lets a design snapshot display section, row, and seat without choosing them", () => {
    const copy = interpretDesignSnapshot({
      section: " Orchestra ",
      row: "C",
      seat: "14",
      gate: "B",
      class: "VIP",
    });
    assert.equal(copy.role, "display");
    assert.equal(copy.section, "Orchestra");
    assert.equal(copy.row, "C");
    assert.equal(copy.seat, "14");
    assert.equal(copy.gate, "B");
    assert.equal(copy.ticketClass, "VIP");
    assert.equal(copy.seatId, null);
    assert.equal(copy.choosesSeat, false);
    assert.equal(copy.reservesSeat, false);
    for (const field of ["section", "row", "seat", "gate", "class"] as const) {
      assert.equal(STUDIO_DISPLAY_FIELDS[field].choosesSeat, false);
      assert.equal(STUDIO_DISPLAY_FIELDS[field].reservesSeat, false);
    }
  });

  it("maps holds and issuance onto the existing ticket tables only", () => {
    const map = dependencyMap();
    assert.equal(map.venueMap.layout.model, "TicketVenueLayout");
    assert.equal(map.venueMap.layout.table, "ticket_venue_layouts");
    assert.equal(map.venueMap.section.model, "TicketVenueSection");
    assert.equal(map.venueMap.row.model, "TicketVenueRow");
    assert.equal(map.venueMap.seat.model, "TicketVenueSeat");
    assert.equal(map.venueMap.seat.table, "ticket_venue_seats");
    assert.equal(map.venueMap.seatKey.ownedBy, "server");
    assert.equal(map.venueMap.seatKey.field, "TicketVenueSeat.id");
    assert.deepEqual(map.venueMap.naturalUnique.seat, ["sectionId", "rowId", "label"]);
    assert.equal(map.holds.model, "TicketSeatHold");
    assert.equal(map.holds.table, "ticket_seat_holds");
    assert.equal(map.holds.writtenByThisPhase, false);
    assert.equal(map.issuance.offer.model, "Ticket");
    assert.equal(map.issuance.offer.table, "tickets");
    assert.equal(map.issuance.offer.classField, "offerClass");
    assert.equal(map.issuance.order.model, "TicketOrder");
    assert.equal(map.issuance.order.table, "ticket_orders");
    assert.equal(map.issuance.writtenByThisPhase, false);
    assert.equal(map.designSnapshot.store, "StudioProject.config");
    assert.equal(map.designSnapshot.mayChooseSeat, false);
    assert.equal(map.designSnapshot.mayReserveSeat, false);
    assert.equal(map.designSnapshot.display.section, "{{section}}");
    assert.equal(map.designSnapshot.display.row, "{{row}}");
    assert.equal(map.designSnapshot.display.seat, "{{seat}}");
    assert.equal(map.designSnapshot.alsoDisplay.gate, "{{entry_gate}}");
    assert.equal(map.designSnapshot.alsoDisplay.class, "{{ticket_class}}");
    assert.equal(map.gate.eventModel, "EventGate");
    assert.equal(map.gate.assignsSeat, false);
    assert.deepEqual(map.notVenueSchema, NOT_VENUE_SCHEMA);
    assert.equal(map.phase.secondVenueSchema, false);
    assert.equal(NOT_VENUE_SCHEMA.includes("SeatingPlan"), true);
  });

  it("flags a repeated label without minting a replacement seat id", () => {
    const map = describeLayoutMap({
      id: SERVER_LAYOUT,
      sections: [
        {
          id: SERVER_SECTION,
          code: "ORCH",
          rows: [{ id: SERVER_ROW, label: "C" }],
          seats: [
            { id: SERVER_SEAT, label: "14", rowId: SERVER_ROW, status: "HELD" },
            { id: SERVER_SEAT_B, label: "14", rowId: SERVER_ROW, status: "AVAILABLE" },
          ],
        },
      ],
    });
    const row = map.sections[0]?.rows[0];
    assert.equal(row?.labelConflict, true);
    assert.deepEqual(
      row?.seats.map((seat) => seat.seatId),
      [SERVER_SEAT, SERVER_SEAT_B]
    );
    assert.deepEqual(
      row?.seats.map((seat) => seat.status),
      ["HELD", "AVAILABLE"]
    );
  });

  it("keeps phase 4 from writing inventory and leaves the open limits open", () => {
    assert.equal(PHASE4.describes, true);
    assert.equal(PHASE4.persists, false);
    assert.equal(PHASE4.sellsSeats, false);
    assert.equal(PHASE4.writesHolds, false);
    assert.equal(PHASE4.takesPayment, false);
    assert.equal(PHASE4.admits, false);
    assert.equal(PHASE4.editsMap, false);
    assert.deepEqual(OPEN_LIMITS, [
      "independent-visual-review",
      "real-device-touch",
      "live-camera",
      "gallery-drop",
      "two-browser-edit",
      "postgresql-concurrency",
    ]);
    assert.deepEqual(NOT_CLAIMED, ["visual-approval-of-catalog-templates", "qr-decode"]);
    assert.equal(dependencyMap().openLimits.includes("postgresql-concurrency"), true);
    assert.equal(dependencyMap().notClaimed.includes("qr-decode"), true);
  });
});
