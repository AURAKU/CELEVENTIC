import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import {
  MEMORY_BOOK_ACCESS_MODES,
  MEMORY_BOOK_AUDIENCES,
  type MemoryBookAccessDecision,
  type MemoryBookAccessMode,
  type MemoryBookAccessPolicy,
  type MemoryBookAccessPurpose,
  type MemoryBookAudience,
  type MemoryBookEntitlements,
  type MemoryBookStatus,
  MemoryBookError,
  isMemoryBookAccessMode,
} from "./contract";

const EMPTY_ENTITLEMENTS: MemoryBookEntitlements = {
  pageAllowance: null,
  storageBytes: null,
  hostingPeriodDays: null,
};

const PRICE_KEYS = new Set([
  "price",
  "prices",
  "amount",
  "fee",
  "fees",
  "currency",
  "currencyamount",
  "unitprice",
  "cost",
]);

export function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

const SCRYPT_KEYLEN = 32;
const SCRYPT_PREFIX = "scrypt$";

function encodeScryptPassword(password: string): { salt: string; passwordHash: string } {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, SCRYPT_KEYLEN).toString("hex");
  return { salt, passwordHash: `${SCRYPT_PREFIX}${salt}$${derived}` };
}

/** Previous publication rows stored sha256(salt + ":" + password) as hex. */
function legacySha256Password(password: string, salt: string): string {
  return createHash("sha256").update(`${salt}:${password}`, "utf8").digest("hex");
}

function sameBytes(left: Buffer, right: Buffer): boolean {
  if (left.length !== right.length) return false;
  return timingSafeEqual(left, right);
}

function verifyScryptPassword(password: string, encoded: string): boolean {
  const parts = encoded.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = parts[1];
  const hash = parts[2];
  if (!salt || !hash || !/^[0-9a-f]+$/i.test(hash)) return false;
  let actual: Buffer;
  try {
    actual = scryptSync(password, salt, SCRYPT_KEYLEN);
  } catch {
    return false;
  }
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected);
}

function isLegacySha256(policy: MemoryBookAccessPolicy): boolean {
  return Boolean(
    policy.passwordSalt && policy.passwordHash && /^[0-9a-f]{64}$/i.test(policy.passwordHash)
  );
}

export function passwordMatches(policy: MemoryBookAccessPolicy, password: string): boolean {
  const stored = policy.passwordHash;
  if (!stored || !password) return false;
  if (stored.startsWith(SCRYPT_PREFIX)) return verifyScryptPassword(password, stored);
  if (isLegacySha256(policy) && policy.passwordSalt) {
    return sameBytes(Buffer.from(stored), Buffer.from(legacySha256Password(password, policy.passwordSalt)));
  }
  if (/^[0-9a-f]{64}$/i.test(stored)) return false;
  return sameBytes(Buffer.from(stored), Buffer.from(password));
}

/**
 * After a legacy secret checks out, return the same policy with a scrypt hash.
 * Already-scrypt rows and failed checks return null so the caller does not write.
 */
export function upgradedPublicationPassword(
  policy: MemoryBookAccessPolicy,
  password: string
): MemoryBookAccessPolicy | null {
  if (!password || !policy.passwordHash || policy.passwordHash.startsWith(SCRYPT_PREFIX)) return null;
  if (!passwordMatches(policy, password)) return null;
  const next = encodeScryptPassword(password);
  return { ...policy, passwordSalt: next.salt, passwordHash: next.passwordHash };
}

function optionalIso(value: unknown): string | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new MemoryBookError("Access dates must be valid timestamps", { status: 422, code: "POLICY_INVALID" });
  }
  return date.toISOString();
}

function optionalAllowance(value: unknown, label: string, strict: boolean): number | null {
  if (value == null || value === "") return null;
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1) {
    if (!strict) return null;
    throw new MemoryBookError(`${label} must be a positive whole number`, {
      status: 422,
      code: "ENTITLEMENT_INVALID",
    });
  }
  return value;
}

export function normalizeEntitlements(value: unknown, strict = true): MemoryBookEntitlements {
  const raw = asRecord(value);
  return {
    pageAllowance: optionalAllowance(raw.pageAllowance, "Page allowance", strict),
    storageBytes: optionalAllowance(raw.storageBytes, "Storage allowance", strict),
    hostingPeriodDays: optionalAllowance(raw.hostingPeriodDays, "Hosting period", strict),
  };
}

/** Package feature JSON may carry allowances. Prices and fees are ignored. */
export function readPackageMemoryEntitlements(features: unknown): MemoryBookEntitlements {
  const root = asRecord(features);
  const block = asRecord(root.memoryBook ?? root.memory_book);
  return normalizeEntitlements(block, false);
}

export function mergeEntitlements(
  base: MemoryBookEntitlements,
  ...patches: Array<MemoryBookEntitlements | null | undefined>
): MemoryBookEntitlements {
  const next: MemoryBookEntitlements = { ...base };
  for (const patch of patches) {
    if (!patch) continue;
    if (patch.pageAllowance != null) next.pageAllowance = patch.pageAllowance;
    if (patch.storageBytes != null) next.storageBytes = patch.storageBytes;
    if (patch.hostingPeriodDays != null) next.hostingPeriodDays = patch.hostingPeriodDays;
  }
  return next;
}

function parseAudience(value: unknown): MemoryBookAudience | null {
  if (typeof value !== "string") return null;
  return (MEMORY_BOOK_AUDIENCES as readonly string[]).includes(value) ? (value as MemoryBookAudience) : null;
}

function normalizeAccessMode(value: unknown, fallback: MemoryBookAccessMode): MemoryBookAccessMode {
  const mode = String(value ?? "");
  if (!mode) return fallback;
  // Founder-acceptance seeds stored the public reader as `public_link`.
  if (mode === "public_link" || mode === "PUBLIC_LINK") return "PUBLIC";
  return isMemoryBookAccessMode(mode) ? (mode as MemoryBookAccessMode) : fallback;
}

export function readAccessPolicy(value: unknown): MemoryBookAccessPolicy {
  const raw = asRecord(value);
  const mode = normalizeAccessMode(raw.mode, "FAMILY");
  return {
    mode,
    audience: parseAudience(raw.audience),
    availableFrom: typeof raw.availableFrom === "string" ? raw.availableFrom : null,
    availableUntil: typeof raw.availableUntil === "string" ? raw.availableUntil : null,
    serviceEndsAt: typeof raw.serviceEndsAt === "string" ? raw.serviceEndsAt : null,
    timeZone: typeof raw.timeZone === "string" ? raw.timeZone : null,
    passwordSalt: typeof raw.passwordSalt === "string" ? raw.passwordSalt : null,
    passwordHash: typeof raw.passwordHash === "string" ? raw.passwordHash : null,
    entitlements: normalizeEntitlements(raw.entitlements, false),
  };
}

export function writeAccessPolicy(current: unknown, patch: unknown): MemoryBookAccessPolicy {
  const previous = readAccessPolicy(current);
  const raw = asRecord(patch);
  const mode = normalizeAccessMode(raw.mode, previous.mode);
  let passwordSalt = previous.passwordSalt;
  let passwordHash = previous.passwordHash;
  if (typeof raw.password === "string" && raw.password.length > 0) {
    const next = encodeScryptPassword(raw.password);
    passwordSalt = next.salt;
    passwordHash = next.passwordHash;
  }
  for (const key of Object.keys(raw)) {
    if (PRICE_KEYS.has(key.toLowerCase())) {
      throw new MemoryBookError("Memory book policy does not store prices", { status: 422, code: "PRICE_REJECTED" });
    }
  }
  const entitlements = mergeEntitlements(
    previous.entitlements,
    raw.entitlements == null ? null : normalizeEntitlements(raw.entitlements, true)
  );
  if (mode === "PASSWORD" && !passwordHash) {
    throw new MemoryBookError("Password is required for a password-protected memory book", {
      status: 422,
      code: "PASSWORD_REQUIRED",
    });
  }
  return {
    mode,
    audience: raw.audience === undefined ? previous.audience : parseAudience(raw.audience),
    availableFrom: raw.availableFrom === undefined ? previous.availableFrom : optionalIso(raw.availableFrom),
    availableUntil: raw.availableUntil === undefined ? previous.availableUntil : optionalIso(raw.availableUntil),
    serviceEndsAt: raw.serviceEndsAt === undefined ? previous.serviceEndsAt : optionalIso(raw.serviceEndsAt),
    timeZone: raw.timeZone === undefined ? previous.timeZone : typeof raw.timeZone === "string" ? raw.timeZone : null,
    passwordSalt,
    passwordHash,
    entitlements,
  };
}

export function initialAccessPolicy(patch: unknown, entitlements: MemoryBookEntitlements): MemoryBookAccessPolicy {
  const raw = asRecord(patch);
  return writeAccessPolicy(
    {
      mode: raw.mode ?? "FAMILY",
      audience: raw.audience ?? null,
      entitlements,
    },
    { ...raw, entitlements }
  );
}

export function resolvedAudience(policy: MemoryBookAccessPolicy): MemoryBookAudience {
  if (policy.mode === "PUBLIC") return "PUBLIC";
  if (policy.mode === "FAMILY") return "FAMILY";
  if (policy.mode === "PASSWORD") return "PASSWORD";
  if (policy.mode === "ADMISSION") return "ADMISSION";
  return policy.audience ?? "PUBLIC";
}

export function publicAccessView(policy: MemoryBookAccessPolicy) {
  const audience = resolvedAudience(policy);
  return {
    mode: policy.mode,
    audience,
    hasPassword: Boolean(policy.passwordHash),
    availableFrom: policy.availableFrom,
    availableUntil: policy.availableUntil,
    serviceEndsAt: policy.serviceEndsAt,
    timeZone: policy.timeZone,
    entitlements: { ...policy.entitlements },
  };
}

export function assertPageAllowance(pageCount: number, policy: MemoryBookAccessPolicy): void {
  const allowance = policy.entitlements.pageAllowance;
  if (allowance == null) return;
  if (pageCount > allowance) {
    throw new MemoryBookError("Page allowance exceeded", { status: 422, code: "PAGE_ALLOWANCE" });
  }
}

export function assertStorageAllowance(usedBytes: number, addBytes: number, policy: MemoryBookAccessPolicy): void {
  const limit = policy.entitlements.storageBytes;
  if (limit == null) return;
  if (!Number.isInteger(addBytes) || addBytes < 0) {
    throw new MemoryBookError("Storage allowance requires a byte size for each file", {
      status: 422,
      code: "STORAGE_UNSIZED",
    });
  }
  if (usedBytes + addBytes > limit) {
    throw new MemoryBookError("Storage allowance exceeded", { status: 422, code: "STORAGE_ALLOWANCE" });
  }
}

export function calendarDay(date: Date, timeZone: string | null): string {
  const zone = safeZone(timeZone);
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value ?? "0000";
  const month = parts.find((part) => part.type === "month")?.value ?? "01";
  const day = parts.find((part) => part.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

function safeZone(timeZone: string | null): string {
  if (!timeZone) return "UTC";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone }).format(new Date());
    return timeZone;
  } catch {
    return "UTC";
  }
}

export type AccessFacts = {
  policy: MemoryBookAccessPolicy;
  status: MemoryBookStatus;
  publishedAt: Date | null;
  eventStartsAt: Date;
  eventEndsAt: Date | null;
  viewer: {
    isEditor: boolean;
    isFamily: boolean;
    isAdmitted: boolean;
    isAuthenticated: boolean;
  };
  password?: string | null;
  now?: Date;
  purpose: MemoryBookAccessPurpose;
};

function decision(
  partial: Omit<MemoryBookAccessDecision, "purpose" | "requiresRegistration" | "requiresAdmission" | "public"> & {
    audience: MemoryBookAudience;
    purpose: MemoryBookAccessPurpose;
  }
): MemoryBookAccessDecision {
  const audience = partial.audience;
  return {
    allowed: partial.allowed,
    reason: partial.reason,
    code: partial.code,
    purpose: partial.purpose,
    requiresRegistration: audience === "FAMILY" || audience === "ADMISSION" || audience === "PRIVATE",
    requiresAdmission: audience === "ADMISSION",
    public: audience === "PUBLIC",
  };
}

/**
 * Server-side gate for book JSON, media keys, and downloads.
 * PUBLIC never requires registration or admission. Drafts stay private until publish.
 */
export function evaluateMemoryBookAccess(facts: AccessFacts): MemoryBookAccessDecision {
  const audience = resolvedAudience(facts.policy);
  const purpose = facts.purpose;
  const now = facts.now ?? new Date();

  if (facts.viewer.isEditor) {
    return decision({
      allowed: true,
      reason: "Access granted",
      code: "ALLOWED",
      audience,
      purpose,
    });
  }

  if (facts.status === "ARCHIVED") {
    return decision({
      allowed: false,
      reason: "This memory book is archived",
      code: "ARCHIVED",
      audience,
      purpose,
    });
  }

  if (facts.status !== "PUBLISHED") {
    return decision({
      allowed: false,
      reason: "This memory book is not published",
      code: "NOT_PUBLISHED",
      audience,
      purpose,
    });
  }

  const hostingDays = facts.policy.entitlements.hostingPeriodDays;
  if (facts.publishedAt && hostingDays != null) {
    const ends = facts.publishedAt.getTime() + hostingDays * 24 * 60 * 60 * 1000;
    if (now.getTime() >= ends) {
      return decision({
        allowed: false,
        reason: "The hosting period for this memory book has ended",
        code: "HOSTING_ENDED",
        audience,
        purpose,
      });
    }
  }

  const timing = evaluateTiming(facts.policy, facts.eventStartsAt, facts.eventEndsAt, now);
  if (!timing.allowed) {
    return decision({
      allowed: false,
      reason: timing.reason,
      code: timing.code,
      audience,
      purpose,
    });
  }

  if (audience === "PUBLIC") {
    return decision({ allowed: true, reason: "Access granted", code: "ALLOWED", audience, purpose });
  }

  if (audience === "PASSWORD") {
    if (!facts.password || !passwordMatches(facts.policy, facts.password)) {
      return decision({
        allowed: false,
        reason: "Password required",
        code: "PASSWORD",
        audience,
        purpose,
      });
    }
    return decision({ allowed: true, reason: "Access granted", code: "ALLOWED", audience, purpose });
  }

  if (audience === "FAMILY") {
    if (!facts.viewer.isAuthenticated || !facts.viewer.isFamily) {
      return decision({
        allowed: false,
        reason: "Family authorization required",
        code: "FAMILY",
        audience,
        purpose,
      });
    }
    return decision({ allowed: true, reason: "Access granted", code: "ALLOWED", audience, purpose });
  }

  if (audience === "ADMISSION") {
    if (!facts.viewer.isAuthenticated || !facts.viewer.isAdmitted) {
      return decision({
        allowed: false,
        reason: "Admission required",
        code: "ADMISSION",
        audience,
        purpose,
      });
    }
    return decision({ allowed: true, reason: "Access granted", code: "ALLOWED", audience, purpose });
  }

  if (!facts.viewer.isAuthenticated || !facts.viewer.isFamily) {
    return decision({
      allowed: false,
      reason: "This memory book is private",
      code: "PRIVATE",
      audience,
      purpose,
    });
  }
  return decision({ allowed: true, reason: "Access granted", code: "ALLOWED", audience, purpose });
}

function evaluateTiming(
  policy: MemoryBookAccessPolicy,
  eventStartsAt: Date,
  eventEndsAt: Date | null,
  now: Date
): { allowed: boolean; reason: string; code: string } {
  if (policy.mode === "SCHEDULED") {
    if (!policy.availableFrom) {
      return { allowed: false, reason: "A schedule has not been set", code: "SCHEDULED" };
    }
    const from = new Date(policy.availableFrom);
    if (now < from) return { allowed: false, reason: "This memory book is not available yet", code: "SCHEDULED" };
    if (policy.availableUntil && now > new Date(policy.availableUntil)) {
      return { allowed: false, reason: "This memory book is no longer available", code: "SCHEDULED" };
    }
  }

  if (policy.mode === "FUNERAL_DAY") {
    if (calendarDay(now, policy.timeZone) !== calendarDay(eventStartsAt, policy.timeZone)) {
      return { allowed: false, reason: "This memory book is available on the funeral day", code: "FUNERAL_DAY" };
    }
  }

  if (policy.mode === "POST_SERVICE") {
    const serviceEnd = policy.serviceEndsAt ? new Date(policy.serviceEndsAt) : eventEndsAt;
    if (!serviceEnd || Number.isNaN(serviceEnd.getTime())) {
      return { allowed: false, reason: "The service end time is not set", code: "POST_SERVICE" };
    }
    if (now < serviceEnd) {
      return { allowed: false, reason: "This memory book opens after the service", code: "POST_SERVICE" };
    }
  }

  if (policy.mode === "POST_EVENT") {
    if (!eventEndsAt) {
      return { allowed: false, reason: "The event end time is not set", code: "POST_EVENT" };
    }
    if (now < eventEndsAt) {
      return { allowed: false, reason: "This memory book opens after the event", code: "POST_EVENT" };
    }
  }

  return { allowed: true, reason: "Access granted", code: "ALLOWED" };
}

export const ACCESS_MODE_LIST = MEMORY_BOOK_ACCESS_MODES;
