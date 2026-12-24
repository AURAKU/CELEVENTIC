/**
 * Opt-in CelePocket automations. Users can pause and delete them.
 * Invitation-to-calendar copies events the person organizes. It does not invent RSVPs.
 */

import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { celePocketCalendarService } from "@/services/celepocket/calendar.service";

export type AutomationKind = "organizer_events_to_calendar";

export type AutomationRecord = {
  userId: string;
  kind: AutomationKind;
  enabled: boolean;
  updatedAt: string;
};

export interface AutomationStore {
  read(): AutomationRecord[];
  write(rows: readonly AutomationRecord[]): void;
}

function sanitize(value: unknown): AutomationRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.userId !== "string" || row.kind !== "organizer_events_to_calendar") return null;
  return {
    userId: row.userId,
    kind: "organizer_events_to_calendar",
    enabled: row.enabled === true,
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString(),
  };
}

export function createMemoryAutomationStore(seed: readonly unknown[] = []): AutomationStore {
  let rows = seed.flatMap((item) => {
    const clean = sanitize(item);
    return clean ? [clean] : [];
  });
  return {
    read: () => rows.map((row) => ({ ...row })),
    write: (next) => {
      rows = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid automation row.");
        return clean;
      });
    },
  };
}

let singleton: AutomationStore | undefined;
export function getAutomationStore(): AutomationStore {
  if (!singleton) {
    const filePath = path.join(process.cwd(), ".data", "celepocket-automations.json");
    singleton = {
      read: () => {
        try {
          const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
          return Array.isArray(parsed)
            ? parsed.flatMap((row) => {
                const clean = sanitize(row);
                return clean ? [clean] : [];
              })
            : [];
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
          if (error instanceof SyntaxError) return [];
          throw error;
        }
      },
      write: (next) => {
        mkdirSync(path.dirname(filePath), { recursive: true });
        const tmp = `${filePath}.tmp`;
        writeFileSync(tmp, `${JSON.stringify(next)}\n`, "utf8");
        renameSync(tmp, filePath);
      },
    };
  }
  return singleton;
}

export function setAutomation(
  userId: string,
  kind: AutomationKind,
  enabled: boolean,
  store: AutomationStore,
  now = new Date()
): AutomationRecord {
  const record: AutomationRecord = {
    userId,
    kind,
    enabled,
    updatedAt: now.toISOString(),
  };
  const others = store.read().filter((row) => !(row.userId === userId && row.kind === kind));
  store.write([...others, record]);
  return record;
}

export async function runOrganizerEventsToCalendar(userId: string, store: AutomationStore) {
  const setting = store.read().find((row) => row.userId === userId && row.kind === "organizer_events_to_calendar");
  if (!setting?.enabled) {
    return { ran: false, created: 0, reason: "paused_or_missing" as const };
  }

  const events = await prisma.event.findMany({
    where: { organizerId: userId, startDate: { gte: new Date() } },
    orderBy: { startDate: "asc" },
    take: 20,
    select: { id: true, title: true, startDate: true, endDate: true, venueName: true },
  });

  let created = 0;
  for (const event of events) {
    const startsAt = event.startDate;
    const endsAt = event.endDate && event.endDate > startsAt ? event.endDate : new Date(startsAt.getTime() + 60 * 60 * 1000);
    const result = await celePocketCalendarService.createEvent(userId, {
      title: event.title,
      kind: "EVENT",
      location: event.venueName ?? undefined,
      startsAt,
      endsAt,
      timezone: "Africa/Accra",
      idempotencyKey: `organizer-event:${event.id}`,
    });
    if (result && "id" in result) created += 1;
  }
  return { ran: true, created, reason: null };
}
