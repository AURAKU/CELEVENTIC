import { prisma } from "@/lib/prisma";
import { cacheGet, cacheSet } from "@/lib/redis";
import type { EventType } from "@prisma/client";
import {
  paginatedResult,
  parsePaginationInput,
  PUBLIC_GRID_LIMIT,
  type PaginatedResult,
} from "@/lib/pagination";
import { type PublicDiscoverEvent } from "@/lib/discovery/public-event";
import {
  PUBLIC_EVENT_SELECT,
  toPublicDiscoverEvent,
  type InvitationScheduleHint,
} from "@/lib/discovery/public-event-server";
import type { InvitationDesignConfig } from "@/types/invitation-design";
import {
  accraDateKey,
  accraDayStart,
  billboardScheduleWhere,
  billboardSearchWhere,
  billboardVisibilityWhere,
  type BillboardWhen,
} from "@/lib/discovery/billboard-visibility";

export interface DiscoveryFilters {
  city?: string;
  country?: string;
  eventType?: string;
  q?: string;
  when?: BillboardWhen;
  date?: string;
  latitude?: number;
  longitude?: number;
  radiusKm?: number;
  page?: number;
  limit?: number;
}

export type BillboardListing = PaginatedResult<PublicDiscoverEvent> & {
  announced: number;
  spotlight: PublicDiscoverEvent[];
  cities: string[];
};

const LIST_SELECT = {
  ...PUBLIC_EVENT_SELECT,
  latitude: true,
  longitude: true,
};

function listingWhere(filters: DiscoveryFilters) {
  const includeCompleted = filters.when === "all" || filters.when === "date";
  const parts = [
    billboardVisibilityWhere(includeCompleted),
    billboardScheduleWhere(filters.when, filters.date),
  ];
  if (filters.eventType) parts.push({ eventType: filters.eventType as EventType });
  if (filters.city?.trim()) parts.push({ city: { contains: filters.city.trim() } });
  if (filters.country?.trim()) parts.push({ country: filters.country.trim() });
  const search = billboardSearchWhere(filters.q);
  if (search) parts.push(search);
  return { AND: parts.filter((part) => Object.keys(part).length > 0) };
}

function asDesignConfig(value: unknown): InvitationDesignConfig | null {
  if (!value || typeof value !== "object") return null;
  return value as InvitationDesignConfig;
}

async function invitationSchedulesFor(eventIds: string[]): Promise<Map<string, InvitationScheduleHint>> {
  const uniqueIds = [...new Set(eventIds.filter(Boolean))];
  const schedules = new Map<string, InvitationScheduleHint>();
  if (uniqueIds.length === 0) return schedules;

  const [orders, invitations] = await Promise.all([
    prisma.invitationOrder.findMany({
      where: { eventId: { in: uniqueIds } },
      select: { eventId: true, eventDate: true, eventTime: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.invitation.findMany({
      where: { eventId: { in: uniqueIds }, status: "ACTIVE" },
      select: { eventId: true, designConfig: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
    }),
  ]);

  for (const order of orders) {
    if (!order.eventId || schedules.has(order.eventId)) continue;
    schedules.set(order.eventId, { eventDate: order.eventDate, eventTime: order.eventTime });
  }

  for (const invitation of invitations) {
    if (!invitation.eventId) continue;
    const current = schedules.get(invitation.eventId) ?? {};
    if (current.design) continue;
    schedules.set(invitation.eventId, {
      ...current,
      design: asDesignConfig(invitation.designConfig),
    });
  }
  return schedules;
}

function mapDiscoverEvents<T extends { id: string }>(
  rows: T[],
  schedules: Map<string, InvitationScheduleHint>
): PublicDiscoverEvent[] {
  return rows.map((row) =>
    toPublicDiscoverEvent(row as unknown as Parameters<typeof toPublicDiscoverEvent>[0], schedules.get(row.id))
  );
}

export class DiscoveryService {
  async discover(filters: DiscoveryFilters): Promise<BillboardListing> {
    const { page, limit, skip } = parsePaginationInput(filters, { limit: PUBLIC_GRID_LIMIT });

    const cacheKey = `discovery:v9:${JSON.stringify({ ...filters, page, limit })}`;
    const cached = await cacheGet<BillboardListing>(cacheKey);
    if (cached) return cached;

    const where = listingWhere(filters);
    const now = new Date();
    const today = accraDayStart(accraDateKey(now));

    const [announced, upcomingSpotlight, cities] = await Promise.all([
      prisma.event.count({ where }),
      prisma.event.findMany({
        where: { AND: [where, { startDate: { gte: today } }] },
        select: PUBLIC_EVENT_SELECT,
        orderBy: { startDate: "asc" },
        take: 4,
      }),
      prisma.event.findMany({
        where: billboardVisibilityWhere(true),
        select: { city: true },
        distinct: ["city"],
        orderBy: { city: "asc" },
        take: 40,
      }),
    ]);

    const spotlightRows =
      upcomingSpotlight.length > 0
        ? upcomingSpotlight
        : await prisma.event.findMany({
            where,
            select: PUBLIC_EVENT_SELECT,
            orderBy: { startDate: "desc" },
            take: 4,
          });

    const events = await prisma.event.findMany({
      where,
      select: LIST_SELECT,
      orderBy: [{ startDate: "asc" }],
      skip,
      take: limit,
    });

    let rows = events;

    if (filters.latitude && filters.longitude) {
      rows = events
        .map((event) => ({
          event,
          distance: this.haversineKm(
            filters.latitude!,
            filters.longitude!,
            Number(event.latitude ?? 0),
            Number(event.longitude ?? 0)
          ),
        }))
        .filter((entry) => entry.distance <= (filters.radiusKm ?? 50))
        .sort((a, b) => a.distance - b.distance)
        .map((entry) => entry.event);
    }

    const schedules = await invitationSchedulesFor([
      ...rows.map((row) => row.id),
      ...spotlightRows.map((row) => row.id),
    ]);

    const result: BillboardListing = {
      ...paginatedResult(mapDiscoverEvents(rows, schedules), announced, page, limit),
      announced,
      spotlight: mapDiscoverEvents(spotlightRows, schedules),
      cities: cities.map((row) => row.city).filter((city): city is string => Boolean(city?.trim())),
    };
    await cacheSet(cacheKey, result, 120);
    return result;
  }

  async getFeatured(): Promise<PublicDiscoverEvent[]> {
    const events = await prisma.event.findMany({
      where: { AND: [billboardVisibilityWhere(false), { isFeatured: true }] },
      select: PUBLIC_EVENT_SELECT,
      take: 6,
      orderBy: { startDate: "asc" },
    });
    const schedules = await invitationSchedulesFor(events.map((event) => event.id));
    return mapDiscoverEvents(events, schedules);
  }

  async getNearbyEvents(latitude: number, longitude: number, radiusKm = 25, page = 1) {
    return this.discover({ latitude, longitude, radiusKm, page });
  }

  private haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) ** 2 +
      Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
    return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }
}

export const discoveryService = new DiscoveryService();
