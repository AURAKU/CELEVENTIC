import type { InvitationEventData } from "@/types/invitation-design";
import { publishedCeremonyStartIso } from "@/lib/invitation/ceremony-start";

const PLACEHOLDER_DATE = /^t\.?b\.?d\.?$/i;

/**
 * Studio and the publish preview pass the host's order, including blanks.
 * Catalogue demo identity is only for a caller that left a field out.
 * A null venue, landmark, or story is a blank the host has not filled.
 * The studio placeholder "TBD" is not a ceremony instant, so it must not
 * pick up the catalogue clock that guests never receive.
 */
export function resolveStudioPreviewEvent(
  host: Partial<InvitationEventData>,
  sample: InvitationEventData,
  coverImage: string | null
): InvitationEventData {
  return {
    ...sample,
    ...host,
    title: host.title ?? sample.title,
    hostName: host.hostName ?? sample.hostName,
    description: keptBlank(host.description, sample.description),
    startDate: host.startDate ?? sample.startDate,
    startDateRaw: resolveStudioPreviewStartRaw(host, sample),
    venueName: keptBlank(host.venueName, sample.venueName),
    landmark: keptBlank(host.landmark, sample.landmark),
    mapsLink: keptBlank(host.mapsLink, sample.mapsLink),
    contactPhone: keptBlank(host.contactPhone, sample.contactPhone),
    dressCode: keptBlank(host.dressCode, sample.dressCode),
    coverImageUrl: host.coverImageUrl ?? coverImage,
    deceasedName: host.deceasedName === undefined ? sample.deceasedName : host.deceasedName,
  };
}

/**
 * Studio and the publish preview build this object from the order.
 * `deceasedName` is always present: leaving it out made the resolver
 * fill the catalogue memorial name the published invite does not use.
 */
export function studioOrderPreviewEvent(order: {
  eventTitle?: string | null;
  hostName: string;
  story?: string | null;
  eventDate?: string | Date | null;
  eventTime?: string | null;
  venueName?: string | null;
  landmark?: string | null;
  mapsLink?: string | null;
  contactPhone?: string | null;
  dressCode?: string | null;
  deceasedName?: string | null;
}): {
  title: string;
  hostName: string;
  description: string | null;
  startDate: string;
  startDateRaw?: string;
  venueName: string | null;
  landmark: string | null;
  mapsLink: string | null;
  contactPhone: string | null;
  dressCode: string | null;
  deceasedName: string | null;
} {
  const eventDate = order.eventDate;
  return {
    title: order.eventTitle ?? "Your Event",
    hostName: order.hostName,
    description: order.story ?? null,
    startDate: eventDate
      ? (eventDate instanceof Date ? eventDate : new Date(eventDate)).toLocaleDateString()
      : "TBD",
    startDateRaw: publishedCeremonyStartIso(eventDate, order.eventTime),
    venueName: order.venueName ?? null,
    landmark: order.landmark ?? null,
    mapsLink: order.mapsLink ?? null,
    contactPhone: order.contactPhone ?? null,
    dressCode: order.dressCode ?? null,
    deceasedName: order.deceasedName ?? null,
  };
}

function keptBlank<T>(value: T | null | undefined, sample: T | null): T | null {
  if (value === undefined) return sample;
  return value;
}

function resolveStudioPreviewStartRaw(
  host: Partial<InvitationEventData>,
  sample: InvitationEventData
): string | undefined {
  const raw = host.startDateRaw?.trim();
  if (raw && !isPlaceholderDate(raw)) return raw;
  if (host.startDate !== undefined && isPlaceholderDate(host.startDate)) return undefined;
  if (host.startDate === undefined && host.startDateRaw == null) return sample.startDateRaw;
  return undefined;
}

function isPlaceholderDate(value: string): boolean {
  const raw = value.trim();
  if (!raw) return true;
  return PLACEHOLDER_DATE.test(raw);
}
