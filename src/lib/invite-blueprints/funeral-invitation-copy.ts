import { formatInvitationDateParts } from "@/lib/invitation-templates";
import { extractHonoureeName } from "@/lib/invitation/vision-board";
import type { InvitationEventData } from "@/types/invitation-design";

export function isGenericFuneralTitle(title: string): boolean {
  const t = title.trim();
  return (
    /^(the\s+)?funeral$/i.test(t) ||
    /^celebration of life$/i.test(t) ||
    /^memorial service$/i.test(t) ||
    /^funeral service$/i.test(t) ||
    /^our beloved$/i.test(t)
  );
}

function isFamilyOrganizerName(name: string): boolean {
  const n = name.trim();
  return /^the\s+.+\s+family$/i.test(n) || /^family\s+of\s+/i.test(n);
}

const MEMORIAL_HONORIFICS = [
  "obaapanin",
  "obaa panin",
  "opanyin",
  "nana",
  "madam",
  "mama",
  "papa",
  "chief",
  "queenmother",
  "queen mother",
  "professor",
  "prof",
  "doctor",
  "dr",
  "reverend",
  "rev",
  "apostle",
  "elder",
  "deacon",
  "deaconess",
  "sir",
  "lady",
  "mr",
  "mrs",
  "miss",
  "ms",
];

export type MemorialNameCardLines = {
  /** Full resolved display string (accessibility / fallback). */
  full: string;
  /** Title line, e.g. OBAAPANIN */
  honorific?: string;
  /** Primary given + family name, e.g. VIDA SERWAA */
  primary: string;
  /** Popular name without A.K.A prefix, e.g. MADAM VIDA */
  aka?: string;
  /** Lifespan, e.g. 1953 to 2026 */
  years?: string;
};

/** Age in whole years from a memorial lifespan string (e.g. "1953 to 2026" → 73). */
export function resolveMemorialAgeYears(years?: string | null): number | null {
  if (!years) return null;
  const match = years.match(/(\d{4})\s*(?:to|[–\-—])\s*(\d{4})/i);
  if (!match) return null;
  const birth = Number(match[1]);
  const death = Number(match[2]);
  if (!Number.isFinite(birth) || !Number.isFinite(death)) return null;
  const age = death - birth;
  if (age < 1 || age > 130) return null;
  return age;
}

/**
 * Split a funeral honouree string into honorific / primary / A.K.A / years
 * for the memorial name card.
 */
export function parseMemorialNameCard(raw: string): MemorialNameCardLines {
  let text = raw.replace(/\s+/g, " ").trim();
  if (!text) return { full: "", primary: "" };

  let years: string | undefined;
  const yearsMatch = text.match(
    /(?:[•·|]\s*)?(\d{4})\s*[-–—]\s*(\d{4}|present|now)\s*$/i
  );
  if (yearsMatch) {
    const end = /present|now/i.test(yearsMatch[2]!) ? yearsMatch[2]!.toUpperCase() : yearsMatch[2];
    years = `${yearsMatch[1]} to ${end}`;
    text = text.slice(0, yearsMatch.index).replace(/[•·|\-\s]+$/g, "").trim();
  }

  let aka: string | undefined;
  const akaMatch = text.match(/\bA\.?\s*K\.?\s*A\.?\b\s*(.+)$/i);
  if (akaMatch) {
    aka = akaMatch[1]!.replace(/^[\s•·\-–—]+/, "").trim();
    text = text.slice(0, akaMatch.index).trim();
  }

  let honorific: string | undefined;
  const lower = text.toLowerCase();
  const honorificHit = MEMORIAL_HONORIFICS.map((h) => ({
    h,
    at: lower.startsWith(h + " ") || lower === h ? 0 : -1,
  })).find((x) => x.at === 0);
  if (honorificHit) {
    honorific = text.slice(0, honorificHit.h.length).trim().toUpperCase();
    text = text.slice(honorificHit.h.length).trim();
  }

  const primary = (text || aka || raw).trim();
  return {
    full: raw.replace(/\s+/g, " ").trim(),
    honorific,
    primary: primary.toUpperCase(),
    aka: aka ? aka.toUpperCase() : undefined,
    years,
  };
}

/** Primary honouree name for funeral invitations. */
export function resolveDeceasedName(
  event: InvitationEventData,
  invitationName?: string | null,
  preferredName?: string | null
): string {
  const fromOrder = event.deceasedName?.trim() ?? "";
  if (fromOrder && !isGenericFuneralTitle(fromOrder)) return fromOrder;

  const preferred = preferredName?.trim() ?? "";
  if (preferred && !isGenericFuneralTitle(preferred)) return preferred;

  const host = event.hostName?.trim() ?? "";
  const fromTitle = extractHonoureeName(event.title, invitationName);
  const rawTitle = event.title.replace(/^celebration of life\s*[, –-]\s*/i, "").trim();
  const fromInvite = invitationName?.trim() ?? "";

  if (host && isFamilyOrganizerName(host) && fromTitle && !isGenericFuneralTitle(fromTitle)) {
    return fromTitle;
  }

  if (fromTitle && fromTitle !== rawTitle && !isGenericFuneralTitle(fromTitle)) {
    return fromTitle;
  }

  if (host && !isFamilyOrganizerName(host) && !isGenericFuneralTitle(host)) return host;

  if (fromInvite && !isGenericFuneralTitle(fromInvite) && fromInvite !== rawTitle) {
    return fromInvite;
  }

  if (rawTitle && !isGenericFuneralTitle(rawTitle)) return rawTitle;
  return host || "Our beloved";
}

export function resolveFuneralCoverCopy(
  event: InvitationEventData,
  introText?: string | null,
  invitationName?: string | null,
  preferredName?: string | null
): { eyebrow: string; headline: string; subtitle: string } {
  const eyebrow = introText?.trim() || "In Loving Memory";
  const headline = resolveDeceasedName(event, invitationName, preferredName);
  const rawTitle = event.title.replace(/^celebration of life\s*[, –-]\s*/i, "").trim();
  const generic = isGenericFuneralTitle(rawTitle);
  const honoureeFromTitle = extractHonoureeName(event.title, invitationName);
  const card = parseMemorialNameCard(headline);
  const hasLifespanMeta = Boolean(card.aka || card.years);

  const subtitle = hasLifespanMeta
    ? ""
    : generic
      ? "Celebration of Life"
      : honoureeFromTitle && honoureeFromTitle !== event.title.trim()
        ? "Celebration of Life"
        : rawTitle && rawTitle !== headline
          ? rawTitle
          : "Celebration of Life";

  return { eyebrow, headline, subtitle };
}

export interface FuneralProgrammeStep {
  id: string;
  step: string;
  title: string;
  /** Full line for accessibility / plain-text consumers. */
  detail: string;
  /** Highlighted date phrase shown in the timeline. */
  date: string;
  /** Highlighted venue / place phrase. */
  place: string;
  /** Optional highlighted time window (e.g. "4:30am to 9:00am"). */
  time?: string;
}

function dayWithOrdinal(day: number): string {
  const j = day % 10;
  const k = day % 100;
  if (j === 1 && k !== 11) return `${day}st`;
  if (j === 2 && k !== 12) return `${day}nd`;
  if (j === 3 && k !== 13) return `${day}rd`;
  return `${day}th`;
}

function formatFuneralProgrammeDate(
  dateParts: ReturnType<typeof formatInvitationDateParts> | null,
  locale = "en"
): string {
  if (!dateParts || typeof dateParts.day !== "number" || typeof dateParts.year !== "number") {
    return "Date to be announced";
  }
  if (locale !== "en") {
    return `${dateParts.weekday} ${dateParts.day} ${dateParts.month} ${dateParts.year}`;
  }
  return `${dateParts.weekday} ${dayWithOrdinal(dateParts.day)} ${dateParts.month}, ${dateParts.year}`;
}

function resolveIntermentPlace(event: InvitationEventData): string {
  const landmark = event.landmark?.trim();
  if (landmark && /cemetery|burial|grave|interment/i.test(landmark)) return landmark;
  const venue = event.venueName?.trim() ?? "";
  const place = venue
    .replace(/^.*?\bchurch\b\s+/i, "")
    .replace(/^the\s+/i, "")
    .trim();
  if (place) return `${place} Cemetery`;
  return landmark || "Burial ground as announced by the family";
}

function thanksgivingDateLine(
  startRaw: string | undefined,
  serviceDateLine: string,
  locale = "en"
): string {
  if (!startRaw) return "Sunday following the funeral rites";
  const start = new Date(startRaw);
  if (Number.isNaN(start.getTime())) return serviceDateLine;
  const thanks = new Date(start.getTime());
  // Typical Ghanaian programme: thanksgiving on the Sunday after Friday rites.
  const day = thanks.getUTCDay(); // 0 Sun … 5 Fri
  const daysUntilSunday = day === 0 ? 0 : 7 - day;
  thanks.setUTCDate(thanks.getUTCDate() + daysUntilSunday);
  const parts = formatInvitationDateParts(thanks.toISOString(), locale);
  return formatFuneralProgrammeDate(parts, locale);
}

function programmeDetailLine(date: string, place: string, time?: string): string {
  if (time && place) return `${date} at ${place} from ${time}`;
  if (time) return `${date} from ${time}`;
  if (place) return `${date} at ${place}`;
  return date;
}

export type FuneralScheduleSource = {
  id?: string;
  time?: string;
  title: string;
  description?: string;
  location?: string;
};

/**
 * Host-authored funeral programme. Used when the invitation stores exact
 * arrangement times instead of the generic Ghanaian fallback.
 */
export function funeralProgrammeFromSchedule(
  items: FuneralScheduleSource[]
): FuneralProgrammeStep[] {
  const steps: FuneralProgrammeStep[] = [];
  items.forEach((item, index) => {
    const title = item.title.trim();
    if (!title) return;
    const date = item.description?.trim() || "";
    const place = item.location?.trim() || "";
    const time = item.time?.trim() || undefined;
    const id = item.id?.trim() || `step-${index + 1}`;
    steps.push({
      id,
      step: String(index + 1).padStart(2, "0"),
      title,
      date,
      place,
      time,
      detail: programmeDetailLine(date || "Date as announced", place || "Venue as announced", time),
    });
  });
  return steps;
}

/**
 * Ghanaian funeral arrangements programme (laying in state → interment →
 * final rites → thanksgiving), filled from the invitation’s venue and dates.
 */
export function buildFuneralProgramme(
  event: InvitationEventData,
  dateParts: ReturnType<typeof formatInvitationDateParts> | null,
  locale = "en"
): FuneralProgrammeStep[] {
  const venue = event.venueName?.trim() || "Service venue";
  const serviceDate = formatFuneralProgrammeDate(dateParts, locale);
  const intermentPlace = resolveIntermentPlace(event);
  const thanksgiving = thanksgivingDateLine(event.startDateRaw, serviceDate, locale);

  const layingTime = "4:30am to 9:00am";
  const ritesTime = "1:00pm to 6:00pm";
  const thanksTime = "9:00am";

  return [
    {
      id: "laying-in-state",
      step: "01",
      title: "Laying in state",
      date: serviceDate,
      place: venue,
      time: layingTime,
      detail: programmeDetailLine(serviceDate, venue, layingTime),
    },
    {
      id: "interment",
      step: "02",
      title: "Interment",
      date: serviceDate,
      place: intermentPlace,
      detail: programmeDetailLine(serviceDate, intermentPlace),
    },
    {
      id: "final-rites",
      step: "03",
      title: "Final funeral rites",
      date: serviceDate,
      place: venue,
      time: ritesTime,
      detail: programmeDetailLine(serviceDate, venue, ritesTime),
    },
    {
      id: "thanksgiving",
      step: "04",
      title: "Thanksgiving service",
      date: thanksgiving,
      place: venue,
      time: thanksTime,
      detail: programmeDetailLine(thanksgiving, venue, thanksTime),
    },
  ];
}

export function formatFuneralDateLine(
  dateParts: ReturnType<typeof formatInvitationDateParts> | null,
  fallback?: string | null,
  locale = "en"
): string | null {
  if (dateParts) {
    if (locale !== "en") {
      return `${dateParts.weekday} ${dateParts.day} ${dateParts.month} ${dateParts.year}`;
    }
    return `${dateParts.weekday}, ${dateParts.month} ${dateParts.day}, ${dateParts.year}`;
  }
  return fallback?.trim() || null;
}
