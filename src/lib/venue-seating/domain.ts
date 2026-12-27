/**
 * Phase 4 seating slice on the existing ticket venue tables.
 *
 * The architecture module stays descriptive. This module is the first
 * implementation slice: in-memory records shaped like the Prisma columns
 * already on TicketVenueLayout, TicketVenueSection, TicketVenueRow,
 * TicketVenueSeat, and TicketSeatHold. Seat identity is TicketVenueSeat.id.
 *
 * Schema gaps, kept in TypeScript because this slice adds no migration:
 * - Banquet, cinema, theatre, stadium, arena, conference, and VIP categories
 *   live in TicketVenueSection.metaJson.category. zoneKind stays the existing
 *   SEATED | STANDING | ACCESSIBLE | RESTRICTED | HOSPITALITY value.
 *   Accessible seats use TicketVenueSeat.accessible. Standing / general
 *   admission uses zoneKind STANDING. There is no extra category table.
 * - A pricing assignment is stored in TicketVenueSection.metaJson and the
 *   existing priceZone column. It references Ticket.offerClass. Amount and
 *   currency have no section columns, so they live in that JSON. Nothing
 *   here writes Ticket.price, Payment, or a payment provider.
 * - TicketVenueSeat has no x/y columns. viewBox, zoom, pan, and seat
 *   coordinates exist only on the pure layout document.
 * - Ticket and TicketOrder have no seat foreign key. Issuance is untouched.
 * - Gate text is caller-supplied display copy. EventGate is not assigned.
 * - TicketVenueLayoutService is unchanged. PostgreSQL concurrency stays open.
 *
 * Seat-label integration point (publishing files are unchanged):
 * LOCKED_TICKET_FIELDS in src/lib/ticketing-studio/model.ts
 *   section {{section}}, row {{row}}, seat {{seat}},
 *   gate {{entry_gate}}, class {{ticket_class}}.
 * exportSeatLabel is the typed display copy a later issued snapshot can show.
 */

export const TICKET_OFFER_CLASSES = [
  "GENERAL_ADMISSION",
  "VIP",
  "VVIP",
  "EARLY_BIRD",
  "GROUP",
  "COMPLIMENTARY",
  "STANDING",
  "MULTI_DAY",
  "SEASON",
  "MEMBERSHIP",
  "CORPORATE",
  "STAFF",
  "PRESS",
  "PARKING",
  "HOSPITALITY",
  "ADD_ON",
  "TIMED_ENTRY",
  "RESERVED_SEAT",
  "TABLE",
] as const;

export type TicketOfferClass = (typeof TICKET_OFFER_CLASSES)[number];

export const SEAT_CATEGORIES = [
  "cinema",
  "theatre",
  "stadium",
  "arena",
  "conference",
  "banquet",
  "vip",
  "accessible",
  "general-admission-standing",
] as const;

export type SeatCategory = (typeof SEAT_CATEGORIES)[number];

export const VENUE_KINDS = [
  "STADIUM",
  "ARENA",
  "CINEMA",
  "THEATRE",
  "CONCERT_HALL",
  "CONFERENCE",
  "HOSPITALITY",
  "MIXED",
] as const;

export type VenueKind = (typeof VENUE_KINDS)[number];

type ZoneKind = "SEATED" | "STANDING" | "ACCESSIBLE" | "RESTRICTED" | "HOSPITALITY";

export const CATEGORY_COLUMNS: Record<
  SeatCategory,
  { zoneKind: ZoneKind; accessible: boolean; standing: boolean; defaultOfferClass: TicketOfferClass }
> = {
  cinema: { zoneKind: "SEATED", accessible: false, standing: false, defaultOfferClass: "RESERVED_SEAT" },
  theatre: { zoneKind: "SEATED", accessible: false, standing: false, defaultOfferClass: "RESERVED_SEAT" },
  stadium: { zoneKind: "SEATED", accessible: false, standing: false, defaultOfferClass: "RESERVED_SEAT" },
  arena: { zoneKind: "SEATED", accessible: false, standing: false, defaultOfferClass: "RESERVED_SEAT" },
  conference: { zoneKind: "SEATED", accessible: false, standing: false, defaultOfferClass: "RESERVED_SEAT" },
  banquet: { zoneKind: "SEATED", accessible: false, standing: false, defaultOfferClass: "TABLE" },
  vip: { zoneKind: "HOSPITALITY", accessible: false, standing: false, defaultOfferClass: "VIP" },
  accessible: { zoneKind: "ACCESSIBLE", accessible: true, standing: false, defaultOfferClass: "RESERVED_SEAT" },
  "general-admission-standing": {
    zoneKind: "STANDING",
    accessible: false,
    standing: true,
    defaultOfferClass: "STANDING",
  },
};

/** Existing tables this slice is allowed to shape. Guest seating is absent. */
export const TABLE_MAP = {
  layout: { model: "TicketVenueLayout", table: "ticket_venue_layouts" },
  section: { model: "TicketVenueSection", table: "ticket_venue_sections" },
  row: { model: "TicketVenueRow", table: "ticket_venue_rows" },
  seat: { model: "TicketVenueSeat", table: "ticket_venue_seats" },
  hold: { model: "TicketSeatHold", table: "ticket_seat_holds" },
  offer: { model: "Ticket", table: "tickets", classField: "offerClass" },
  order: { model: "TicketOrder", table: "ticket_orders" },
} as const;

export const SCHEMA_GAPS = [
  "TicketVenueSeat has no coordinate columns. viewBox, zoom, pan, and seat x/y exist only on the layout document.",
  "No pricing-assignment table. The assignment is stored in TicketVenueSection.metaJson and the existing priceZone column. It references Ticket.offerClass and does not write Ticket.price, Payment, or a provider.",
  "Ticket and TicketOrder have no seat foreign key. This slice does not issue tickets or orders.",
  "Banquet, cinema, theatre, stadium, arena, conference, and VIP categories are stored in TicketVenueSection.metaJson.category. zoneKind remains the existing SEATED, STANDING, ACCESSIBLE, RESTRICTED, or HOSPITALITY value.",
  "Gate display text is supplied by the caller. This slice does not read or assign EventGate.",
  "Hold policy is unit-tested in memory against TicketSeatHold columns. TicketVenueLayoutService is unchanged, and PostgreSQL concurrency remains open.",
] as const;

export const SEATING_SLICE = {
  name: "venue-seating-studio",
  writesHoldRecords: true,
  holdModel: "TicketSeatHold",
  seatKey: "TicketVenueSeat.id",
  sellsSeats: false,
  writesIssuance: false,
  takesPayment: false,
  admits: false,
  mapEditorUi: false,
  realtimeAvailability: false,
} as const;

export const HOLD_TTL_MS = 10 * 60 * 1000;

export const LAYOUT_GEOMETRY = {
  origin: 24,
  seat: 28,
  gap: 8,
  rowPitch: 40,
  sectionGap: 48,
  standingWrap: 10,
} as const;

const SEAT_LABEL_VARIABLES = {
  section: "{{section}}",
  row: "{{row}}",
  seat: "{{seat}}",
  gate: "{{entry_gate}}",
  class: "{{ticket_class}}",
} as const;

export const SEAT_LABEL_INTEGRATION_POINT = "src/lib/ticketing-studio/model.ts#LOCKED_TICKET_FIELDS";

export type VenueSeatingErrorCode =
  | "organizer-scope"
  | "invalid"
  | "unavailable"
  | "double-booked"
  | "unknown-ticket-class";

export class VenueSeatingError extends Error {
  readonly code: VenueSeatingErrorCode;

  constructor(code: VenueSeatingErrorCode, message: string) {
    super(message);
    this.name = "VenueSeatingError";
    this.code = code;
  }
}

export type LayoutRecord = {
  id: string;
  venueId: string | null;
  ownerUserId: string;
  name: string;
  venueKind: VenueKind;
  status: "DRAFT" | "PUBLISHED" | "ARCHIVED";
  version: number;
  publishedAt: string | null;
  metaJson: string;
  createdAt: string;
  updatedAt: string;
};

export type SectionMeta = {
  category: SeatCategory;
  pricingAssignments: PricingAssignment[];
};

export type SectionRecord = {
  id: string;
  layoutId: string;
  code: string;
  name: string;
  zoneKind: ZoneKind;
  priceZone: string | null;
  sortOrder: number;
  metaJson: string;
};

export type RowRecord = {
  id: string;
  sectionId: string;
  label: string;
  sortOrder: number;
};

export type SeatStatus = "AVAILABLE" | "HELD" | "SOLD" | "BLOCKED" | "ACCESSIBLE";

export type SeatRecord = {
  id: string;
  sectionId: string;
  rowId: string | null;
  label: string;
  status: SeatStatus;
  priceZone: string | null;
  accessible: boolean;
  sortOrder: number;
};

export type HoldStatus = "HELD" | "EXPIRED" | "CONVERTED" | "RELEASED";

/** Column shape of TicketSeatHold. expiresAt is the hold clock. */
export type HoldRecord = {
  id: string;
  layoutId: string;
  seatId: string;
  userId: string;
  eventId: string | null;
  status: HoldStatus;
  expiresAt: string;
  createdAt: string;
};

export type PricingAssignment = {
  id: string;
  sectionId: string;
  category: SeatCategory;
  ticketClass: TicketOfferClass;
  /** Optional Ticket.id reference. The Ticket row is not loaded or charged. */
  ticketId: string | null;
  priceZone: string;
  /** Display amount in minor units. Stored in section metaJson. */
  amountMinor: number;
  currency: string;
  chargesCard: false;
  paymentProviderChanged: false;
};

export type RowSpec = {
  label: string;
  seats: string[] | number;
  accessibleLabels?: string[];
  blockedLabels?: string[];
};

export type VenueGraph = {
  layout: LayoutRecord;
  sections: SectionRecord[];
  rows: RowRecord[];
  seats: SeatRecord[];
  holds: HoldRecord[];
};

export type LayoutSeatPoint = {
  seatId: string;
  label: string;
  x: number;
  y: number;
  status: SeatStatus;
  accessible: boolean;
  category: SeatCategory;
  priceZone: string | null;
  reservesSeat: false;
};

export type LayoutDocument = {
  kind: "venue-layout-document";
  persists: false;
  reservesSeat: false;
  layoutId: string;
  ownerUserId: string;
  venueKind: VenueKind;
  viewBox: { x: number; y: number; width: number; height: number };
  zoom: number;
  pan: { x: number; y: number };
  sections: Array<{
    sectionId: string;
    code: string;
    name: string;
    category: SeatCategory;
    zoneKind: ZoneKind;
    rows: Array<{ rowId: string; label: string; seats: LayoutSeatPoint[] }>;
    unassignedSeats: LayoutSeatPoint[];
  }>;
};

export type IssuedSeatLabel = {
  role: "display";
  section: string;
  row: string;
  seat: string;
  gate: string;
  class: string;
  variables: typeof SEAT_LABEL_VARIABLES;
  seatId: null;
  choosesSeat: false;
  reservesSeat: false;
  integrationPoint: typeof SEAT_LABEL_INTEGRATION_POINT;
};

export type ViewState = {
  zoom?: number;
  pan?: { x: number; y: number };
};

function requiredText(value: string | null | undefined, label: string): string {
  const text = value?.trim() ?? "";
  if (!text) throw new VenueSeatingError("invalid", `${label} is required`);
  return text;
}

function clone<T>(value: T): T {
  return structuredClone(value);
}

export function parseSectionMeta(metaJson: string): SectionMeta {
  const raw = JSON.parse(metaJson) as Partial<SectionMeta>;
  if (!raw.category || !SEAT_CATEGORIES.includes(raw.category)) {
    throw new VenueSeatingError("invalid", "Section category is missing");
  }
  return {
    category: raw.category,
    pricingAssignments: Array.isArray(raw.pricingAssignments) ? raw.pricingAssignments : [],
  };
}

export function seatCategory(section: SectionRecord, seat: SeatRecord): SeatCategory {
  if (seat.accessible) return "accessible";
  return parseSectionMeta(section.metaJson).category;
}

function isOfferClass(value: string): value is TicketOfferClass {
  return (TICKET_OFFER_CLASSES as readonly string[]).includes(value);
}

function expandLabels(seats: string[] | number): string[] {
  if (typeof seats === "number") {
    if (!Number.isInteger(seats) || seats < 1 || seats > 80) {
      throw new VenueSeatingError("invalid", "Seat count must be from 1 to 80");
    }
    return Array.from({ length: seats }, (_, index) => String(index + 1));
  }
  if (!Array.isArray(seats) || seats.length < 1 || seats.length > 80) {
    throw new VenueSeatingError("invalid", "A row needs from 1 to 80 seats");
  }
  const labels = seats.map((label) => requiredText(label, "Seat label"));
  if (new Set(labels).size !== labels.length) {
    throw new VenueSeatingError("invalid", "Seat labels must be unique in a row");
  }
  return labels;
}

function subset(labels: string[] | undefined, known: Set<string>, name: string): Set<string> {
  const picked = new Set<string>();
  for (const label of labels ?? []) {
    const text = requiredText(label, name);
    if (!known.has(text) || picked.has(text)) {
      throw new VenueSeatingError("invalid", `${name} must match a seat in the row`);
    }
    picked.add(text);
  }
  return picked;
}

function finiteNumber(value: number, label: string): number {
  if (!Number.isFinite(value)) throw new VenueSeatingError("invalid", `${label} must be a finite number`);
  return value;
}

export function withView(document: LayoutDocument, view?: ViewState): LayoutDocument {
  const zoom = view?.zoom == null ? document.zoom : finiteNumber(view.zoom, "Zoom");
  if (zoom <= 0) throw new VenueSeatingError("invalid", "Zoom must be greater than 0");
  const pan = view?.pan ?? document.pan;
  return {
    ...clone(document),
    zoom,
    pan: {
      x: finiteNumber(pan.x, "Pan x"),
      y: finiteNumber(pan.y, "Pan y"),
    },
    persists: false,
    reservesSeat: false,
  };
}

/**
 * Display copy for a later issued snapshot.
 * The returned seatId stays null, so the snapshot cannot reserve a seat.
 */
export function exportSeatLabel(fields: {
  section?: string | null;
  row?: string | null;
  seat?: string | null;
  gate?: string | null;
  class?: string | null;
}): IssuedSeatLabel {
  return {
    role: "display",
    section: fields.section?.trim() ?? "",
    row: fields.row?.trim() ?? "",
    seat: fields.seat?.trim() ?? "",
    gate: fields.gate?.trim() ?? "",
    class: fields.class?.trim() ?? "",
    variables: SEAT_LABEL_VARIABLES,
    seatId: null,
    choosesSeat: false,
    reservesSeat: false,
    integrationPoint: SEAT_LABEL_INTEGRATION_POINT,
  };
}

function point(
  seat: SeatRecord,
  section: SectionRecord,
  x: number,
  y: number
): LayoutSeatPoint {
  return {
    seatId: seat.id,
    label: seat.label,
    x,
    y,
    status: seat.status,
    accessible: seat.accessible,
    category: seatCategory(section, seat),
    priceZone: seat.priceZone,
    reservesSeat: false,
  };
}

export function buildLayoutDocument(graph: VenueGraph, view?: ViewState): LayoutDocument {
  const { origin, seat: seatSize, gap, rowPitch, sectionGap, standingWrap } = LAYOUT_GEOMETRY;
  let cursorY: number = origin;
  let maxX: number = origin;
  let maxY: number = origin;
  const sections = graph.sections.map((section) => {
    const sectionRows = graph.rows.filter((row) => row.sectionId === section.id);
    const sectionSeats = graph.seats.filter((seat) => seat.sectionId === section.id);
    const rows = sectionRows.map((row, rowIndex) => {
      const y = cursorY + rowIndex * rowPitch;
      const seats = sectionSeats
        .filter((seat) => seat.rowId === row.id)
        .map((seat, seatIndex) => {
          const x = origin + seatIndex * (seatSize + gap);
          maxX = Math.max(maxX, x + seatSize);
          maxY = Math.max(maxY, y + seatSize);
          return point(seat, section, x, y);
        });
      return { rowId: row.id, label: row.label, seats };
    });
    const rowIds = new Set(sectionRows.map((row) => row.id));
    const unassigned = sectionSeats.filter((seat) => !seat.rowId || !rowIds.has(seat.rowId));
    const unassignedSeats = unassigned.map((seat, index) => {
      const column = index % standingWrap;
      const line = Math.floor(index / standingWrap);
      const x = origin + column * (seatSize + gap);
      const y = cursorY + sectionRows.length * rowPitch + line * rowPitch;
      maxX = Math.max(maxX, x + seatSize);
      maxY = Math.max(maxY, y + seatSize);
      return point(seat, section, x, y);
    });
    const lines = sectionRows.length + Math.ceil(unassigned.length / standingWrap);
    cursorY += Math.max(lines, 1) * rowPitch + sectionGap;
    return {
      sectionId: section.id,
      code: section.code,
      name: section.name,
      category: parseSectionMeta(section.metaJson).category,
      zoneKind: section.zoneKind,
      rows,
      unassignedSeats,
    };
  });

  const document: LayoutDocument = {
    kind: "venue-layout-document",
    persists: false,
    reservesSeat: false,
    layoutId: graph.layout.id,
    ownerUserId: graph.layout.ownerUserId,
    venueKind: graph.layout.venueKind,
    viewBox: {
      x: 0,
      y: 0,
      width: maxX + origin,
      height: maxY + origin,
    },
    zoom: 1,
    pan: { x: 0, y: 0 },
    sections,
  };
  return withView(document, view);
}

export class VenueSeating {
  private readonly layouts = new Map<string, LayoutRecord>();
  private readonly sections = new Map<string, SectionRecord>();
  private readonly rows = new Map<string, RowRecord>();
  private readonly seats = new Map<string, SeatRecord>();
  private readonly holds = new Map<string, HoldRecord>();
  private seq = 0;

  constructor(private readonly now: () => Date) {}

  private id(kind: string): string {
    this.seq += 1;
    return `vs${kind}${String(this.seq).padStart(20, "0")}`;
  }

  private stamp(): string {
    return this.now().toISOString();
  }

  private requireLayout(organizerId: string, layoutId: string): LayoutRecord {
    const owner = requiredText(organizerId, "Organizer id");
    const layout = this.layouts.get(requiredText(layoutId, "Venue layout id"));
    if (!layout || layout.ownerUserId !== owner) {
      throw new VenueSeatingError("organizer-scope", "Layout is outside this organizer's scope");
    }
    return layout;
  }

  private holdsFor(seatId: string): HoldRecord[] {
    return [...this.holds.values()].filter((hold) => hold.seatId === seatId);
  }

  private activeHold(seatId: string, now: Date): HoldRecord | null {
    return (
      this.holdsFor(seatId).find(
        (hold) => hold.status === "HELD" && Date.parse(hold.expiresAt) > now.getTime()
      ) ?? null
    );
  }

  defineLayout(input: {
    organizerId: string;
    name: string;
    venueKind?: string;
    venueId?: string | null;
  }): LayoutRecord {
    const ownerUserId = requiredText(input.organizerId, "Organizer id");
    const name = requiredText(input.name, "Layout name");
    const venueKind = (input.venueKind?.trim() || "MIXED") as VenueKind;
    if (!(VENUE_KINDS as readonly string[]).includes(venueKind)) {
      throw new VenueSeatingError("invalid", "Venue kind must be one of the existing layout kinds");
    }
    const timestamp = this.stamp();
    const layout: LayoutRecord = {
      id: this.id("layout"),
      venueId: input.venueId?.trim() || null,
      ownerUserId,
      name,
      venueKind,
      status: "DRAFT",
      version: 1,
      publishedAt: null,
      metaJson: "{}",
      createdAt: timestamp,
      updatedAt: timestamp,
    };
    this.layouts.set(layout.id, layout);
    return clone(layout);
  }

  defineZone(input: {
    organizerId: string;
    layoutId: string;
    category: SeatCategory;
    code: string;
    name: string;
    priceZone?: string | null;
    rows?: RowSpec[];
    standingPlaces?: number;
  }): { section: SectionRecord; rows: RowRecord[]; seats: SeatRecord[] } {
    const layout = this.requireLayout(input.organizerId, input.layoutId);
    if (layout.status === "ARCHIVED") throw new VenueSeatingError("invalid", "Layout archived");
    if (!SEAT_CATEGORIES.includes(input.category)) {
      throw new VenueSeatingError("invalid", "Unknown seat category");
    }
    const columns = CATEGORY_COLUMNS[input.category];
    const code = requiredText(input.code, "Section code").toUpperCase();
    const name = requiredText(input.name, "Section name");
    if ([...this.sections.values()].some((section) => section.layoutId === layout.id && section.code === code)) {
      throw new VenueSeatingError("invalid", "Section code already exists on this layout");
    }

    const rowSpecs = input.rows ?? [];
    const standingPlaces = input.standingPlaces ?? 0;
    if (columns.standing) {
      if (rowSpecs.length > 0) {
        throw new VenueSeatingError("invalid", "Standing zones use capacity places");
      }
      if (!Number.isInteger(standingPlaces) || standingPlaces < 1 || standingPlaces > 500) {
        throw new VenueSeatingError("invalid", "Standing capacity must be from 1 to 500");
      }
    } else if (standingPlaces !== 0 || rowSpecs.length < 1) {
      throw new VenueSeatingError("invalid", "This category needs at least one row");
    }

    const draftedRows: Array<{ label: string; sortOrder: number; seats: Array<Omit<SeatRecord, "id" | "sectionId" | "rowId">> }> = [];
    const seenRowLabels = new Set<string>();
    rowSpecs.forEach((row, rowIndex) => {
      const label = requiredText(row.label, "Row label");
      if (seenRowLabels.has(label)) throw new VenueSeatingError("invalid", "Row labels must be unique in a section");
      seenRowLabels.add(label);
      const labels = expandLabels(row.seats);
      const known = new Set(labels);
      const accessibleLabels = subset(row.accessibleLabels, known, "Accessible seat");
      const blockedLabels = subset(row.blockedLabels, known, "Blocked seat");
      for (const blocked of blockedLabels) {
        if (accessibleLabels.has(blocked)) {
          throw new VenueSeatingError("invalid", "A seat cannot be both blocked and marked accessible in one row spec");
        }
      }
      draftedRows.push({
        label,
        sortOrder: rowIndex,
        seats: labels.map((seatLabel, seatIndex) => {
          const blocked = blockedLabels.has(seatLabel);
          const accessible = columns.accessible || accessibleLabels.has(seatLabel);
          const status: SeatStatus = blocked ? "BLOCKED" : accessible ? "ACCESSIBLE" : "AVAILABLE";
          return {
            label: seatLabel,
            status,
            priceZone: input.priceZone?.trim() || null,
            accessible,
            sortOrder: seatIndex,
          };
        }),
      });
    });

    const section: SectionRecord = {
      id: this.id("section"),
      layoutId: layout.id,
      code,
      name,
      zoneKind: columns.zoneKind,
      priceZone: input.priceZone?.trim() || null,
      sortOrder: [...this.sections.values()].filter((item) => item.layoutId === layout.id).length,
      metaJson: JSON.stringify({ category: input.category, pricingAssignments: [] } satisfies SectionMeta),
    };
    const rows: RowRecord[] = [];
    const seats: SeatRecord[] = [];
    for (const drafted of draftedRows) {
      const row: RowRecord = {
        id: this.id("row"),
        sectionId: section.id,
        label: drafted.label,
        sortOrder: drafted.sortOrder,
      };
      rows.push(row);
      for (const draftedSeat of drafted.seats) {
        seats.push({
          id: this.id("seat"),
          sectionId: section.id,
          rowId: row.id,
          ...draftedSeat,
        });
      }
    }
    if (columns.standing) {
      for (let index = 0; index < standingPlaces; index += 1) {
        seats.push({
          id: this.id("seat"),
          sectionId: section.id,
          rowId: null,
          label: String(index + 1),
          status: "AVAILABLE",
          priceZone: input.priceZone?.trim() || null,
          accessible: false,
          sortOrder: index,
        });
      }
    }

    this.sections.set(section.id, section);
    for (const row of rows) this.rows.set(row.id, row);
    for (const seat of seats) this.seats.set(seat.id, seat);
    layout.updatedAt = this.stamp();
    return { section: clone(section), rows: clone(rows), seats: clone(seats) };
  }

  assignPricing(input: {
    organizerId: string;
    layoutId: string;
    sectionId: string;
    ticketClass: string;
    priceZone?: string;
    amountMinor?: number;
    currency?: string;
    ticketId?: string | null;
  }): PricingAssignment {
    const layout = this.requireLayout(input.organizerId, input.layoutId);
    const section = this.sections.get(requiredText(input.sectionId, "Section id"));
    if (!section || section.layoutId !== layout.id) {
      throw new VenueSeatingError("invalid", "Section is not on this layout");
    }
    const ticketClass = requiredText(input.ticketClass, "Ticket class").toUpperCase();
    if (!isOfferClass(ticketClass)) {
      throw new VenueSeatingError("unknown-ticket-class", "Ticket class must be an existing offer class");
    }
    const amountMinor = input.amountMinor ?? 0;
    if (!Number.isInteger(amountMinor) || amountMinor < 0) {
      throw new VenueSeatingError("invalid", "Amount must be a non-negative integer in minor units");
    }
    const currency = (input.currency?.trim() || "GHS").toUpperCase();
    if (!/^[A-Z]{3}$/.test(currency)) throw new VenueSeatingError("invalid", "Currency must be a 3-letter code");
    const meta = parseSectionMeta(section.metaJson);
    const assignment: PricingAssignment = {
      id: this.id("price"),
      sectionId: section.id,
      category: meta.category,
      ticketClass,
      ticketId: input.ticketId?.trim() || null,
      priceZone: input.priceZone?.trim() || ticketClass,
      amountMinor,
      currency,
      chargesCard: false,
      paymentProviderChanged: false,
    };
    section.priceZone = assignment.priceZone;
    section.metaJson = JSON.stringify({
      category: meta.category,
      pricingAssignments: [assignment],
    } satisfies SectionMeta);
    for (const seat of this.seats.values()) {
      if (seat.sectionId === section.id) seat.priceZone = assignment.priceZone;
    }
    layout.updatedAt = this.stamp();
    return clone(assignment);
  }

  /**
   * One action, all or nothing. An unexpired HELD row on any targeted seat
   * rejects the whole group. Expired HELD rows do not block, and they are
   * marked EXPIRED only when the new group is written.
   */
  holdSeats(input: {
    organizerId: string;
    layoutId: string;
    seatIds: string[];
    userId?: string;
    eventId?: string | null;
    expiresAt?: Date;
  }): { holds: HoldRecord[]; expiresAt: string; allOrNothing: true } {
    const layout = this.requireLayout(input.organizerId, input.layoutId);
    if (layout.status === "ARCHIVED") throw new VenueSeatingError("invalid", "Layout archived");
    const seatIds = [...new Set((input.seatIds ?? []).map((seatId) => seatId?.trim() ?? "").filter(Boolean))];
    if (!seatIds.length) throw new VenueSeatingError("invalid", "Select at least one seat");

    const now = this.now();
    if (Number.isNaN(now.getTime())) throw new VenueSeatingError("invalid", "Clock is invalid");
    const expiresAt = input.expiresAt ?? new Date(now.getTime() + HOLD_TTL_MS);
    if (!(expiresAt instanceof Date) || Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime()) {
      throw new VenueSeatingError("invalid", "Hold expiration must be in the future");
    }
    const userId = input.userId?.trim() || layout.ownerUserId;
    const eventId = input.eventId?.trim() || null;

    const targets: SeatRecord[] = [];
    for (const seatId of seatIds) {
      const seat = this.seats.get(seatId);
      const section = seat ? this.sections.get(seat.sectionId) : undefined;
      if (!seat || !section || section.layoutId !== layout.id) {
        throw new VenueSeatingError("invalid", "Seat is not on this layout");
      }
      if (this.activeHold(seat.id, now)) {
        throw new VenueSeatingError("double-booked", `Seat ${seat.label} already held`);
      }
      if (seat.status === "SOLD" || seat.status === "BLOCKED") {
        throw new VenueSeatingError("unavailable", `Seat ${seat.label} unavailable`);
      }
      if (seat.status === "HELD") {
        const expired = this.holdsFor(seat.id).some(
          (hold) => hold.status === "HELD" && Date.parse(hold.expiresAt) <= now.getTime()
        );
        if (!expired) throw new VenueSeatingError("unavailable", `Seat ${seat.label} unavailable`);
      } else if (seat.status !== "AVAILABLE" && seat.status !== "ACCESSIBLE") {
        throw new VenueSeatingError("unavailable", `Seat ${seat.label} unavailable`);
      }
      targets.push(seat);
    }

    const createdAt = now.toISOString();
    const expiresAtIso = expiresAt.toISOString();
    const written: HoldRecord[] = [];
    for (const seat of targets) {
      for (const hold of this.holdsFor(seat.id)) {
        if (hold.status === "HELD" && Date.parse(hold.expiresAt) <= now.getTime()) hold.status = "EXPIRED";
      }
      seat.status = "HELD";
      const hold: HoldRecord = {
        id: this.id("hold"),
        layoutId: layout.id,
        seatId: seat.id,
        userId,
        eventId,
        status: "HELD",
        expiresAt: expiresAtIso,
        createdAt,
      };
      this.holds.set(hold.id, hold);
      written.push(hold);
    }
    layout.updatedAt = createdAt;
    return { holds: clone(written), expiresAt: expiresAtIso, allOrNothing: true };
  }

  listLayouts(organizerId: string): LayoutRecord[] {
    const owner = requiredText(organizerId, "Organizer id");
    return [...this.layouts.values()]
      .filter((layout) => layout.ownerUserId === owner)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
      .map((layout) => clone(layout));
  }

  readLayout(organizerId: string, layoutId: string): VenueGraph {
    const layout = this.requireLayout(organizerId, layoutId);
    const sections = [...this.sections.values()]
      .filter((section) => section.layoutId === layout.id)
      .sort((a, b) => a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
    const sectionIds = new Set(sections.map((section) => section.id));
    const rows = [...this.rows.values()]
      .filter((row) => sectionIds.has(row.sectionId))
      .sort((a, b) => a.sectionId.localeCompare(b.sectionId) || a.sortOrder - b.sortOrder);
    const seats = [...this.seats.values()]
      .filter((seat) => sectionIds.has(seat.sectionId))
      .sort((a, b) => a.sectionId.localeCompare(b.sectionId) || a.sortOrder - b.sortOrder || a.id.localeCompare(b.id));
    const holds = [...this.holds.values()]
      .filter((hold) => hold.layoutId === layout.id)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
    return clone({ layout, sections, rows, seats, holds });
  }

  layoutDocument(organizerId: string, layoutId: string, view?: ViewState): LayoutDocument {
    return buildLayoutDocument(this.readLayout(organizerId, layoutId), view);
  }

  displaySeatLabel(
    organizerId: string,
    layoutId: string,
    seatId: string,
    extras?: { gate?: string | null; class?: string | null }
  ): IssuedSeatLabel {
    const graph = this.readLayout(organizerId, layoutId);
    const seat = graph.seats.find((item) => item.id === seatId);
    if (!seat) throw new VenueSeatingError("invalid", "Seat is not on this layout");
    const section = graph.sections.find((item) => item.id === seat.sectionId);
    if (!section) throw new VenueSeatingError("invalid", "Seat is not on this layout");
    const row = seat.rowId ? graph.rows.find((item) => item.id === seat.rowId) : undefined;
    const priced = parseSectionMeta(section.metaJson).pricingAssignments[0]?.ticketClass;
    return exportSeatLabel({
      section: section.name,
      row: row?.label ?? "",
      seat: seat.label,
      gate: extras?.gate,
      class: extras?.class ?? priced ?? "",
    });
  }
}

export function createVenueSeating(options?: { now?: () => Date }): VenueSeating {
  return new VenueSeating(options?.now ?? (() => new Date()));
}
