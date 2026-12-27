# Phase 4 — Interactive venue maps and seat selection

**Status:** architecture only, on `feature/venue-seating-architecture` at baseline `6921b4b1`.

This phase describes how a later interactive map must read the ticket venue graph and how a design snapshot may show section, row, and seat. It does not sell seats, write holds, take payment, admit anyone, or edit a map. It does not add a venue schema. `prisma/schema.prisma` stays unchanged.

The machine-readable contract is `dependencyMap()` in `src/lib/venue-seating/architecture.ts`. That module is pure: no database, filesystem, or network.

## Dependency map

A venue map is a layout of sections, rows, and seats. Those are already `TicketVenueLayout`, `TicketVenueSection`, `TicketVenueRow`, and `TicketVenueSeat`.

| Role | Model | Table | Identity a later map must reuse |
|---|---|---|---|
| Layout | `TicketVenueLayout` | `ticket_venue_layouts` | `id`. Optional `venueId` may point at a marketplace venue. `ownerUserId` owns the draft. `venueKind`, `status` (`DRAFT` \| `PUBLISHED` \| `ARCHIVED`), `version`, `metaJson`. |
| Section | `TicketVenueSection` | `ticket_venue_sections` | `id`, unique `(layoutId, code)`. `zoneKind` (`SEATED` \| `STANDING` \| `ACCESSIBLE` \| `RESTRICTED` \| `HOSPITALITY`). `priceZone` is a price label, not a ticket class and not a hold. |
| Row | `TicketVenueRow` | `ticket_venue_rows` | `id`, unique `(sectionId, label)`. |
| Seat | `TicketVenueSeat` | `ticket_venue_seats` | **Seat key is `id`, and the server assigns it.** Unique `(sectionId, rowId, label)` is a database constraint, not a client key. `status` is `AVAILABLE` \| `HELD` \| `SOLD` \| `BLOCKED` \| `ACCESSIBLE`. `rowId` is optional. |
| Hold | `TicketSeatHold` | `ticket_seat_holds` | `seatId` → `TicketVenueSeat.id`, `layoutId`, `userId`, optional `eventId`. `status` is `HELD` \| `EXPIRED` \| `CONVERTED` \| `RELEASED`. `expiresAt` is the hold clock. |
| Issued offer | `Ticket` | `tickets` | Quantity offer. Class lives on `offerClass` (legacy mirror `type`). Inventory publication is `inventoryState` and `soldCount`. No section, row, or seat columns. |
| Issued order | `TicketOrder` | `ticket_orders` | Purchase record for a `Ticket`. No seat foreign key. |
| Design snapshot | `StudioProject.config` | `studio_projects` | `ticket-design-v1` document. Display copy only. |
| Gate | `EventGate` | `event_gates` | Event entry point (`name`, `location`). Not a seat. |

Guest seating stays a different product: `SeatingPlan`, `SeatingAssignment`, `SeatingCompanionHold`, and `SeatingPartyPlan` (`seating_plans` and related tables). A later map must not read or write those rows as ticket inventory. TIX-5 entitlement tables are a separate proposal and are not a second venue schema for this phase.

## What a later implementation must reuse

- **Graph.** `TicketVenueLayout` → sections → rows, and seats that point at `sectionId` plus optional `rowId`. Do not add `VenueMap`, `SeatMap`, `SeatReservation`, or any parallel seat table.
- **Read path already in the tree.** `TicketVenueLayoutService.getLayoutMap` returns sections with `rows` and `seats` as siblings. Seats carry `id`, `label`, `status`, `accessible`, `priceZone`, and `rowId`. Join seats onto rows by `rowId` in memory. Seats with a null or unknown `rowId` stay unassigned; do not invent a row or a new id for them. `describeLayoutMap` is that join, and it does not persist.
- **Existing service and routes, unchanged by this phase.** `src/services/tickets/venue-layout.service.ts`, `GET/POST /api/tickets/venues/layouts`, `GET/PATCH /api/tickets/venues/layouts/[id]`, and `/dashboard/ticketing/venues`. `holdSeats` already writes `TicketSeatHold` and `TicketVenueSeat.status`. This phase does not call it. A later hold must keep writing those existing rows.
- **Seat key.** Callers pass `TicketVenueSeat.id` that the server already stored. A label, or a composite such as `ORCH:C:14`, is display text. `serverSeatKey` refuses to treat it as an id. `describeSeatSelection` returns an intent with `persists: false` and does not change inventory.
- **Studio display fields.** `LOCKED_TICKET_FIELDS` in `src/lib/ticketing-studio/model.ts`:

  | Key | Variable | Later source of truth | What the snapshot may do |
  |---|---|---|---|
  | `section` | `{{section}}` | `TicketVenueSection.code` / `name` after a server seat is known | Show text |
  | `row` | `{{row}}` | `TicketVenueRow.label` | Show text |
  | `seat` | `{{seat}}` | `TicketVenueSeat.label` | Show text |
  | `gate` | `{{entry_gate}}` | `EventGate.name` (scan log field is `QrScan.gate`) | Show text. Does not assign a seat. |
  | `class` | `{{ticket_class}}` | `Ticket.offerClass` | Show text. Does not assign a seat. |

  `syntheticTicketContext` (`Orchestra`, `C`, `14`, `B`, `VIP`) is preview copy. It is not a selected seat. Compact templates may omit the section and row blocks (`holder`, `event`, `gate`, `seat`, `class` only). Hiding a block does not assign or release a seat.
- **Snapshot boundary already enforced.** Design documents reject `price`, `ticketOrderId`, `admissionToken`, `ledgerId`, `paymentId`, `ownerId`, and `inventory`. A map click must not be stored into `StudioProject.config` as a reservation. `interpretDesignSnapshot` keeps `seatId` null.
- **Holds and issuance stay on the ticket tables.** Holds are `TicketSeatHold` plus `TicketVenueSeat.status`. Issuance is `Ticket` and `TicketOrder`. Credentials already hang off `Ticket.qrToken` and `QrCode.ticketId`. There is no seat foreign key on `Ticket` today. Adding one would be a later schema decision on these tables, not a new venue model, and it is out of this phase.
- **Admission and payment stay where they are.** This phase does not scan, decode a QR payload, or create a `Payment`. Preview QR in the studio remains presentation (`TICKET_QR_PREVIEW_PAYLOAD`).

## Phase boundary

`PHASE4` describes and does not persist. It does not sell seats, write holds, take payment, admit, or edit a map.

`OPEN_LIMITS` stay open: independent visual review, real-device touch, live camera, gallery drop, two-browser edit, and PostgreSQL concurrency.

This document does not claim visual approval of the catalog templates and does not decode QR codes.

## Implementation slice

The dependency map above is unchanged. `src/lib/venue-seating/architecture.ts` still only describes the graph. The first implementation slice is `src/lib/venue-seating/domain.ts`, brought onto ancestor `10b74895` from architecture commit `1b7d7a4f`.

That slice writes in-memory records shaped as `TicketVenueLayout`, `TicketVenueSection`, `TicketVenueRow`, `TicketVenueSeat`, and `TicketSeatHold`. Seat identity remains `TicketVenueSeat.id`. Holds carry `expiresAt`. A group hold is one action: every targeted seat is free of an unexpired `HELD` row, or the action writes nothing. Pricing assignments reference `Ticket.offerClass` and live in `TicketVenueSection.metaJson` plus the existing `priceZone` column. Accessible seats use `TicketVenueSeat.accessible` and `zoneKind` `ACCESSIBLE`. Standing / general admission uses `zoneKind` `STANDING`. Cinema, theatre, stadium, arena, conference, banquet, and VIP categories use `metaJson.category` because `zoneKind` has no matching value. The layout document carries `viewBox`, `zoom`, `pan`, and seat coordinates. Those coordinates are derived. `TicketVenueSeat` has no x/y columns.

`exportSeatLabel` is the typed display copy (`section`, `row`, `seat`, `gate`, `class`) for a later issued snapshot. Its `seatId` stays null. Publishing files are unchanged. The integration point is `LOCKED_TICKET_FIELDS` in `src/lib/ticketing-studio/model.ts`.

`TicketVenueLayoutService` is unchanged. Guest `SeatingPlan` is unused. This slice does not sell seats, write `Ticket` or `TicketOrder`, charge a card, scan admission, or open a map editor.
