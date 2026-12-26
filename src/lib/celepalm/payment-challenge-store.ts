import { createHash, randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { CELEPALM_TERMINAL_PAYMENT_POLICY } from "@/lib/celepalm/terminal-payment";

export type CelePalmPaymentChallengePurpose =
  | "CELEPAY_PALM_INTENT"
  | "TERMINAL_PALM_INTENT";

export type CelePalmPaymentChallenge = {
  id: string;
  userId: string;
  merchantRef: string;
  terminalId: string;
  transactionRef: string;
  amountMinor: number;
  currency: string;
  purpose: CelePalmPaymentChallengePurpose;
  expiresAt: string;
  consumedAt: string | null;
  createdAt: string;
  /** Binding fingerprint for replay/substitution checks */
  bindingHash: string;
};

export interface CelePalmPaymentChallengeStore {
  read(): CelePalmPaymentChallenge[];
  write(rows: readonly CelePalmPaymentChallenge[]): void;
}

function defaultFile(): string {
  return path.join(process.cwd(), "data", "celepalm-payment-challenges.json");
}

function bindingHash(input: {
  userId: string;
  merchantRef: string;
  terminalId: string;
  transactionRef: string;
  amountMinor: number;
  currency: string;
  purpose: string;
}): string {
  const payload = [
    input.userId,
    input.merchantRef,
    input.terminalId,
    input.transactionRef,
    String(input.amountMinor),
    input.currency,
    input.purpose,
  ].join("|");
  return createBindingDigest(payload);
}

function createBindingDigest(payload: string): string {
  return createHash("sha256").update(payload, "utf8").digest("hex");
}

function sanitize(row: unknown): CelePalmPaymentChallenge | null {
  if (!row || typeof row !== "object" || Array.isArray(row)) return null;
  const o = row as Record<string, unknown>;
  if (typeof o.id !== "string" || !o.id) return null;
  if (typeof o.userId !== "string" || !o.userId) return null;
  if (typeof o.transactionRef !== "string" || !o.transactionRef) return null;
  const amountMinor = typeof o.amountMinor === "number" ? Math.floor(o.amountMinor) : NaN;
  if (!Number.isFinite(amountMinor) || amountMinor < 0) return null;
  const currency = typeof o.currency === "string" ? o.currency.slice(0, 8) : "GHS";
  const purpose =
    o.purpose === "CELEPAY_PALM_INTENT" || o.purpose === "TERMINAL_PALM_INTENT"
      ? o.purpose
      : "CELEPAY_PALM_INTENT";
  return {
    id: o.id,
    userId: o.userId,
    merchantRef: typeof o.merchantRef === "string" ? o.merchantRef : "",
    terminalId: typeof o.terminalId === "string" ? o.terminalId : "",
    transactionRef: o.transactionRef,
    amountMinor,
    currency,
    purpose,
    expiresAt: typeof o.expiresAt === "string" ? o.expiresAt : new Date().toISOString(),
    consumedAt: typeof o.consumedAt === "string" ? o.consumedAt : o.consumedAt === null ? null : null,
    createdAt: typeof o.createdAt === "string" ? o.createdAt : new Date().toISOString(),
    bindingHash: typeof o.bindingHash === "string" ? o.bindingHash : "",
  };
}

let cached: CelePalmPaymentChallengeStore | null = null;

export function getCelePalmPaymentChallengeStore(): CelePalmPaymentChallengeStore {
  if (cached) return cached;
  const filePath = process.env.CELEPALM_PAYMENT_CHALLENGES_FILE || defaultFile();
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
        if (!next) throw new Error("Invalid payment challenge row.");
        return next;
      });
      const tmp = `${filePath}.${process.pid}.tmp`;
      writeFileSync(tmp, `${JSON.stringify(clean, null, 2)}\n`, "utf8");
      renameSync(tmp, filePath);
    },
  };
  return cached;
}

export function createMemoryPaymentChallengeStore(seed: readonly unknown[] = []): CelePalmPaymentChallengeStore {
  let records = seed.flatMap((row) => {
    const clean = sanitize(row);
    return clean ? [clean] : [];
  });
  return {
    read: () => records.map((r) => ({ ...r })),
    write: (next) => {
      records = next.map((row) => {
        const clean = sanitize(row);
        if (!clean) throw new Error("Invalid payment challenge row.");
        return clean;
      });
    },
  };
}

export function issuePaymentChallenge(input: {
  store: CelePalmPaymentChallengeStore;
  userId: string;
  merchantRef: string;
  terminalId: string;
  transactionRef: string;
  amountMinor: number;
  currency: string;
  purpose?: CelePalmPaymentChallengePurpose;
  ttlMs?: number;
}): CelePalmPaymentChallenge {
  if (!CELEPALM_TERMINAL_PAYMENT_POLICY.biometricPaymentAuthorizationEnabled) {
    // Challenges may be issued for architecture rehearsal; settlement stays disabled.
  }
  const purpose = input.purpose ?? "CELEPAY_PALM_INTENT";
  const ttl = input.ttlMs ?? 2 * 60 * 1000;
  const createdAt = new Date().toISOString();
  const challenge: CelePalmPaymentChallenge = {
    id: `pch-${randomUUID()}`,
    userId: input.userId,
    merchantRef: input.merchantRef.slice(0, 120),
    terminalId: input.terminalId.slice(0, 120),
    transactionRef: input.transactionRef.slice(0, 120),
    amountMinor: input.amountMinor,
    currency: input.currency.slice(0, 8) || "GHS",
    purpose,
    expiresAt: new Date(Date.now() + ttl).toISOString(),
    consumedAt: null,
    createdAt,
    bindingHash: bindingHash({
      userId: input.userId,
      merchantRef: input.merchantRef,
      terminalId: input.terminalId,
      transactionRef: input.transactionRef,
      amountMinor: input.amountMinor,
      currency: input.currency,
      purpose,
    }),
  };
  input.store.write([...input.store.read(), challenge]);
  return challenge;
}

export type PaymentChallengeConsumeResult =
  | { ok: true; challenge: CelePalmPaymentChallenge }
  | { ok: false; reason: string };

export function consumePaymentChallenge(input: {
  store: CelePalmPaymentChallengeStore;
  challengeId: string;
  userId: string;
  merchantRef: string;
  terminalId: string;
  transactionRef: string;
  amountMinor: number;
  currency: string;
}): PaymentChallengeConsumeResult {
  const row = input.store.read().find((c) => c.id === input.challengeId);
  if (!row || row.userId !== input.userId) return { ok: false, reason: "CHALLENGE_NOT_FOUND" };
  if (row.consumedAt) return { ok: false, reason: "CHALLENGE_ALREADY_USED" };
  if (new Date(row.expiresAt).getTime() <= Date.now()) return { ok: false, reason: "CHALLENGE_EXPIRED" };
  const expected = bindingHash({
    userId: input.userId,
    merchantRef: input.merchantRef,
    terminalId: input.terminalId,
    transactionRef: input.transactionRef,
    amountMinor: input.amountMinor,
    currency: input.currency,
    purpose: row.purpose,
  });
  if (row.bindingHash !== expected) return { ok: false, reason: "CHALLENGE_BINDING_MISMATCH" };
  const iso = new Date().toISOString();
  const consumed = { ...row, consumedAt: iso };
  const next = input.store.read().map((c) => (c.id === row.id ? consumed : c));
  input.store.write(next);
  return { ok: true, challenge: consumed };
}