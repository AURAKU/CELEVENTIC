import { randomBytes, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CELEPALM_FORBIDDEN_STORED_FIELDS } from "@/lib/celepalm/consent-policy";
import type { CelePalmShareSessionStatus } from "@/lib/celepalm/share-decision";

export const CELEPALM_SHARE_PURPOSE = "CELEYOU_PUBLIC_PROFILE_SHARE" as const;
export const CELEPALM_SHARE_MODE = "SESSION_BOUND_VERIFICATION" as const;
export const CELEPALM_SHARE_TTL_MS = 15 * 60 * 1000;
export const CELEPALM_SHARE_MAX_ATTEMPTS = 8;

const ALLOWED_FIELDS = [
  "id",
  "guestToken",
  "ownerUserId",
  "cardId",
  "status",
  "purpose",
  "mode",
  "createdAt",
  "expiresAt",
  "revokedAt",
  "completedAt",
  "attemptCount",
  "lastDecision",
] as const;

export type CelePalmShareSessionRecord = {
  id: string;
  guestToken: string;
  ownerUserId: string;
  cardId: string;
  status: CelePalmShareSessionStatus;
  purpose: typeof CELEPALM_SHARE_PURPOSE;
  mode: typeof CELEPALM_SHARE_MODE;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  completedAt: string | null;
  attemptCount: number;
  lastDecision: string | null;
};

export interface CelePalmShareSessionStore {
  read(): CelePalmShareSessionRecord[];
  write(records: readonly CelePalmShareSessionRecord[]): void;
}

function isIso(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

export function sanitizeShareSession(value: unknown): CelePalmShareSessionRecord | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  for (const key of Object.keys(row)) {
    if (!(ALLOWED_FIELDS as readonly string[]).includes(key)) return null;
    if ((CELEPALM_FORBIDDEN_STORED_FIELDS as readonly string[]).includes(key)) return null;
  }
  const status = row.status;
  if (
    status !== "PENDING" &&
    status !== "EXPIRED" &&
    status !== "REVOKED" &&
    status !== "COMPLETED" &&
    status !== "FAILED"
  ) {
    return null;
  }
  if (typeof row.id !== "string" || row.id.length === 0 || row.id.length > 80) return null;
  if (typeof row.guestToken !== "string" || row.guestToken.length < 16 || row.guestToken.length > 80) {
    return null;
  }
  if (typeof row.ownerUserId !== "string" || row.ownerUserId.length === 0 || row.ownerUserId.length > 128) {
    return null;
  }
  if (typeof row.cardId !== "string" || row.cardId.length === 0 || row.cardId.length > 80) return null;
  if (row.purpose !== CELEPALM_SHARE_PURPOSE) return null;
  if (row.mode !== CELEPALM_SHARE_MODE) return null;
  if (!isIso(row.createdAt) || !isIso(row.expiresAt)) return null;
  if (row.revokedAt !== null && !isIso(row.revokedAt)) return null;
  if (row.completedAt !== null && !isIso(row.completedAt)) return null;
  if (typeof row.attemptCount !== "number" || !Number.isInteger(row.attemptCount) || row.attemptCount < 0) {
    return null;
  }
  if (row.lastDecision !== null && (typeof row.lastDecision !== "string" || row.lastDecision.length > 80)) {
    return null;
  }
  const stored: CelePalmShareSessionRecord = {
    id: row.id,
    guestToken: row.guestToken,
    ownerUserId: row.ownerUserId,
    cardId: row.cardId,
    status,
    purpose: CELEPALM_SHARE_PURPOSE,
    mode: CELEPALM_SHARE_MODE,
    createdAt: row.createdAt,
    expiresAt: row.expiresAt,
    revokedAt: row.revokedAt,
    completedAt: row.completedAt,
    attemptCount: row.attemptCount,
    lastDecision: row.lastDecision,
  };
  if (Object.keys(stored).some((key) => !(ALLOWED_FIELDS as readonly string[]).includes(key))) return null;
  return stored;
}

export function createMemoryShareSessionStore(
  seed: readonly unknown[] = []
): CelePalmShareSessionStore {
  let records = seed.flatMap((row) => {
    const clean = sanitizeShareSession(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((row) => ({ ...row })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitizeShareSession(row);
        if (!clean) throw new Error("Refusing invalid CelePalm share session.");
        return clean;
      });
    },
  };
}

export function defaultCelePalmShareSessionFile(): string {
  return path.join(process.cwd(), ".data", "celepalm-share-sessions.json");
}

export function createFileShareSessionStore(filePath: string): CelePalmShareSessionStore {
  return {
    read() {
      try {
        const parsed: unknown = JSON.parse(readFileSync(filePath, "utf8"));
        if (!Array.isArray(parsed)) return [];
        return parsed.flatMap((row) => {
          const clean = sanitizeShareSession(row);
          return clean ? [clean] : [];
        });
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
        if (error instanceof SyntaxError) return [];
        throw error;
      }
    },
    write(records) {
      const clean = records.map((row) => {
        const stored = sanitizeShareSession(row);
        if (!stored) throw new Error("Refusing invalid CelePalm share session.");
        return stored;
      });
      mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
}

let singleton: CelePalmShareSessionStore | undefined;

export function getCelePalmShareSessionStore(): CelePalmShareSessionStore {
  if (!singleton) singleton = createFileShareSessionStore(defaultCelePalmShareSessionFile());
  return singleton;
}

export function newShareGuestToken(): string {
  return randomBytes(24).toString("hex");
}

export function buildShareSession(input: {
  ownerUserId: string;
  cardId: string;
  now?: Date;
  ttlMs?: number;
}): CelePalmShareSessionRecord {
  const now = input.now ?? new Date();
  const ttl = input.ttlMs ?? CELEPALM_SHARE_TTL_MS;
  const record = sanitizeShareSession({
    id: randomUUID(),
    guestToken: newShareGuestToken(),
    ownerUserId: input.ownerUserId,
    cardId: input.cardId,
    status: "PENDING",
    purpose: CELEPALM_SHARE_PURPOSE,
    mode: CELEPALM_SHARE_MODE,
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + ttl).toISOString(),
    revokedAt: null,
    completedAt: null,
    attemptCount: 0,
    lastDecision: null,
  });
  if (!record) throw new Error("Share session failed validation.");
  return record;
}

export function findShareSessionByToken(
  store: CelePalmShareSessionStore,
  guestToken: string
): CelePalmShareSessionRecord | null {
  if (typeof guestToken !== "string" || guestToken.length < 16) return null;
  return store.read().find((row) => row.guestToken === guestToken) ?? null;
}

export function listOwnerShareSessions(
  store: CelePalmShareSessionStore,
  ownerUserId: string
): CelePalmShareSessionRecord[] {
  return store
    .read()
    .filter((row) => row.ownerUserId === ownerUserId)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export function upsertShareSession(
  store: CelePalmShareSessionStore,
  record: CelePalmShareSessionRecord
): void {
  const clean = sanitizeShareSession(record);
  if (!clean) throw new Error("Share session failed validation.");
  const others = store.read().filter((row) => row.id !== clean.id);
  store.write([...others, clean]);
}

export function publicShareSessionView(record: CelePalmShareSessionRecord): {
  sessionId: string;
  status: CelePalmShareSessionStatus;
  expiresAtIso: string;
  mode: typeof CELEPALM_SHARE_MODE;
  purpose: typeof CELEPALM_SHARE_PURPOSE;
} {
  return {
    sessionId: record.id,
    status: record.status,
    expiresAtIso: record.expiresAt,
    mode: record.mode,
    purpose: record.purpose,
  };
}
