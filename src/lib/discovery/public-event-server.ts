import { EVENT_TIME_ZONE } from "@/lib/constants";
import {
  isEventZoneMidnight,
  type PublicDiscoverEvent,
} from "@/lib/discovery/public-event";
import { LUXURY_FASHION_LAYOUT_SLUG, resolveFashionHouse } from "@/lib/experience/luxury-fashion";
import { hasCeremonyClock, publishedCeremonyStart } from "@/lib/invitation/ceremony-start";
import { resolveGuestFacingEventInstant } from "@/lib/invitation/guest-event-details";
import { publicSalesAccess, readCommercialPolicy } from "@/lib/tickets/commercial-campaign";
import type { InvitationDesignConfig } from "@/types/invitation-design";

/**
 * Same gate as `/api/public/events/[slug]`: PAID inventory types are the
 * public sales offers. Issued guest credentials (`guestId`) stay off Discover.
 */
export const PUBLIC_EVENT_SELECT = {
  id: true,
  slug: true,
  title: true,
  eventType: true,
  hostName: true,
  description: true,
  startDate: true,
  endDate: true,
  venueName: true,
  landmark: true,
  city: true,
  region: true,
  country: true,
  coverImageUrl: true,
  pricingType: true,
  isFeatured: true,
  status: true,
  tickets: {
    where: {
      guestId: null,
      status: "PAID" as const,
    },
    select: {
      price: true,
      type: true,
      soldCount: true,
      maxQuantity: true,
      currency: true,
      eligibilityJson: true,
      inventoryState: true,
      status: true,
    },
  },
};

type TicketRow = {
  price: { toString(): string } | number | string;
  type: string;
  soldCount: number;
  maxQuantity: number | null;
  currency: string;
  eligibilityJson?: string | null;
  inventoryState?: string | null;
  status?: string | null;
};

type EventRow = {
  id: string;
  slug: string;
  title: string;
  eventType: string;
  hostName: string;
  description: string | null;
  startDate: Date | string;
  endDate: Date | string | null;
  venueName: string | null;
  landmark: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  coverImageUrl: string | null;
  pricingType: "FREE" | "PAID";
  isFeatured: boolean;
  status: string;
  mapsLink?: string | null;
  tickets?: TicketRow[];
};

export type InvitationScheduleHint = {
  eventDate?: Date | string | null;
  eventTime?: string | null;
  design?: InvitationDesignConfig | null;
  title?: string | null;
  hostName?: string | null;
  venueName?: string | null;
  landmark?: string | null;
  mapsLink?: string | null;
};

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toISOString();
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function asDesignConfig(value: unknown): InvitationDesignConfig | null {
  if (!value || typeof value !== "object") return null;
  return value as InvitationDesignConfig;
}

function fashionInvitationStart(
  invitation: InvitationScheduleHint | null | undefined
): { startDate: Date; timeZone: string } | null {
  const design = asDesignConfig(invitation?.design);
  if (!design) return null;
  const fashionLayout =
    design.layout === LUXURY_FASHION_LAYOUT_SLUG || Boolean(design.experience?.fashionHouse);
  if (!fashionLayout) return null;

  // Omit a date-only Event.startDate so it cannot wipe the invitation start guests see.
  const house = resolveFashionHouse(design, {
    title: invitation?.title ?? undefined,
    hostName: invitation?.hostName ?? undefined,
    venueName: invitation?.venueName ?? undefined,
    landmark: invitation?.landmark ?? undefined,
    mapsLink: invitation?.mapsLink ?? undefined,
  });
  const iso = house.startAtIso?.trim();
  if (!iso) return null;
  const startDate = asDate(iso);
  if (!startDate) return null;
  const timeZone = house.timeZone?.trim() || EVENT_TIME_ZONE;
  if (isEventZoneMidnight(startDate, timeZone)) return null;
  return { startDate, timeZone };
}

/**
 * Billboard Time must match the invitation schedule guests were given.
 * Prefer the fashion / wedding / Aurelia start guests see, then the invitation
 * details clock (`eventTime`) folded onto the civil day. Fall back to
 * `Event.startDate` when that instant already carries a clock.
 * Never use createdAt / updatedAt.
 */
export function resolveDiscoverSchedule(
  startDate: Date | string,
  endDate?: Date | string | null,
  invitation?: InvitationScheduleHint | null
): { startDate: Date; endDate: Date | null; startHasClock: boolean; timeZone: string } {
  const eventStart = asDate(startDate) ?? new Date(0);
  const eventEnd = asDate(endDate ?? null);
  const invitationTime = invitation?.eventTime ?? null;
  const design = asDesignConfig(invitation?.design);

  const fashion = fashionInvitationStart(invitation);
  if (fashion) {
    return {
      startDate: fashion.startDate,
      endDate: eventEnd,
      startHasClock: true,
      timeZone: fashion.timeZone,
    };
  }

  if (design) {
    try {
      const guestInstant = resolveGuestFacingEventInstant(eventStart, design);
      if (!isEventZoneMidnight(guestInstant)) {
        return {
          startDate: guestInstant,
          endDate: eventEnd,
          startHasClock: true,
          timeZone: EVENT_TIME_ZONE,
        };
      }
    } catch {
      // Keep the Event instant when the guest-facing resolver cannot read the design.
    }
  }

  if (hasCeremonyClock(invitationTime)) {
    const day = asDate(invitation?.eventDate ?? null) ?? eventStart;
    const folded = publishedCeremonyStart(day, invitationTime);
    if (folded) {
      return { startDate: folded, endDate: eventEnd, startHasClock: true, timeZone: EVENT_TIME_ZONE };
    }
  }

  return {
    startDate: eventStart,
    endDate: eventEnd,
    startHasClock: !isEventZoneMidnight(eventStart),
    timeZone: EVENT_TIME_ZONE,
  };
}

function money(value: TicketRow["price"]): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && "toString" in value) {
    const fromDecimal = Number(value.toString());
    if (Number.isFinite(fromDecimal)) return fromDecimal;
  }
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function clipDescription(value: string | null): string | null {
  if (!value) return null;
  const compact = value.replace(/\s+/g, " ").trim();
  if (!compact) return null;
  if (compact.length <= 160) return compact;
  const cut = compact.slice(0, 157);
  const lastSpace = cut.lastIndexOf(" ");
  const base = lastSpace > 80 ? cut.slice(0, lastSpace) : cut.trimEnd();
  return `${base}...`;
}

type PublicOfferKind = "selling" | "sold_out" | "hidden";

function ticketAccess(eventStatus: string, ticket: TicketRow) {
  return publicSalesAccess({
    eventStatus,
    isPublic: true,
    visibility: readCommercialPolicy(ticket.eligibilityJson).visibility,
  });
}

function hasRemaining(ticket: TicketRow): boolean {
  return ticket.maxQuantity == null || ticket.soldCount < ticket.maxQuantity;
}

/**
 * Discover only advertises offers the live `/events/[slug]` checkout can sell:
 * listed visibility, PAID (or legacy rows with no status), not paused/closed.
 * Draft/private/unlisted inventory stays off the board automatically.
 */
export function classifyPublicDiscoverTicket(eventStatus: string, ticket: TicketRow): PublicOfferKind {
  if (ticketAccess(eventStatus, ticket) !== "listed") return "hidden";
  if (ticket.status && ticket.status !== "PAID") return "hidden";
  const inventory = ticket.inventoryState || "ON_SALE";
  if (inventory === "PAUSED" || inventory === "CLOSED") return "hidden";
  if (inventory === "SOLD_OUT" || !hasRemaining(ticket)) return "sold_out";
  return "selling";
}

function offerFromPrice(tickets: TicketRow[]): number | null {
  if (!tickets.length) return null;
  const prices = tickets.map((ticket) => money(ticket.price));
  const paid = prices.filter((price) => price > 0);
  return Math.min(...(paid.length ? paid : prices));
}

function hostIsSelling(status: string, tickets: TicketRow[]): boolean {
  return tickets.some((ticket) => classifyPublicDiscoverTicket(status, ticket) === "selling");
}

export function toPublicDiscoverEvent(
  row: EventRow,
  invitation?: InvitationScheduleHint | null
): PublicDiscoverEvent {
  const tickets = row.tickets ?? [];
  const selling = tickets.filter((ticket) => classifyPublicDiscoverTicket(row.status, ticket) === "selling");
  const soldOut = tickets.filter((ticket) => classifyPublicDiscoverTicket(row.status, ticket) === "sold_out");
  const publicOffers = [...selling, ...soldOut];
  const fromPrice = offerFromPrice(selling.length ? selling : soldOut);
  const ticketsSelling = hostIsSelling(row.status, tickets);
  const ticketsOpen = ticketsSelling;
  const hasTickets = publicOffers.length > 0;
  const schedule = resolveDiscoverSchedule(row.startDate, row.endDate, {
    ...invitation,
    title: invitation?.title ?? row.title,
    hostName: invitation?.hostName ?? row.hostName,
    venueName: invitation?.venueName ?? row.venueName,
    landmark: invitation?.landmark ?? row.landmark,
    mapsLink: invitation?.mapsLink ?? row.mapsLink,
  });

  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    eventType: row.eventType,
    hostName: row.hostName,
    description: clipDescription(row.description),
    startDate: toIso(schedule.startDate) ?? new Date(0).toISOString(),
    endDate: toIso(schedule.endDate),
    startHasClock: schedule.startHasClock,
    timeZone: schedule.timeZone,
    venueName: row.venueName,
    landmark: row.landmark,
    city: row.city,
    region: row.region,
    country: row.country,
    coverImageUrl: row.coverImageUrl,
    pricingType: row.pricingType,
    isFeatured: row.isFeatured,
    status: row.status,
    hasTickets,
    ticketsOpen,
    ticketsSelling,
    fromPrice,
    currency: publicOffers[0]?.currency || tickets[0]?.currency || "GHS",
  };
}
