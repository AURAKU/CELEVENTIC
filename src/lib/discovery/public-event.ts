import { EVENT_TIME_ZONE } from "@/lib/constants";

export type PublicDiscoverEvent = {
  id: string;
  slug: string;
  title: string;
  eventType: string;
  hostName: string;
  description: string | null;
  startDate: string;
  endDate: string | null;
  /** False when the host stored a calendar day only. Midnight is then a placeholder, not a clock. */
  startHasClock?: boolean;
  /** IANA zone used to present the invitation start. Defaults to Africa/Accra. */
  timeZone?: string;
  venueName: string | null;
  landmark: string | null;
  city: string | null;
  region: string | null;
  country: string | null;
  coverImageUrl: string | null;
  pricingType: "FREE" | "PAID";
  isFeatured: boolean;
  status: string;
  hasTickets: boolean;
  ticketsOpen: boolean;
  /** Host is selling tickets on the public sales page, not a private or unlisted offer. */
  ticketsSelling: boolean;
  fromPrice: number | null;
  currency: string;
};

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = value instanceof Date ? value : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Date-only rows are stored at 00:00 in the event zone. That is not a guest-facing clock. */
export function isEventZoneMidnight(value: Date | string, timeZone = EVENT_TIME_ZONE): boolean {
  const date = asDate(value);
  if (!date) return false;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const hour = Number(parts.find((part) => part.type === "hour")?.value ?? "0");
  const minute = Number(parts.find((part) => part.type === "minute")?.value ?? "0");
  const second = Number(parts.find((part) => part.type === "second")?.value ?? "0");
  return hour === 0 && minute === 0 && second === 0;
}

export function guestPageHref(event: { slug: string }): string {
  return `/e/${event.slug}`;
}

export function ticketPageHref(event: { slug: string }): string {
  return `/events/${event.slug}`;
}

export function discoverEventHref(event: PublicDiscoverEvent): string {
  return event.ticketsSelling ? ticketPageHref(event) : guestPageHref(event);
}

function formatDiscoverAmount(event: PublicDiscoverEvent): string {
  return new Intl.NumberFormat("en-GH", {
    style: "currency",
    currency: event.currency || "GHS",
    maximumFractionDigits: 0,
  }).format(event.fromPrice ?? 0);
}

export function discoverEventCta(event: PublicDiscoverEvent): string {
  if (event.hasTickets && !event.ticketsSelling) return "Sold out";
  if (event.ticketsSelling && (event.fromPrice ?? 0) > 0) return "Get tickets";
  if (event.ticketsSelling) return "Get free tickets";
  return "Open event";
}

/** Price copy only when the host listed public tickets. Never infer Free entry from the default pricing type. */
export function discoverPriceLabel(event: PublicDiscoverEvent): string | null {
  if (!event.hasTickets) return null;
  if (!event.ticketsSelling) return "Sold out";
  if ((event.fromPrice ?? 0) > 0) return `From ${formatDiscoverAmount(event)}`;
  return "Free entry";
}

type DiscoverTranslate = (key: string, params?: Record<string, string | number>) => string;

/** Localized offer line for Discover. Same rules as discoverPriceLabel. */
export function discoverOfferLabel(event: PublicDiscoverEvent, t: DiscoverTranslate): string | null {
  if (!event.hasTickets) return null;
  if (!event.ticketsSelling) return t("discover.sold_out");
  if ((event.fromPrice ?? 0) > 0) {
    return t("discover.from_price", { amount: formatDiscoverAmount(event) });
  }
  return t("discover.free_entry");
}

export function discoverTicketCta(event: PublicDiscoverEvent, t: DiscoverTranslate): string {
  if (event.hasTickets && !event.ticketsSelling) return t("discover.sold_out");
  if (event.ticketsSelling && (event.fromPrice ?? 0) > 0) return t("discover.get_tickets");
  if (event.ticketsSelling) return t("discover.get_free_tickets");
  return t("discover.guest_page");
}

function discoverLocaleTag(locale?: string) {
  if (locale === "zh") return "zh-CN";
  if (locale === "fr") return "fr-FR";
  return "en-GB";
}

function inEventZone(
  date: Date,
  options: Intl.DateTimeFormatOptions,
  locale?: string,
  timeZone = EVENT_TIME_ZONE
) {
  return new Intl.DateTimeFormat(discoverLocaleTag(locale), { timeZone, ...options }).format(date);
}

export function discoverDateParts(
  startIso: string,
  endIso?: string | null,
  options?: { locale?: string; hasClock?: boolean; timeZone?: string }
) {
  const start = new Date(startIso);
  const end = endIso ? new Date(endIso) : null;
  const locale = options?.locale;
  const timeZone = options?.timeZone?.trim() || EVENT_TIME_ZONE;
  const hour12 = locale !== "fr" && locale !== "zh";
  const hasClock = options?.hasClock ?? !isEventZoneMidnight(start, timeZone);
  const sameDay =
    !end ||
    inEventZone(start, { year: "numeric", month: "short", day: "numeric" }, locale, timeZone) ===
      inEventZone(end, { year: "numeric", month: "short", day: "numeric" }, locale, timeZone);
  const dateOnly = inEventZone(
    start,
    { day: "numeric", month: "short", year: "numeric" },
    locale,
    timeZone
  );
  const clock = inEventZone(start, { hour: "numeric", minute: "2-digit", hour12 }, locale, timeZone);

  return {
    weekday: inEventZone(start, { weekday: "short" }, locale, timeZone),
    day: inEventZone(start, { day: "2-digit" }, locale, timeZone),
    month: inEventZone(start, { month: "short" }, locale, timeZone).toUpperCase(),
    year: inEventZone(start, { year: "numeric" }, locale, timeZone),
    hasClock,
    time: hasClock ? (hour12 ? clock.toLowerCase() : clock) : dateOnly,
    rangeLabel: sameDay
      ? null
      : `${inEventZone(start, { day: "numeric", month: "short" }, locale, timeZone)} to ${inEventZone(end!, {
          day: "numeric",
          month: "short",
          year: "numeric",
        }, locale, timeZone)}`,
  };
}

export function discoverPlaceLabel(event: PublicDiscoverEvent): string | null {
  const parts: string[] = [];
  if (event.venueName) parts.push(event.venueName);
  const area = event.landmark || event.city;
  if (area && area !== event.venueName) parts.push(area);
  if (event.city && event.city !== area && event.city !== event.venueName) parts.push(event.city);
  return parts.length ? parts.join(" · ") : null;
}

export const DISCOVER_TYPE_VISUAL: Record<
  string,
  { from: string; via: string; to: string; accent: string }
> = {
  WEDDING: { from: "#3d2a22", via: "#8b5a3c", to: "#d4a63a", accent: "#f3e0c2" },
  FUNERAL: { from: "#14261c", via: "#1f4a38", to: "#c5a35a", accent: "#e7d7a8" },
  BIRTHDAY: { from: "#3b1d3a", via: "#b44a7a", to: "#f0b429", accent: "#ffe7c2" },
  CONFERENCE: { from: "#0f2744", via: "#1d4e89", to: "#38bdf8", accent: "#dbeafe" },
  CHURCH_PROGRAM: { from: "#241c12", via: "#6b4f2a", to: "#d4a63a", accent: "#f5e6c8" },
  CORPORATE_EVENT: { from: "#111827", via: "#1e3a5f", to: "#0B8A83", accent: "#d1fae5" },
  CONCERT: { from: "#1a1030", via: "#6d28d9", to: "#fb7185", accent: "#fde68a" },
  FESTIVAL: { from: "#3f1d0f", via: "#c2410c", to: "#f59e0b", accent: "#fef3c7" },
  SCHOOL_EVENT: { from: "#0f3b3a", via: "#0B8A83", to: "#38bdf8", accent: "#ccfbf1" },
  PRODUCT_LAUNCH: { from: "#111827", via: "#334155", to: "#e2e8f0", accent: "#f8fafc" },
  PRIVATE_EVENT: { from: "#1f2937", via: "#0B8A83", to: "#d4a63a", accent: "#fef3c7" },
  CUSTOM: { from: "#0f172a", via: "#0B8A83", to: "#FF6B57", accent: "#ffe4e6" },
};
