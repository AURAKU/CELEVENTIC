import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";

/** Which CeleYou card a palm reveal should open. No biometric payload. */
export type CelePalmCardPreference = {
  userId: string;
  cardId: string;
  updatedAt: string;
};

export interface CelePalmPreferenceStore {
  read(): CelePalmCardPreference[];
  write(records: readonly CelePalmCardPreference[]): void;
}

function sanitize(value: unknown): CelePalmCardPreference | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (typeof row.userId !== "string" || !row.userId || row.userId.length > 128) return null;
  if (typeof row.cardId !== "string" || !row.cardId || row.cardId.length > 80) return null;
  if (typeof row.updatedAt !== "string" || !Number.isFinite(Date.parse(row.updatedAt))) return null;
  return { userId: row.userId, cardId: row.cardId, updatedAt: row.updatedAt };
}

export function createMemoryPreferenceStore(seed: readonly unknown[] = []): CelePalmPreferenceStore {
  let records = seed.flatMap((row) => {
    const clean = sanitize(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((r) => ({ ...r })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid CelePalm preference row.");
        return clean;
      });
    },
  };
}

function defaultFile(): string {
  return path.join(process.cwd(), "data", "celepalm-card-preferences.json");
}

let cached: CelePalmPreferenceStore | null = null;

export function getCelePalmPreferenceStore(): CelePalmPreferenceStore {
  if (cached) return cached;
  const filePath = process.env.CELEPALM_PREFERENCE_FILE || defaultFile();
  mkdirSync(path.dirname(filePath), { recursive: true });
  cached = {
    read() {
      try {
        const raw = readFileSync(filePath, "utf8");
        const parsed = JSON.parse(raw) as unknown;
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
        if (!next) throw new Error("Invalid CelePalm preference row.");
        return next;
      });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
  return cached;
}

export function getPreferredCelePalmCardId(
  store: CelePalmPreferenceStore,
  userId: string
): string | null {
  const row = store
    .read()
    .filter((r) => r.userId === userId)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];
  return row?.cardId ?? null;
}

export function setPreferredCelePalmCardId(
  store: CelePalmPreferenceStore,
  userId: string,
  cardId: string,
  now = new Date()
): CelePalmCardPreference {
  const next: CelePalmCardPreference = {
    userId,
    cardId,
    updatedAt: now.toISOString(),
  };
  const others = store.read().filter((r) => r.userId !== userId);
  store.write([...others, next]);
  return next;
}
