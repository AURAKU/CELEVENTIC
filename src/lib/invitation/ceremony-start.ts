import { EVENT_TIME_ZONE } from "@/lib/constants";

/**
 * Details stores the calendar day on `eventDate` and the ceremony clock on
 * `eventTime` (`<input type="time">` is `HH:MM`). Publish and live sync used
 * to copy the day alone, so the guest page, countdown, and calendar — all of
 * which read `Event.startDate` — showed midnight in Africa/Accra.
 *
 * When the host entered a clock, fold it onto that civil day. A blank or
 * unreadable clock leaves the stored instant unchanged.
 */
export function publishedCeremonyStart(
  eventDate: Date | null | undefined,
  eventTime: string | null | undefined
): Date | null {
  if (!eventDate || Number.isNaN(eventDate.getTime())) return null;
  const clock = parseCeremonyClock(eventTime);
  if (!clock) return new Date(eventDate.getTime());
  const civil = civilDate(eventDate);
  if (!civil) return new Date(eventDate.getTime());
  return wallTime(civil.year, civil.month, civil.day, clock.hour, clock.minute);
}

/** True when the host entered a readable ceremony clock on the invitation. */
export function hasCeremonyClock(eventTime: string | null | undefined): boolean {
  return parseCeremonyClock(eventTime) != null;
}

/** ISO form for studio and preview, which receive the order date as a string. */
export function publishedCeremonyStartIso(
  eventDate: Date | string | null | undefined,
  eventTime: string | null | undefined
): string | undefined {
  if (eventDate == null || eventDate === "") return undefined;
  const date = eventDate instanceof Date ? eventDate : new Date(eventDate);
  return publishedCeremonyStart(date, eventTime)?.toISOString();
}

function parseCeremonyClock(
  value: string | null | undefined
): { hour: number; minute: number } | null {
  const raw = value?.trim();
  if (!raw) return null;

  const twelve = raw.match(/^(\d{1,2})(?::(\d{2}))?\s*(AM|PM)$/i);
  if (twelve) {
    let hour = Number(twelve[1]);
    const minute = Number(twelve[2] ?? "0");
    const meridian = twelve[3].toUpperCase();
    if (hour < 1 || hour > 12 || minute > 59) return null;
    if (meridian === "AM") hour = hour === 12 ? 0 : hour;
    else hour = hour === 12 ? 12 : hour + 12;
    return { hour, minute };
  }

  const twentyFour = raw.match(/^([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
  if (!twentyFour) return null;
  return { hour: Number(twentyFour[1]), minute: Number(twentyFour[2]) };
}

function civilDate(instant: Date): { year: number; month: number; day: number } | null {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const year = Number(parts.find((part) => part.type === "year")?.value);
  const month = Number(parts.find((part) => part.type === "month")?.value);
  const day = Number(parts.find((part) => part.type === "day")?.value);
  if (!year || !month || !day) return null;
  return { year, month, day };
}

function zoneOffsetMs(instant: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-GB", {
      timeZone: EVENT_TIME_ZONE,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(instant)
      .map((part) => [part.type, part.value])
  );
  const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
  const asUtc = Date.UTC(
    Number(parts.year),
    Number(parts.month) - 1,
    Number(parts.day),
    hour,
    Number(parts.minute),
    Number(parts.second)
  );
  return asUtc - instant.getTime();
}

function wallTime(year: number, month: number, day: number, hour: number, minute: number): Date {
  const utc = Date.UTC(year, month - 1, day, hour, minute, 0);
  const first = new Date(utc - zoneOffsetMs(new Date(utc)));
  return new Date(utc - zoneOffsetMs(first));
}
