import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { VisiblePalmDescriptor } from "@/lib/celepalm/camera-descriptor";
import {
  CAMERA_CREDENTIAL_ASSURANCE,
  CAMERA_CREDENTIAL_PROVIDER_ID,
  decryptCredentialPayload,
  encryptCredentialPayload,
} from "@/lib/celepalm/camera-credentials";

export type StoredCameraCredential = {
  id: string;
  userId: string;
  palmSide: "LEFT" | "RIGHT";
  assuranceLevel: typeof CAMERA_CREDENTIAL_ASSURANCE;
  providerId: typeof CAMERA_CREDENTIAL_PROVIDER_ID;
  encryptedPayload: string;
  qualityScore: number;
  sampleCount: number;
  enrolledAt: string;
  revokedAt: string | null;
};

export interface CelePalmCameraCredentialStore {
  read(): StoredCameraCredential[];
  write(records: readonly StoredCameraCredential[]): void;
}

function sanitize(row: unknown): StoredCameraCredential | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  const o = row as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.userId !== "string" || !o.userId || o.userId.length > 128) return null;
  if (o.palmSide !== "LEFT" && o.palmSide !== "RIGHT") return null;
  if (typeof o.encryptedPayload !== "string" || !o.encryptedPayload) return null;
  if (typeof o.enrolledAt !== "string") return null;
  return {
    id: o.id,
    userId: o.userId,
    palmSide: o.palmSide,
    assuranceLevel: CAMERA_CREDENTIAL_ASSURANCE,
    providerId: CAMERA_CREDENTIAL_PROVIDER_ID,
    encryptedPayload: o.encryptedPayload,
    qualityScore: typeof o.qualityScore === "number" ? o.qualityScore : 0,
    sampleCount: typeof o.sampleCount === "number" ? Math.max(1, o.sampleCount) : 1,
    enrolledAt: o.enrolledAt,
    revokedAt: typeof o.revokedAt === "string" ? o.revokedAt : o.revokedAt === null ? null : null,
  };
}

function defaultFile(): string {
  return path.join(process.cwd(), "data", "celepalm-camera-credentials.json");
}

let cached: CelePalmCameraCredentialStore | null = null;

export function getCelePalmCameraCredentialStore(): CelePalmCameraCredentialStore {
  if (cached) return cached;
  const filePath = process.env.CELEPALM_CAMERA_CREDENTIAL_FILE || defaultFile();
  mkdirSync(path.dirname(filePath), { recursive: true });
  cached = {
    read() {
      try {
        const parsed = JSON.parse(readFileSync(filePath, "utf8")) as unknown;
        if (!Array.isArray(parsed)) return [];
        return parsed.flatMap((row) => {
          const clean = sanitize(row);
          return clean ? [clean] : [];
        });
      } catch {
        return [];
      }
    },
    write(records) {
      const clean = records.map((row) => {
        const next = sanitize(row);
        if (!next) throw new Error("Invalid camera credential row.");
        return next;
      });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
  return cached;
}

export function createMemoryCameraCredentialStore(
  seed: readonly unknown[] = []
): CelePalmCameraCredentialStore {
  let records = seed.flatMap((row) => {
    const clean = sanitize(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((r) => ({ ...r })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid camera credential row.");
        return clean;
      });
    },
  };
}

export function countActiveCameraCredentials(store: CelePalmCameraCredentialStore): number {
  return store.read().filter((r) => !r.revokedAt).length;
}

export function listActiveCameraCredentialsForUser(
  store: CelePalmCameraCredentialStore,
  userId: string
): StoredCameraCredential[] {
  return store.read().filter((r) => r.userId === userId && !r.revokedAt);
}

export function revokeCameraCredentialForSide(
  store: CelePalmCameraCredentialStore,
  userId: string,
  palmSide: "LEFT" | "RIGHT",
  now = new Date()
): number {
  const iso = now.toISOString();
  let count = 0;
  const next = store.read().map((row) => {
    if (row.userId !== userId || row.palmSide !== palmSide || row.revokedAt) return row;
    count += 1;
    return { ...row, revokedAt: iso };
  });
  store.write(next);
  return count;
}

export function revokeAllCameraCredentialsForUser(
  store: CelePalmCameraCredentialStore,
  userId: string,
  now = new Date()
): number {
  const iso = now.toISOString();
  let count = 0;
  const next = store.read().map((row) => {
    if (row.userId !== userId || row.revokedAt) return row;
    count += 1;
    return { ...row, revokedAt: iso };
  });
  store.write(next);
  return count;
}

export function upsertCameraCredential(input: {
  store: CelePalmCameraCredentialStore;
  userId: string;
  palmSide: "LEFT" | "RIGHT";
  descriptors: VisiblePalmDescriptor[];
  id?: string;
}): StoredCameraCredential {
  const primary = input.descriptors[0];
  if (!primary) throw new Error("At least one capture sample is required.");
  const qualityScore = Math.round(
    (primary.sharpness + primary.centerFill + (primary.meanLuma > 0 ? 10 : 0)) * 10
  );
  const payload = {
    samples: input.descriptors,
    authorizesPayments: false as const,
    assurance: CAMERA_CREDENTIAL_ASSURANCE,
  };
  const encryptedPayload = encryptCredentialPayload(payload);
  const id = input.id ?? `cam-${input.userId.slice(0, 8)}-${input.palmSide}-${Date.now()}`;
  const enrolledAt = new Date().toISOString();
  const row: StoredCameraCredential = {
    id,
    userId: input.userId,
    palmSide: input.palmSide,
    assuranceLevel: CAMERA_CREDENTIAL_ASSURANCE,
    providerId: CAMERA_CREDENTIAL_PROVIDER_ID,
    encryptedPayload,
    qualityScore,
    sampleCount: input.descriptors.length,
    enrolledAt,
    revokedAt: null,
  };
  const others = input.store
    .read()
    .filter((r) => !(r.userId === input.userId && r.palmSide === input.palmSide && !r.revokedAt));
  input.store.write([...others, row]);
  return row;
}

export function readCredentialDescriptors(
  row: StoredCameraCredential
): { samples: VisiblePalmDescriptor[] } {
  return decryptCredentialPayload<{ samples: VisiblePalmDescriptor[] }>(row.encryptedPayload);
}