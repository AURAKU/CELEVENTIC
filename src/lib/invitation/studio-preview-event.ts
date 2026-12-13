import type { InvitationEventData } from "@/types/invitation-design";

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
