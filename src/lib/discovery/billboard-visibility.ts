import type { Prisma } from "@prisma/client";

/**
 * Public billboard listing.
 * An event is effectively public when the organizer opted in and an admin has
 * not hidden it, or when an admin has forced it public. That admin decision wins.
 * Drafts and cancelled events stay off the board (they are unpublished or withdrawn).
 */

export const BILLBOARD_LIVE_STATUSES = ["PUBLISHED", "LIVE"] as const;
export const BILLBOARD_ARCHIVE_STATUSES = ["PUBLISHED", "LIVE", "COMPLETED"] as const;

export type BillboardWhen = "upcoming" | "all" | "date";

const ACCRA = "Africa/Accra";

export function isEffectivelyPublic(input: {
  isPublic: boolean;
  publicBillboardOverride?: string | null;
}): boolean {
  if (input.publicBillboardOverride === "FORCE_PRIVATE") return false;
  if (input.publicBillboardOverride === "FORCE_PUBLIC") return true;
  return input.isPublic === true;
}

export function isPublicGuestSurface(input: {
  isPublic: boolean;
  publicBillboardOverride?: string | null;
  status: string;
}): boolean {
  if (input.status !== "PUBLISHED" && input.status !== "LIVE" && input.status !== "COMPLETED") return false;
  return isEffectivelyPublic(input);
}

/** Accra is UTC+0 year-round, so a calendar day starts at UTC midnight. */
export function accraDateKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: ACCRA,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function accraDayStart(key: string): Date {
  return new Date(`${key}T00:00:00.000Z`);
}

export function billboardVisibilityWhere(includeCompleted: boolean): Prisma.EventWhereInput {
  return {
    status: { in: includeCompleted ? [...BILLBOARD_ARCHIVE_STATUSES] : [...BILLBOARD_LIVE_STATUSES] },
    OR: [
      { publicBillboardOverride: "FORCE_PUBLIC" },
      { isPublic: true, publicBillboardOverride: null },
    ],
  };
}

export function billboardScheduleWhere(
  when: BillboardWhen | undefined,
  onDate: string | undefined,
  now = new Date()
): Prisma.EventWhereInput {
  if (!when || when === "all") return {};
  if (when === "date") {
    if (!onDate || !/^\d{4}-\d{2}-\d{2}$/.test(onDate)) return { id: { in: [] } };
    const start = accraDayStart(onDate);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    return { startDate: { gte: start, lt: end } };
  }
  const start = accraDayStart(accraDateKey(now));
  return {
    OR: [{ startDate: { gte: start } }, { endDate: { gte: now } }],
  };
}

export function billboardSearchWhere(q: string | undefined): Prisma.EventWhereInput | null {
  const term = q?.trim();
  if (!term) return null;
  return {
    OR: [
      { title: { contains: term } },
      { description: { contains: term } },
      { venueName: { contains: term } },
      { landmark: { contains: term } },
      { city: { contains: term } },
      { region: { contains: term } },
      { hostName: { contains: term } },
    ],
  };
}

export function appearsOnBillboard(input: {
  isPublic: boolean;
  publicBillboardOverride?: string | null;
  status: string;
  startDate: Date;
  endDate?: Date | null;
  when?: BillboardWhen;
  onDate?: string | null;
  now?: Date;
}): boolean {
  const when = input.when ?? "upcoming";
  const includeCompleted = when === "all" || when === "date";
  const statuses: readonly string[] = includeCompleted ? BILLBOARD_ARCHIVE_STATUSES : BILLBOARD_LIVE_STATUSES;
  if (!statuses.includes(input.status)) return false;
  if (!isEffectivelyPublic(input)) return false;
  if (when === "all") return true;
  const now = input.now ?? new Date();
  if (when === "date") {
    if (!input.onDate) return false;
    return accraDateKey(input.startDate) === input.onDate;
  }
  const start = accraDayStart(accraDateKey(now));
  if (input.startDate >= start) return true;
  if (input.endDate && input.endDate >= now) return true;
  return false;
}
