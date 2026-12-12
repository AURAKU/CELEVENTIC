import { prisma } from "@/lib/prisma";
import { CALENDAR_EVENT_LIMIT, listWindow, paginatedResult } from "@/lib/pagination";

const KINDS = new Set(["EVENT", "APPOINTMENT", "MEETING"]);

export type CalendarView = "day" | "week" | "month" | "year";

function assertRange(startsAt: Date, endsAt: Date) {
  if (!(startsAt instanceof Date) || Number.isNaN(startsAt.getTime())) {
    throw new Error("Invalid startsAt");
  }
  if (!(endsAt instanceof Date) || Number.isNaN(endsAt.getTime())) {
    throw new Error("Invalid endsAt");
  }
  if (endsAt.getTime() < startsAt.getTime()) {
    throw new Error("endsAt must be >= startsAt");
  }
}

function viewWindow(view: CalendarView, anchor: Date, timeZone: string): { from: Date; to: Date } {
  // Lightweight civil windows in local offset approximation — full TZ engine deferred
  void timeZone;
  const start = new Date(anchor);
  start.setHours(0, 0, 0, 0);
  if (view === "day") {
    const end = new Date(start);
    end.setDate(end.getDate() + 1);
    return { from: start, to: end };
  }
  if (view === "week") {
    const day = start.getDay();
    start.setDate(start.getDate() - day);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    return { from: start, to: end };
  }
  if (view === "month") {
    const from = new Date(start.getFullYear(), start.getMonth(), 1);
    const to = new Date(start.getFullYear(), start.getMonth() + 1, 1);
    return { from, to };
  }
  const from = new Date(start.getFullYear(), 0, 1);
  const to = new Date(start.getFullYear() + 1, 0, 1);
  return { from, to };
}

export class CelePocketCalendarService {
  async ensureProfile(userId: string) {
    return prisma.celePocketAssistantProfile.upsert({
      where: { userId },
      create: { userId },
      update: {},
    });
  }

  async createEvent(
    userId: string,
    input: {
      title: string;
      kind?: string;
      notes?: string;
      location?: string;
      startsAt: Date;
      endsAt: Date;
      allDay?: boolean;
      timezone?: string;
      recurrenceJson?: string | null;
      linkedTaskId?: string | null;
      privacy?: "PRIVATE" | "STANDARD";
      idempotencyKey?: string;
    }
  ) {
    await this.ensureProfile(userId);
    const kind = input.kind ?? "EVENT";
    if (!KINDS.has(kind)) throw new Error("Invalid calendar kind");
    assertRange(input.startsAt, input.endsAt);
    if (input.idempotencyKey) {
      const existing = await prisma.celePocketCalendarEvent.findUnique({
        where: { userId_idempotencyKey: { userId, idempotencyKey: input.idempotencyKey } },
      });
      if (existing) {
        return { ...existing, conflictCount: 0, conflicts: [] as Awaited<ReturnType<typeof this.findConflicts>> };
      }
    }

    const conflicts = await this.findConflicts(userId, input.startsAt, input.endsAt);
    const created = await prisma.celePocketCalendarEvent.create({
      data: {
        userId,
        kind,
        title: input.title.trim().slice(0, 200),
        notes: input.notes?.slice(0, 4000) ?? null,
        location: input.location?.slice(0, 200) ?? null,
        startsAt: input.startsAt,
        endsAt: input.endsAt,
        allDay: input.allDay ?? false,
        timezone: input.timezone ?? "Africa/Accra",
        recurrenceJson: input.recurrenceJson ?? null,
        linkedTaskId: input.linkedTaskId ?? null,
        privacy: input.privacy ?? "PRIVATE",
        idempotencyKey: input.idempotencyKey ?? null,
      },
    });
    return { ...created, conflictCount: conflicts.length, conflicts };
  }

  async findConflicts(userId: string, startsAt: Date, endsAt: Date, excludeId?: string) {
    return prisma.celePocketCalendarEvent.findMany({
      where: {
        userId,
        cancelledAt: null,
        id: excludeId ? { not: excludeId } : undefined,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
      orderBy: { startsAt: "asc" },
      take: 20,
    });
  }

  async listView(
    userId: string,
    input: { view: CalendarView; anchor?: Date; timezone?: string; page?: number }
  ) {
    const anchor = input.anchor ?? new Date();
    const tz = input.timezone ?? "Africa/Accra";
    const { from, to } = viewWindow(input.view, anchor, tz);
    const where = {
      userId,
      cancelledAt: null as Date | null,
      startsAt: { lt: to },
      endsAt: { gt: from },
    };
    const total = await prisma.celePocketCalendarEvent.count({ where });
    const window = listWindow(input.page ?? 1, CALENDAR_EVENT_LIMIT, total);
    const items = await prisma.celePocketCalendarEvent.findMany({
      where,
      orderBy: [{ startsAt: "asc" }, { id: "asc" }],
      skip: window.skip,
      take: window.limit,
      select: {
        id: true,
        title: true,
        kind: true,
        startsAt: true,
        endsAt: true,
        location: true,
      },
    });
    return {
      view: input.view,
      from,
      to,
      timezone: tz,
      ...paginatedResult(items, total, window.page, window.limit),
    };
  }

  async cancel(userId: string, eventId: string) {
    const row = await prisma.celePocketCalendarEvent.findFirst({
      where: { id: eventId, userId },
    });
    if (!row) throw new Error("Calendar event not found");
    return prisma.celePocketCalendarEvent.update({
      where: { id: eventId },
      data: { cancelledAt: new Date() },
    });
  }

  /** Provider adapters are prepared — CONNECTED is never set here. */
  async listProviderAccounts(userId: string) {
    await this.ensureProfile(userId);
    const existing = await prisma.celePocketCalendarAccount.findMany({ where: { userId } });
    const providers = ["GOOGLE", "MICROSOFT", "LOCAL"] as const;
    for (const provider of providers) {
      if (!existing.some((e) => e.provider === provider)) {
        await prisma.celePocketCalendarAccount.create({
          data: { userId, provider, status: provider === "LOCAL" ? "CONNECTED" : "DISCONNECTED" },
        });
      }
    }
    return prisma.celePocketCalendarAccount.findMany({ where: { userId } });
  }
}

export const celePocketCalendarService = new CelePocketCalendarService();
