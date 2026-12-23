import { Prisma, type TicketType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  capacityUpgrade,
  manualSoldOutDecision,
  readCommercialPolicy,
  writeCommercialPolicy,
} from "@/lib/tickets/commercial-campaign";
import { assertCampaignSalesEntitlement } from "@/lib/tickets/sales-activation";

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
export type InventoryState = "DRAFT" | "ON_SALE" | "PAUSED" | "SOLD_OUT" | "CLOSED";

const OFFER_TO_LEGACY_TYPE: Record<string, TicketType> = {
  GENERAL_ADMISSION: "FREE",
  VIP: "VIP",
  VVIP: "VVIP",
  GROUP: "GROUP",
  TABLE: "TABLE",
  EARLY_BIRD: "PAID",
  COMPLIMENTARY: "FREE",
  STANDING: "PAID",
  MULTI_DAY: "PAID",
  SEASON: "PAID",
  MEMBERSHIP: "PAID",
  CORPORATE: "PAID",
  STAFF: "FREE",
  PRESS: "FREE",
  PARKING: "PAID",
  HOSPITALITY: "VIP",
  ADD_ON: "PAID",
  TIMED_ENTRY: "PAID",
  RESERVED_SEAT: "PAID",
};

function parseJson(raw: string | null | undefined): Record<string, unknown> {
  try {
    return JSON.parse(raw || "{}") as Record<string, unknown>;
  } catch {
    return {};
  }
}

export class TicketOfferService {
  /**
   * Create a typed inventory offer without mutating sold credentials.
   * Legacy TicketType is mapped for compatibility with existing purchase paths.
   */
  async createOffer(input: {
    eventId: string;
    name: string;
    offerClass: TicketOfferClass;
    description?: string;
    price: number;
    maxQuantity?: number;
    maxPerOrder?: number;
    currency?: string;
    salesStartAt?: Date | null;
    salesEndAt?: Date | null;
    isComplimentary?: boolean;
    eligibility?: Record<string, unknown>;
  }) {
    if (!TICKET_OFFER_CLASSES.includes(input.offerClass)) {
      throw new Error("Unsupported offer class");
    }
    const legacyType =
      OFFER_TO_LEGACY_TYPE[input.offerClass] ??
      (input.price > 0 ? "PAID" : "FREE");
    const isComplimentary =
      input.isComplimentary === true || input.offerClass === "COMPLIMENTARY";

    return prisma.ticket.create({
      data: {
        eventId: input.eventId,
        name: input.name.trim(),
        type: legacyType,
        description: input.description?.trim() || null,
        price: input.price,
        currency: input.currency ?? "GHS",
        maxQuantity: input.maxQuantity,
        maxPerOrder: input.maxPerOrder ?? null,
        offerClass: input.offerClass,
        inventoryState: "DRAFT", // new offers start draft until explicitly ON_SALE
        isComplimentary,
        salesStartAt: input.salesStartAt ?? null,
        salesEndAt: input.salesEndAt ?? null,
        eligibilityJson: JSON.stringify(input.eligibility ?? {}),
        status: "PENDING",
      },
    });
  }

  async setInventoryState(
    ticketId: string,
    next: InventoryState,
    actorNote?: string
  ) {
    const ticket = await prisma.ticket.findUnique({
      where: { id: ticketId },
      include: { event: { include: { package: { select: { ticketLimit: true } } } } },
    });
    if (!ticket) throw new Error("Ticket offer not found");

    if (next === "ON_SALE") {
      assertCampaignSalesEntitlement({
        packageTicketLimit: ticket.event.package?.ticketLimit,
        eligibilityJson: ticket.eligibilityJson,
        soldCount: ticket.soldCount,
      });
    }

    // Never silently change sold QR credentials — inventoryState is publication only
    if (ticket.soldCount > 0 && next === "DRAFT") {
      throw new Error("Cannot revert sold inventory to DRAFT — use PAUSED or CLOSED");
    }

    const capacity = ticket.maxQuantity;
    let state = next;
    let eligibilityJson = ticket.eligibilityJson;
    if (next === "SOLD_OUT") {
      const decision = manualSoldOutDecision(ticket.soldCount, true, capacity);
      state = decision.inventoryState;
      eligibilityJson = writeCommercialPolicy(eligibilityJson, { manualSoldOut: true });
    } else if (next === "ON_SALE") {
      eligibilityJson = writeCommercialPolicy(eligibilityJson, { manualSoldOut: false });
      if (capacity != null && ticket.soldCount >= capacity) state = "SOLD_OUT";
    } else if (capacity != null && ticket.soldCount >= capacity && next === "PAUSED") {
      state = "SOLD_OUT";
    }

    return prisma.ticket.update({
      where: { id: ticketId },
      data: {
        inventoryState: state,
        eligibilityJson,
        // Align with legacy purchase gate (status === "PAID" means publicly sellable)
        ...(state === "ON_SALE" ? { status: "PAID" as const } : {}),
        ...(state === "PAUSED" || state === "DRAFT" ? { status: "PENDING" as const } : {}),
        // CLOSED does not cancel existing paid orders / QR credentials.
        // soldCount is intentionally absent: sold-out never rewrites inventory.
      },
    });
  }

  /** Raises class capacity without touching orders, the public slug, or sold history. */
  async upgradeCapacity(ticketId: string, nextMax: number) {
    const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
    if (!ticket) throw new Error("Ticket offer not found");
    const policy = readCommercialPolicy(ticket.eligibilityJson);
    const decision = capacityUpgrade({
      soldCount: ticket.soldCount,
      nextMax,
      manualSoldOut: policy.manualSoldOut,
      inventoryState: ticket.inventoryState,
    });
    return prisma.ticket.update({
      where: { id: ticketId },
      data: {
        maxQuantity: decision.maxQuantity,
        inventoryState: decision.inventoryState,
        ...(decision.reopen ? { status: "PAID" as const } : {}),
      },
    });
  }

  async listEventOffers(eventId: string) {
    const rows = await prisma.ticket.findMany({
      where: { eventId },
      orderBy: [{ price: "asc" }, { createdAt: "asc" }],
      // Safety bound. Normal events have a handful of offer classes, not thousands.
      take: 500,
    });
    return rows.map((t) => ({
      id: t.id,
      name: t.name,
      offerClass: t.offerClass,
      inventoryState: t.inventoryState,
      legacyType: t.type,
      price: Number(t.price),
      currency: t.currency,
      soldCount: t.soldCount,
      maxQuantity: t.maxQuantity,
      maxPerOrder: t.maxPerOrder,
      isComplimentary: t.isComplimentary,
      salesStartAt: t.salesStartAt?.toISOString() ?? null,
      salesEndAt: t.salesEndAt?.toISOString() ?? null,
      eligibility: parseJson(t.eligibilityJson),
      remaining:
        t.maxQuantity == null ? null : Math.max(0, t.maxQuantity - t.soldCount),
    }));
  }

  /** Eligibility + sales window check before purchase (call from purchase path). */
  assertPurchasable(ticket: {
    inventoryState: string;
    salesStartAt: Date | null;
    salesEndAt: Date | null;
    maxQuantity: number | null;
    soldCount: number;
    maxPerOrder: number | null;
    isComplimentary: boolean;
  }, quantity: number) {
    if (ticket.inventoryState !== "ON_SALE") {
      throw new Error("This ticket offer is not on sale");
    }
    const now = new Date();
    if (ticket.salesStartAt && now < ticket.salesStartAt) {
      throw new Error("Sales have not started");
    }
    if (ticket.salesEndAt && now > ticket.salesEndAt) {
      throw new Error("Sales have ended");
    }
    if (ticket.maxPerOrder != null && quantity > ticket.maxPerOrder) {
      throw new Error(`Maximum ${ticket.maxPerOrder} per order`);
    }
    if (ticket.maxQuantity != null && ticket.soldCount + quantity > ticket.maxQuantity) {
      throw new Error("Insufficient inventory");
    }
  }

  /** Backfill offerClass from legacy TicketType for older rows (idempotent). */
  async backfillOfferClass(eventId?: string) {
    const where: Prisma.TicketWhereInput = {
      ...(eventId ? { eventId } : {}),
      offerClass: "GENERAL_ADMISSION",
    };
    const tickets = await prisma.ticket.findMany({ where, take: 500 });
    let updated = 0;
    for (const t of tickets) {
      let offerClass: TicketOfferClass = "GENERAL_ADMISSION";
      if (t.type === "VIP") offerClass = "VIP";
      else if (t.type === "VVIP") offerClass = "VVIP";
      else if (t.type === "GROUP") offerClass = "GROUP";
      else if (t.type === "TABLE") offerClass = "TABLE";
      else if (t.type === "PAID") offerClass = "GENERAL_ADMISSION";
      if (offerClass === "GENERAL_ADMISSION" && t.type === "FREE") continue;
      await prisma.ticket.update({
        where: { id: t.id },
        data: { offerClass },
      });
      updated += 1;
    }
    return { updated };
  }
}

export const ticketOfferService = new TicketOfferService();
