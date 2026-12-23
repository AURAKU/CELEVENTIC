import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import {
  CELEPALM_CONSENT_POLICY_VERSION,
  CELEPALM_STORED_CONSENT_FIELDS,
} from "@/lib/celepalm/consent-policy";

/**
 * Signed-in CelePalm policy acceptance.
 *
 * UserConsentRecord is the legal terms/privacy/cookie ledger and has no
 * withdrawnAt. EventMemoryConsent is a guest upload prompt. The contract
 * notice type has no user id. None of those is this row.
 *
 * Consent is not granted until acceptCelePalmConsent writes a row.
 * No palm image, template, embedding, or camera frame is stored.
 */
export type CelePalmStoredConsent = {
  id: string;
  userId: string;
  policyVersion: typeof CELEPALM_CONSENT_POLICY_VERSION;
  acceptedAt: string;
  withdrawnAt: string | null;
};

export interface CelePalmConsentStore {
  read(): CelePalmStoredConsent[];
  write(records: readonly CelePalmStoredConsent[]): void;
}

function isIsoTimestamp(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

/** Copies only the consent fields. Extra keys, including biometric payloads, are dropped. */
export function sanitizeStoredConsent(value: unknown): CelePalmStoredConsent | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const { id, userId, policyVersion, acceptedAt, withdrawnAt } = row;
  if (typeof id !== "string" || id.length === 0 || id.length > 80) return null;
  if (typeof userId !== "string" || userId.length === 0 || userId.length > 128) return null;
  if (policyVersion !== CELEPALM_CONSENT_POLICY_VERSION) return null;
  if (!isIsoTimestamp(acceptedAt)) return null;
  if (withdrawnAt !== null && !isIsoTimestamp(withdrawnAt)) return null;
  const stored: CelePalmStoredConsent = {
    id,
    userId,
    policyVersion,
    acceptedAt,
    withdrawnAt,
  };
  const keys = Object.keys(stored);
  for (const key of keys) {
    if (!(CELEPALM_STORED_CONSENT_FIELDS as readonly string[]).includes(key)) return null;
  }
  return stored;
}

export function createMemoryConsentStore(seed: readonly unknown[] = []): CelePalmConsentStore {
  let records = seed.flatMap((row) => {
    const clean = sanitizeStoredConsent(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((row) => ({ ...row })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitizeStoredConsent(row);
        if (!clean) throw new Error("Refusing to store a CelePalm consent row that failed validation.");
        return clean;
      });
    },
  };
}

function loadFile(filePath: string): CelePalmStoredConsent[] {
  let raw: string;
  try {
    raw = readFileSync(filePath, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((row) => {
      const clean = sanitizeStoredConsent(row);
      return clean ? [clean] : [];
    });
  } catch (error) {
    if (error instanceof SyntaxError) return [];
    throw error;
  }
}

/** Durable consent ledger. Callers choose the path; tests use a temp directory. */
export function createFileConsentStore(filePath: string): CelePalmConsentStore {
  return {
    read: () => loadFile(filePath),
    write: (next) => {
      const clean = next.map((row) => {
        const stored = sanitizeStoredConsent(row);
        if (!stored) throw new Error("Refusing to store a CelePalm consent row that failed validation.");
        return stored;
      });
      mkdirSync(path.dirname(filePath), { recursive: true });
      const tmp = `${filePath}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
}

export function defaultCelePalmConsentFile(): string {
  return path.join(process.cwd(), ".data", "celepalm-consent.json");
}

let singleton: CelePalmConsentStore | undefined;

export function getCelePalmConsentStore(): CelePalmConsentStore {
  if (!singleton) singleton = createFileConsentStore(defaultCelePalmConsentFile());
  return singleton;
}

export function findActiveConsent(
  store: CelePalmConsentStore,
  userId: string
): CelePalmStoredConsent | null {
  const matches = store
    .read()
    .filter(
      (row) =>
        row.userId === userId &&
        row.policyVersion === CELEPALM_CONSENT_POLICY_VERSION &&
        row.withdrawnAt === null
    )
    .sort((a, b) => (a.acceptedAt < b.acceptedAt ? 1 : a.acceptedAt > b.acceptedAt ? -1 : 0));
  return matches[0] ?? null;
}

/**
 * Looks up an active row first. A second accept while that row is active
 * returns it unchanged. After withdraw, the next accept appends a new row.
 */
export function acceptCelePalmConsent(
  store: CelePalmConsentStore,
  userId: string,
  now: Date = new Date()
): { record: CelePalmStoredConsent; created: boolean } {
  if (typeof userId !== "string" || userId.length === 0) {
    throw new Error("Signed-in user id is required.");
  }
  const existing = findActiveConsent(store, userId);
  if (existing) return { record: existing, created: false };
  const record = sanitizeStoredConsent({
    id: randomUUID(),
    userId,
    policyVersion: CELEPALM_CONSENT_POLICY_VERSION,
    acceptedAt: now.toISOString(),
    withdrawnAt: null,
  });
  if (!record) throw new Error("Consent record failed validation.");
  store.write([...store.read(), record]);
  return { record, created: true };
}

/** Sets withdrawnAt on every active row for this user. A second call changes nothing. */
export function withdrawCelePalmConsent(
  store: CelePalmConsentStore,
  userId: string,
  now: Date = new Date()
): { changed: boolean; record: CelePalmStoredConsent | null } {
  if (typeof userId !== "string" || userId.length === 0) {
    throw new Error("Signed-in user id is required.");
  }
  const records = store.read();
  const withdrawnAt = now.toISOString();
  let changed = false;
  let latest: CelePalmStoredConsent | null = null;
  const next = records.map((row) => {
    if (row.userId !== userId || row.withdrawnAt !== null) return row;
    changed = true;
    const updated = sanitizeStoredConsent({ ...row, withdrawnAt });
    if (!updated) throw new Error("Withdrawn consent record failed validation.");
    latest = updated;
    return updated;
  });
  if (!changed) return { changed: false, record: null };
  store.write(next);
  return { changed: true, record: latest };
}
