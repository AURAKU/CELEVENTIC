/**
 * Phase 4 contract for interactive venue maps and seat selection.
 *
 * This module describes the existing ticket-venue graph and the studio
 * display fields. It does not read or write a database, open a socket,
 * hold inventory, sell a seat, take payment, admit a guest, or edit a map.
 */

export const PHASE4 = {
  name: "interactive-venue-maps-and-seat-selection",
  describes: true,
  persists: false,
  sellsSeats: false,
  writesHolds: false,
  takesPayment: false,
  admits: false,
  editsMap: false,
  secondVenueSchema: false,
} as const;

/** Limits that remain open. This phase does not close them. */
export const OPEN_LIMITS = [
  "independent-visual-review",
  "real-device-touch",
  "live-camera",
  "gallery-drop",
  "two-browser-edit",
  "postgresql-concurrency",
] as const;

/** Outcomes this phase does not claim. */
export const NOT_CLAIMED = ["visual-approval-of-catalog-templates", "qr-decode"] as const;

export const VENUE_MODELS = {
  layout: { model: "TicketVenueLayout", table: "ticket_venue_layouts" },
  section: { model: "TicketVenueSection", table: "ticket_venue_sections" },
  row: { model: "TicketVenueRow", table: "ticket_venue_rows" },
  seat: { model: "TicketVenueSeat", table: "ticket_venue_seats" },
} as const;

/** Guest wedding and ceremony seating. Not a ticket venue map. */
export const NOT_VENUE_SCHEMA = [
  "SeatingPlan",
  "SeatingAssignment",
  "SeatingCompanionHold",
  "SeatingPartyPlan",
] as const;

/**
 * Studio fields already locked in `LOCKED_TICKET_FIELDS`.
 * Section, row, and seat are display copy. Gate and class are display copy too.
 * None of them choose or reserve a seat.
 */
export const STUDIO_DISPLAY_FIELDS = {
  section: { key: "section", variable: "{{section}}", choosesSeat: false, reservesSeat: false },
  row: { key: "row", variable: "{{row}}", choosesSeat: false, reservesSeat: false },
  seat: { key: "seat", variable: "{{seat}}", choosesSeat: false, reservesSeat: false },
  gate: { key: "gate", variable: "{{entry_gate}}", choosesSeat: false, reservesSeat: false },
  class: { key: "class", variable: "{{ticket_class}}", choosesSeat: false, reservesSeat: false },
} as const;

export type StudioDisplayKey = keyof typeof STUDIO_DISPLAY_FIELDS;

export function dependencyMap() {
  return {
    venueMap: {
      ...VENUE_MODELS,
      shape: "layout of sections, rows, and seats",
      seatKey: { ownedBy: "server" as const, field: "TicketVenueSeat.id" },
      naturalUnique: {
        section: ["layoutId", "code"],
        row: ["sectionId", "label"],
        seat: ["sectionId", "rowId", "label"],
      },
    },
    designSnapshot: {
      store: "StudioProject.config",
      kind: "ticket-design-v1",
      display: {
        section: STUDIO_DISPLAY_FIELDS.section.variable,
        row: STUDIO_DISPLAY_FIELDS.row.variable,
        seat: STUDIO_DISPLAY_FIELDS.seat.variable,
      },
      alsoDisplay: {
        gate: STUDIO_DISPLAY_FIELDS.gate.variable,
        class: STUDIO_DISPLAY_FIELDS.class.variable,
      },
      mayChooseSeat: false,
      mayReserveSeat: false,
    },
    holds: {
      model: "TicketSeatHold",
      table: "ticket_seat_holds",
      seatStatusField: "TicketVenueSeat.status",
      writtenByThisPhase: false,
    },
    issuance: {
      offer: { model: "Ticket", table: "tickets", classField: "offerClass" },
      order: { model: "TicketOrder", table: "ticket_orders" },
      writtenByThisPhase: false,
    },
    gate: {
      studioVariable: STUDIO_DISPLAY_FIELDS.gate.variable,
      eventModel: "EventGate",
      assignsSeat: false,
    },
    notVenueSchema: NOT_VENUE_SCHEMA,
    phase: PHASE4,
    openLimits: OPEN_LIMITS,
    notClaimed: NOT_CLAIMED,
  };
}

export type MapSeat = {
  id: string;
  label: string;
  rowId?: string | null;
  status?: string | null;
};

export type MapRow = {
  id: string;
  label: string;
};

export type MapSection = {
  id: string;
  code: string;
  name?: string | null;
  rows?: MapRow[];
  seats?: MapSeat[];
};

/** Shape already returned by `TicketVenueLayoutService.getLayoutMap`. */
export type MapLayout = {
  id: string;
  sections?: MapSection[];
};

export type DescribedSeat = {
  seatId: string;
  label: string;
  status: string | null;
};

export type DescribedRow = {
  rowId: string;
  label: string;
  seats: DescribedSeat[];
  labelConflict: boolean;
};

export type DescribedSection = {
  sectionId: string;
  code: string;
  name: string;
  rows: DescribedRow[];
  unassignedSeats: DescribedSeat[];
};

export type DescribedVenueMap = {
  kind: "ticket-venue-layout";
  persists: false;
  layoutId: string;
  sections: DescribedSection[];
};

export type ServerSeatKey =
  | { ownedBy: "server"; seatId: string }
  | { ownedBy: "server"; seatId: null; reason: "unassigned" | "label-composite" };

export type DesignSeatCopy = {
  role: "display";
  section: string;
  row: string;
  seat: string;
  gate: string;
  ticketClass: string;
  seatId: null;
  choosesSeat: false;
  reservesSeat: false;
};

export type SeatSelectionIntent = {
  kind: "seat-selection-intent";
  layoutId: string;
  seatId: string;
  persists: false;
  holdWritten: false;
  inventoryChanged: false;
  sold: false;
  paid: false;
  admitted: false;
  mapEdited: false;
};

function requiredText(value: string | null | undefined, label: string): string {
  const text = value?.trim() ?? "";
  if (!text) throw new Error(`${label} is required`);
  return text;
}

function labelComposites(input: {
  sectionCode?: string | null;
  rowLabel?: string | null;
  seatLabel?: string | null;
}): Set<string> {
  const section = input.sectionCode?.trim() ?? "";
  const row = input.rowLabel?.trim() ?? "";
  const seat = input.seatLabel?.trim() ?? "";
  const parts = [section, row, seat].filter((part) => part.length > 0);
  const composites = new Set<string>();
  if (seat) composites.add(seat);
  if (parts.length >= 2) {
    for (const separator of [":", "/", "|", "::", "-"]) {
      composites.add(parts.join(separator));
    }
  }
  return composites;
}

/**
 * The only seat key is `TicketVenueSeat.id`, assigned by the server.
 * Display labels and composites of those labels are not keys.
 */
export function serverSeatKey(input: {
  seatId?: string | null;
  sectionCode?: string | null;
  rowLabel?: string | null;
  seatLabel?: string | null;
}): ServerSeatKey {
  const seatId = input.seatId?.trim() ?? "";
  if (!seatId) return { ownedBy: "server", seatId: null, reason: "unassigned" };
  if (labelComposites(input).has(seatId)) {
    return { ownedBy: "server", seatId: null, reason: "label-composite" };
  }
  return { ownedBy: "server", seatId };
}

/**
 * Join the flat section payload (rows and seats as siblings) into a
 * layout of sections, rows, and seats. Missing row links stay unassigned.
 * Seat ids are copied. None are minted. Status is copied, never changed.
 */
export function describeLayoutMap(layout: MapLayout): DescribedVenueMap {
  const layoutId = requiredText(layout.id, "Venue layout id");
  const sections = (layout.sections ?? []).map((section): DescribedSection => {
    const sectionId = requiredText(section.id, "Venue section id");
    const code = requiredText(section.code, "Venue section code");
    const rows = section.rows ?? [];
    const rowIds = new Set<string>();
    for (const row of rows) rowIds.add(requiredText(row.id, "Venue row id"));

    const byRow = new Map<string, DescribedSeat[]>();
    for (const row of rows) byRow.set(row.id.trim(), []);
    const unassignedSeats: DescribedSeat[] = [];

    for (const seat of section.seats ?? []) {
      const described: DescribedSeat = {
        seatId: requiredText(seat.id, "Venue seat id"),
        label: requiredText(seat.label, "Venue seat label"),
        status: seat.status?.trim() || null,
      };
      const rowId = seat.rowId?.trim() || null;
      if (rowId && rowIds.has(rowId)) byRow.get(rowId)?.push(described);
      else unassignedSeats.push(described);
    }

    return {
      sectionId,
      code,
      name: section.name?.trim() || code,
      rows: rows.map((row) => {
        const rowId = row.id.trim();
        const rowSeats = byRow.get(rowId) ?? [];
        const labels = rowSeats.map((seat) => seat.label);
        return {
          rowId,
          label: requiredText(row.label, "Venue row label"),
          seats: rowSeats,
          labelConflict: new Set(labels).size !== labels.length,
        };
      }),
      unassignedSeats,
    };
  });

  return {
    kind: "ticket-venue-layout",
    persists: false,
    layoutId,
    sections,
  };
}

/** A design snapshot may show seat copy. It never selects or reserves a seat. */
export function interpretDesignSnapshot(fields: {
  section?: string | null;
  row?: string | null;
  seat?: string | null;
  gate?: string | null;
  class?: string | null;
}): DesignSeatCopy {
  return {
    role: "display",
    section: fields.section?.trim() ?? "",
    row: fields.row?.trim() ?? "",
    seat: fields.seat?.trim() ?? "",
    gate: fields.gate?.trim() ?? "",
    ticketClass: fields.class?.trim() ?? "",
    seatId: null,
    choosesSeat: false,
    reservesSeat: false,
  };
}

/**
 * Names a seat the server already identified. The intent is not a hold,
 * a sale, a payment, or an admission.
 */
export function describeSeatSelection(input: {
  layoutId: string;
  seatId?: string | null;
  sectionCode?: string | null;
  rowLabel?: string | null;
  seatLabel?: string | null;
}): SeatSelectionIntent {
  const layoutId = requiredText(input.layoutId, "Venue layout id");
  const key = serverSeatKey(input);
  if (!key.seatId) throw new Error("Seat selection requires a server-owned seat id");
  return {
    kind: "seat-selection-intent",
    layoutId,
    seatId: key.seatId,
    persists: false,
    holdWritten: false,
    inventoryChanged: false,
    sold: false,
    paid: false,
    admitted: false,
    mapEdited: false,
  };
}
