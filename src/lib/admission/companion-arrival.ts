import { EVENT_TIME_ZONE } from "@/lib/constants";
import {
  pickReceptionProgrammeItem,
  type WeddingBoardProgrammeItem,
} from "@/lib/invitation/wedding-board";

/** Honorifics that are not a guest display name on their own. */
const HONORIFIC_ONLY =
  /^(mr|mrs|ms|miss|dr|prof|professor|rev|reverend|sir|madam|mx)\.?$/i;

export function isForeverAfarisLayout(layout: string | null | undefined): boolean {
  return layout === "forever-afaris-wedding";
}

/**
 * Full guest display name for "Welcome, {name}".
 * Never returns a stranded honorific such as "Mr".
 */
export function resolveCompanionWelcomeName(
  raw: string | null | undefined,
  eventTitle?: string | null
): string | null {
  const cleaned = (raw ?? "").replace(/\s+/g, " ").trim();
  if (!cleaned) return null;
  if (HONORIFIC_ONLY.test(cleaned)) return null;
  const title = (eventTitle ?? "").replace(/\s+/g, " ").trim();
  if (title && cleaned.localeCompare(title, undefined, { sensitivity: "accent" }) === 0) {
    return null;
  }
  return cleaned;
}

export function pickCompanionWelcomeName(
  candidates: Array<string | null | undefined>,
  eventTitle?: string | null
): string | null {
  for (const candidate of candidates) {
    const name = resolveCompanionWelcomeName(candidate, eventTitle);
    if (name) return name;
  }
  return null;
}

function dateLocaleTag(locale: string) {
  if (locale === "zh") return "zh-CN";
  if (locale === "fr") return "fr-FR";
  return "en-GB";
}

/** Same timezone + clock as live invitations (Africa/Accra, 12-hour). */
export function formatCompanionEventWhen(
  startDate: Date | string,
  locale: string,
  atLabel: (date: string, time: string) => string
): string {
  const raw = typeof startDate === "string" ? startDate : startDate.toISOString();
  const instant = new Date(raw);
  if (Number.isNaN(instant.getTime())) return "";
  try {
    const tag = dateLocaleTag(locale);
    const weekday = instant.toLocaleString(tag, { timeZone: EVENT_TIME_ZONE, weekday: "long" });
    const day = instant.toLocaleString(tag, { timeZone: EVENT_TIME_ZONE, day: "numeric" });
    const month = instant.toLocaleString(tag, { timeZone: EVENT_TIME_ZONE, month: "long" });
    const clock = new Intl.DateTimeFormat("en-GB", {
      timeZone: EVENT_TIME_ZONE,
      hour: "numeric",
      minute: "numeric",
      hourCycle: "h23",
    }).formatToParts(instant);
    const hour = Number(clock.find((part) => part.type === "hour")?.value ?? "0");
    const minute = Number(clock.find((part) => part.type === "minute")?.value ?? "0");
    const dateLabel = `${weekday} ${day} ${month}`;
    if (hour === 0 && minute === 0) return dateLabel;
    const time = new Intl.DateTimeFormat(tag, {
      timeZone: EVENT_TIME_ZONE,
      hour: "numeric",
      minute: "2-digit",
      hour12: locale !== "zh",
    }).format(instant);
    return atLabel(dateLabel, time);
  } catch {
    return "";
  }
}

/**
 * Arrival header clock. Prefer a programme row labeled reception so a
 * multi-ceremony event does not advertise the traditional or church start.
 * Uses the host's stored time string; never invents a datetime.
 */
export function companionArrivalWhen(input: {
  receptionItem?: WeddingBoardProgrammeItem | null;
  programmeItems?: WeddingBoardProgrammeItem[] | null;
  startDate: Date | string;
  locale: string;
  atLabel: (date: string, time: string) => string;
}): { label: string; reception: WeddingBoardProgrammeItem | null } {
  const reception =
    input.receptionItem ?? pickReceptionProgrammeItem(input.programmeItems);
  const fromProgramme = reception?.time?.trim() || "";
  if (fromProgramme) {
    return { label: fromProgramme, reception };
  }
  return {
    label: formatCompanionEventWhen(input.startDate, input.locale, input.atLabel),
    reception,
  };
}

export function isEditorialReceptionCompanion(
  layout: string | null | undefined,
  reception: WeddingBoardProgrammeItem | null
): boolean {
  return isForeverAfarisLayout(layout) && reception != null;
}
