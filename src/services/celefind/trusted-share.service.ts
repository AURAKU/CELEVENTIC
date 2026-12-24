/**
 * Trusted-person sharing for CeleFind devices.
 * Shares device name and ownership only. Location is never stored or copied.
 * File-backed so production SQLite is not migrated.
 */

import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deviceActorId } from "@/services/celefind/devices.service";
import type { CeleFindDeviceRepository } from "@/services/celefind/devices.service";

export const CELEFIND_TRUSTED_SHARE_MAX = 5;

export type CeleFindTrustedShareRecord = {
  id: string;
  deviceId: string;
  ownerUserId: string;
  trustedUserId: string;
  createdAt: string;
  revokedAt: string | null;
};

export interface CeleFindTrustedShareStore {
  read(): CeleFindTrustedShareRecord[];
  write(records: readonly CeleFindTrustedShareRecord[]): void;
}

const ID_MAX = 200;

function textId(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const id = value.trim();
  if (id.length < 1 || id.length > ID_MAX) return null;
  return id;
}

function sanitizeShare(value: unknown): CeleFindTrustedShareRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const id = textId(row.id);
  const deviceId = textId(row.deviceId);
  const ownerUserId = textId(row.ownerUserId);
  const trustedUserId = textId(row.trustedUserId);
  if (!id || !deviceId || !ownerUserId || !trustedUserId) return null;
  if (typeof row.createdAt !== "string" || !Number.isFinite(Date.parse(row.createdAt))) return null;
  if (row.revokedAt !== null && (typeof row.revokedAt !== "string" || !Number.isFinite(Date.parse(row.revokedAt)))) {
    return null;
  }
  return {
    id,
    deviceId,
    ownerUserId,
    trustedUserId,
    createdAt: row.createdAt,
    revokedAt: row.revokedAt,
  };
}

export function createMemoryTrustedShareStore(
  seed: readonly unknown[] = []
): CeleFindTrustedShareStore {
  let records = seed.flatMap((row) => {
    const clean = sanitizeShare(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((row) => ({ ...row })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitizeShare(row);
        if (!clean) throw new Error("Refusing to store an invalid CeleFind share row.");
        return clean;
      });
    },
  };
}

function loadFile(filePath: string): CeleFindTrustedShareRecord[] {
  try {
    const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((row) => {
      const clean = sanitizeShare(row);
      return clean ? [clean] : [];
    });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    if (error instanceof SyntaxError) return [];
    throw error;
  }
}

export function createFileTrustedShareStore(filePath: string): CeleFindTrustedShareStore {
  return {
    read: () => loadFile(filePath),
    write: (next) => {
      const clean = next.map((row) => {
        const stored = sanitizeShare(row);
        if (!stored) throw new Error("Refusing to store an invalid CeleFind share row.");
        return stored;
      });
      mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
}

export function defaultCeleFindTrustedShareFile(): string {
  return path.join(process.cwd(), ".data", "celefind-trusted-share.json");
}

let singleton: CeleFindTrustedShareStore | undefined;

export function getCeleFindTrustedShareStore(): CeleFindTrustedShareStore {
  if (!singleton) singleton = createFileTrustedShareStore(defaultCeleFindTrustedShareFile());
  return singleton;
}

function honesty() {
  return { locationCopied: false as const, locationStored: false as const, liveTracking: false as const };
}

export type CeleFindShareWrite =
  | {
      httpStatus: 200;
      persisted: boolean;
      preview: boolean;
      share: CeleFindTrustedShareRecord;
      locationCopied: false;
      locationStored: false;
      liveTracking: false;
    }
  | {
      httpStatus: 400 | 404;
      persisted: false;
      preview: false;
      share: null;
      locationCopied: false;
      locationStored: false;
      liveTracking: false;
      code: "INVALID_DEVICE" | "INVALID_TRUSTED" | "NOT_OWNED" | "LIMIT" | "SELF";
    };

export async function shareCeleFindDevice(
  input: {
    ownerUserId: string;
    deviceId: unknown;
    trustedUserId: unknown;
    confirm?: unknown;
  },
  repo: CeleFindDeviceRepository,
  store: CeleFindTrustedShareStore,
  now: () => Date = () => new Date()
): Promise<CeleFindShareWrite> {
  const actor = deviceActorId(input.ownerUserId);
  const deviceId = textId(input.deviceId);
  const trustedUserId = textId(input.trustedUserId);
  if (!actor || !deviceId) {
    return { httpStatus: 400, persisted: false, preview: false, share: null, ...honesty(), code: "INVALID_DEVICE" };
  }
  if (!trustedUserId) {
    return { httpStatus: 400, persisted: false, preview: false, share: null, ...honesty(), code: "INVALID_TRUSTED" };
  }
  if (trustedUserId === actor) {
    return { httpStatus: 400, persisted: false, preview: false, share: null, ...honesty(), code: "SELF" };
  }

  const device = await repo.findById(deviceId);
  if (!device || device.status !== "ACTIVE") {
    return { httpStatus: 404, persisted: false, preview: false, share: null, ...honesty(), code: "INVALID_DEVICE" };
  }
  if (device.ownerUserId !== actor) {
    return { httpStatus: 404, persisted: false, preview: false, share: null, ...honesty(), code: "NOT_OWNED" };
  }

  const active = store
    .read()
    .filter((row) => row.deviceId === deviceId && row.revokedAt === null);
  const existing = active.find((row) => row.trustedUserId === trustedUserId);
  const preview = input.confirm !== true && input.confirm !== "true";

  if (existing) {
    return { httpStatus: 200, persisted: false, preview, share: existing, ...honesty() };
  }
  if (active.length >= CELEFIND_TRUSTED_SHARE_MAX) {
    return { httpStatus: 400, persisted: false, preview: false, share: null, ...honesty(), code: "LIMIT" };
  }

  const record: CeleFindTrustedShareRecord = {
    id: randomUUID(),
    deviceId,
    ownerUserId: actor,
    trustedUserId,
    createdAt: now().toISOString(),
    revokedAt: null,
  };
  if (preview) {
    return { httpStatus: 200, persisted: false, preview: true, share: record, ...honesty() };
  }
  store.write([...store.read(), record]);
  return { httpStatus: 200, persisted: true, preview: false, share: record, ...honesty() };
}

export async function revokeCeleFindDeviceShare(
  input: { ownerUserId: string; deviceId: unknown; trustedUserId: unknown },
  repo: CeleFindDeviceRepository,
  store: CeleFindTrustedShareStore,
  now: () => Date = () => new Date()
): Promise<CeleFindShareWrite> {
  const actor = deviceActorId(input.ownerUserId);
  const deviceId = textId(input.deviceId);
  const trustedUserId = textId(input.trustedUserId);
  if (!actor || !deviceId) {
    return { httpStatus: 400, persisted: false, preview: false, share: null, ...honesty(), code: "INVALID_DEVICE" };
  }
  if (!trustedUserId) {
    return { httpStatus: 400, persisted: false, preview: false, share: null, ...honesty(), code: "INVALID_TRUSTED" };
  }
  const device = await repo.findById(deviceId);
  if (!device || device.ownerUserId !== actor) {
    return { httpStatus: 404, persisted: false, preview: false, share: null, ...honesty(), code: "NOT_OWNED" };
  }

  const stamp = now().toISOString();
  let changed: CeleFindTrustedShareRecord | null = null;
  const next = store.read().map((row) => {
    if (row.deviceId !== deviceId || row.trustedUserId !== trustedUserId || row.revokedAt !== null) return row;
    changed = { ...row, revokedAt: stamp };
    return changed;
  });
  if (!changed) {
    return { httpStatus: 404, persisted: false, preview: false, share: null, ...honesty(), code: "INVALID_TRUSTED" };
  }
  store.write(next);
  return { httpStatus: 200, persisted: true, preview: false, share: changed, ...honesty() };
}

export function listCeleFindSharesForOwner(
  ownerUserId: string,
  store: CeleFindTrustedShareStore
): CeleFindTrustedShareRecord[] {
  const actor = deviceActorId(ownerUserId);
  if (!actor) return [];
  return store.read().filter((row) => row.ownerUserId === actor && row.revokedAt === null);
}

/** Devices shared with the signed-in person. Name only — never a coordinate. */
export function listCeleFindSharesForTrusted(
  trustedUserId: string,
  store: CeleFindTrustedShareStore
): Array<{ deviceId: string; ownerUserId: string; createdAt: string; locationStored: false }> {
  const actor = deviceActorId(trustedUserId);
  if (!actor) return [];
  return store
    .read()
    .filter((row) => row.trustedUserId === actor && row.revokedAt === null)
    .map((row) => ({
      deviceId: row.deviceId,
      ownerUserId: row.ownerUserId,
      createdAt: row.createdAt,
      locationStored: false as const,
    }));
}
