/**
 * Owner registration for a CeleFind device.
 * A row stores who owns it, which class it is, its name, and ACTIVE or REMOVED.
 * It does not store or invent a location. Tracking requests write nothing.
 */

import { clampPage } from "@/lib/pagination";
import {
  CELEFIND_DEVICE_CLASSES,
  celefindLocationReading,
  isCeleFindDeviceClass,
  type CeleFindDeviceClassId,
} from "@/lib/ecosystem/celefind-devices";

export const CELEFIND_DEVICE_STATUSES = ["ACTIVE", "REMOVED"] as const;
/** Active CeleFind devices shown at once. Removed devices stay out of this list. */
export const CELEFIND_DEVICE_PAGE_SIZE = 20;
export type CeleFindDeviceStatus = (typeof CELEFIND_DEVICE_STATUSES)[number];

export const CELEFIND_DEVICE_STORED_FIELDS = [
  "id",
  "ownerUserId",
  "deviceClass",
  "displayName",
  "status",
  "createdAt",
  "updatedAt",
] as const;

export const CELEFIND_UNAVAILABLE_REQUESTS = [
  "sound",
  "battery",
  "proximity",
  "geofence",
  "apple",
  "android",
] as const;

export type CeleFindUnavailableRequest = (typeof CELEFIND_UNAVAILABLE_REQUESTS)[number];

export type CeleFindDeviceRecord = {
  id: string;
  ownerUserId: string;
  deviceClass: CeleFindDeviceClassId;
  displayName: string;
  status: CeleFindDeviceStatus;
  createdAt: string;
  updatedAt: string;
};

export type CeleFindDeviceView = CeleFindDeviceRecord & {
  location: ReturnType<typeof celefindLocationReading>;
};

export interface CeleFindDeviceRepository {
  create(input: Omit<CeleFindDeviceRecord, "id">): Promise<CeleFindDeviceRecord>;
  findById(id: string): Promise<CeleFindDeviceRecord | null>;
  listActive(ownerUserId: string, query: { skip: number; take: number }): Promise<CeleFindDeviceRecord[]>;
  countActive(ownerUserId: string): Promise<number>;
  setRemoved(id: string, updatedAt: string): Promise<CeleFindDeviceRecord>;
  setOwner(id: string, ownerUserId: string, updatedAt: string): Promise<CeleFindDeviceRecord>;
}

export type CeleFindDeviceList = {
  httpStatus: 200;
  liveTracking: false;
  locationStored: false;
  devices: CeleFindDeviceView[];
  page: number;
  pages: number;
  total: number;
  limit: number;
  classes: Record<CeleFindDeviceClassId, ReturnType<typeof celefindLocationReading>>;
};

export type CeleFindDeviceWrite =
  | {
      httpStatus: 200;
      persisted: boolean;
      idempotentReplay: boolean;
      locationStored: false;
      liveTracking: false;
      device: CeleFindDeviceView;
    }
  | {
      httpStatus: 400 | 404;
      persisted: false;
      idempotentReplay: false;
      locationStored: false;
      liveTracking: false;
      code: "INVALID_CLASS" | "INVALID_NAME" | "INVALID_DEVICE" | "NOT_OWNED";
      device: null;
    };

export type CeleFindDeviceTransfer =
  | {
      httpStatus: 200;
      persisted: boolean;
      preview: boolean;
      locationCopied: false;
      locationStored: false;
      liveTracking: false;
      recipientUserId: string;
      device: CeleFindDeviceView;
    }
  | {
      httpStatus: 400 | 404;
      persisted: false;
      preview: false;
      locationCopied: false;
      locationStored: false;
      liveTracking: false;
      code: "INVALID_DEVICE" | "INVALID_RECIPIENT" | "NOT_OWNED";
      recipientUserId: null;
      device: null;
    };

export type CeleFindUnavailableResult = {
  httpStatus: 200;
  available: false;
  persisted: false;
  locationStored: false;
  liveTracking: false;
  source: "UNAVAILABLE";
  request: string;
  reason: string;
};

const LOCATION_KEY =
  /^(lat|lng|latitude|longitude|gps|ble|location|lastseen|coordinates|accuracy|altitude|position|battery|sound|proximity|geofence)$|latitude|longitude|gps|location|lastseen|coordinate|accuracy|battery/;

const NAME_MAX = 200;
const ID_MAX = 200;

/** True when a request body tries to send a position, battery, or tracking command. */
export function deviceRequestHasLocation(body: unknown): boolean {
  if (!body || typeof body !== "object" || Array.isArray(body)) return false;
  for (const key of Object.keys(body)) {
    const normalized = key.toLowerCase().replace(/[_-]/g, "");
    if (LOCATION_KEY.test(normalized)) return true;
  }
  return false;
}

/** Signed-in user id only. Anonymous and blank callers are refused. */
export function deviceActorId(sessionUserId: string | null | undefined): string | null {
  if (typeof sessionUserId !== "string") return null;
  const id = sessionUserId.trim();
  return id.length > 0 ? id : null;
}

function honesty() {
  return { liveTracking: false as const, locationStored: false as const };
}

function classReadings(): CeleFindDeviceList["classes"] {
  const entries = CELEFIND_DEVICE_CLASSES.map(
    (item) => [item.id, celefindLocationReading(item.id)] as const
  );
  return Object.fromEntries(entries) as CeleFindDeviceList["classes"];
}

function toView(record: CeleFindDeviceRecord): CeleFindDeviceView {
  return {
    id: record.id,
    ownerUserId: record.ownerUserId,
    deviceClass: record.deviceClass,
    displayName: record.displayName,
    status: record.status,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt,
    location: celefindLocationReading(record.deviceClass),
  };
}

function requireActor(ownerUserId: string): string {
  const actor = deviceActorId(ownerUserId);
  if (!actor) throw new Error("A signed-in owner is required.");
  return actor;
}

function textId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  if (id.length < 1 || id.length > ID_MAX) return null;
  return id;
}

export async function listCeleFindDevices(
  ownerUserId: string,
  repo: CeleFindDeviceRepository,
  input?: { page?: number | string | null }
): Promise<CeleFindDeviceList> {
  const actor = requireActor(ownerUserId);
  const total = Math.max(0, await repo.countActive(actor));
  const limit = CELEFIND_DEVICE_PAGE_SIZE;
  const pages = total === 0 ? 1 : Math.ceil(total / limit);
  const requested =
    typeof input?.page === "string" && input.page.trim()
      ? clampPage(Number.parseInt(input.page, 10))
      : clampPage(typeof input?.page === "number" ? input.page : 1);
  const page = Math.min(requested, pages);
  const rows = await repo.listActive(actor, { skip: (page - 1) * limit, take: limit });
  return {
    httpStatus: 200,
    ...honesty(),
    devices: rows
      .filter((row) => row.ownerUserId === actor && row.status === "ACTIVE")
      .map(toView),
    page,
    pages,
    total,
    limit,
    classes: classReadings(),
  };
}

export async function registerCeleFindDevice(
  input: { ownerUserId: string; deviceClass: unknown; displayName: unknown },
  repo: CeleFindDeviceRepository,
  now: () => Date = () => new Date()
): Promise<CeleFindDeviceWrite> {
  const actor = requireActor(input.ownerUserId);
  const deviceClass = typeof input.deviceClass === "string" ? input.deviceClass : "";
  if (!isCeleFindDeviceClass(deviceClass)) {
    return {
      httpStatus: 400,
      persisted: false,
      idempotentReplay: false,
      ...honesty(),
      code: "INVALID_CLASS",
      device: null,
    };
  }
  const displayName = typeof input.displayName === "string" ? input.displayName.trim() : "";
  if (displayName.length < 1 || displayName.length > NAME_MAX) {
    return {
      httpStatus: 400,
      persisted: false,
      idempotentReplay: false,
      ...honesty(),
      code: "INVALID_NAME",
      device: null,
    };
  }

  const stamp = now().toISOString();
  const saved = await repo.create({
    ownerUserId: actor,
    deviceClass,
    displayName,
    status: "ACTIVE",
    createdAt: stamp,
    updatedAt: stamp,
  });
  return {
    httpStatus: 200,
    persisted: true,
    idempotentReplay: false,
    ...honesty(),
    device: toView(saved),
  };
}

export async function removeCeleFindDevice(
  input: { ownerUserId: string; deviceId: unknown },
  repo: CeleFindDeviceRepository,
  now: () => Date = () => new Date()
): Promise<CeleFindDeviceWrite> {
  const actor = requireActor(input.ownerUserId);
  const deviceId = textId(input.deviceId);
  if (!deviceId) {
    return {
      httpStatus: 400,
      persisted: false,
      idempotentReplay: false,
      ...honesty(),
      code: "INVALID_DEVICE",
      device: null,
    };
  }
  const existing = await repo.findById(deviceId);
  if (!existing || existing.ownerUserId !== actor) {
    return {
      httpStatus: 404,
      persisted: false,
      idempotentReplay: false,
      ...honesty(),
      code: "NOT_OWNED",
      device: null,
    };
  }
  if (existing.status === "REMOVED") {
    return {
      httpStatus: 200,
      persisted: false,
      idempotentReplay: true,
      ...honesty(),
      device: toView(existing),
    };
  }
  const saved = await repo.setRemoved(existing.id, now().toISOString());
  return {
    httpStatus: 200,
    persisted: true,
    idempotentReplay: false,
    ...honesty(),
    device: toView(saved),
  };
}

export async function transferCeleFindDevice(
  input: { ownerUserId: string; deviceId: unknown; recipientUserId: unknown; confirm: unknown },
  repo: CeleFindDeviceRepository,
  now: () => Date = () => new Date()
): Promise<CeleFindDeviceTransfer> {
  const actor = requireActor(input.ownerUserId);
  const deviceId = textId(input.deviceId);
  if (!deviceId) {
    return {
      httpStatus: 400,
      persisted: false,
      preview: false,
      locationCopied: false,
      ...honesty(),
      code: "INVALID_DEVICE",
      recipientUserId: null,
      device: null,
    };
  }
  const existing = await repo.findById(deviceId);
  if (!existing || existing.ownerUserId !== actor) {
    return {
      httpStatus: 404,
      persisted: false,
      preview: false,
      locationCopied: false,
      ...honesty(),
      code: "NOT_OWNED",
      recipientUserId: null,
      device: null,
    };
  }
  const recipientUserId = textId(input.recipientUserId);
  if (!recipientUserId || recipientUserId === existing.ownerUserId) {
    return {
      httpStatus: 400,
      persisted: false,
      preview: false,
      locationCopied: false,
      ...honesty(),
      code: "INVALID_RECIPIENT",
      recipientUserId: null,
      device: null,
    };
  }
  if (input.confirm !== true) {
    return {
      httpStatus: 200,
      persisted: false,
      preview: true,
      locationCopied: false,
      ...honesty(),
      recipientUserId,
      device: toView(existing),
    };
  }
  const saved = await repo.setOwner(existing.id, recipientUserId, now().toISOString());
  return {
    httpStatus: 200,
    persisted: true,
    preview: false,
    locationCopied: false,
    ...honesty(),
    recipientUserId,
    device: toView(saved),
  };
}

/** Sound, battery, proximity, geofence, and certified networks are refused. Nothing is stored. */
export function refuseCeleFindDeviceRequest(request: string): CeleFindUnavailableResult {
  return {
    httpStatus: 200,
    available: false,
    persisted: false,
    locationStored: false,
    liveTracking: false,
    source: "UNAVAILABLE",
    request,
    reason:
      "CeleFind does not provide sound, battery, proximity, geofence, or a certified Apple or Android network. Nothing was stored.",
  };
}
