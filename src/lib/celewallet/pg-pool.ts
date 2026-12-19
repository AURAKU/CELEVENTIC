/**
 * Isolated PostgreSQL 16 client & transaction coordinator for CeleWallet (Phase 10.2).
 *
 * Uses the dedicated `.prisma/celewallet-pg` client generated from
 * `prisma/celewallet-pg/schema.prisma`, completely isolated from the legacy
 * SQLite database (`prisma/schema.prisma`).
 */

import { PrismaClient, Prisma } from ".prisma/celewallet-pg";
import {
  assertDisposableCeleWalletPgUrl,
  requiresDisposableCeleWalletPg,
} from "@/lib/celewallet/disposable-pg-url";

export type CwPgClient = PrismaClient;
export type CwPgTx = Prisma.TransactionClient;

export type CeleWalletErrorCode =
  | "LIVE_FINANCIAL_DISABLED"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "UNBALANCED_JOURNAL"
  | "INSUFFICIENT_FUNDS"
  | "ACCOUNT_RESTRICTED"
  | "CROSS_CURRENCY_FORBIDDEN"
  | "CROSS_ENVIRONMENT_FORBIDDEN"
  | "IDEMPOTENCY_PAYLOAD_MISMATCH"
  | "DUPLICATE_REVERSAL"
  | "INVALID_STATE_TRANSITION"
  | "PIN_NOT_SET"
  | "PIN_INVALID"
  | "PIN_LOCKED"
  | "AUTH_TOKEN_INVALID"
  | "AUTH_TOKEN_EXPIRED"
  | "AUTH_TOKEN_REPLAYED"
  | "RECIPIENT_SUBSTITUTION_BLOCKED"
  | "RISK_BLOCKED"
  | "MAKER_CHECKER_VIOLATION"
  | "DELETION_BLOCKED_FINANCIAL_RECORDS"
  | "DATABASE_UNAVAILABLE"
  | "VALIDATION_ERROR";

export class CeleWalletError extends Error {
  readonly code: CeleWalletErrorCode;
  readonly httpStatus: number;
  readonly details?: Record<string, unknown>;

  constructor(
    code: CeleWalletErrorCode,
    message: string,
    httpStatus = 400,
    details?: Record<string, unknown>
  ) {
    super(message);
    this.name = "CeleWalletError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

const DEFAULT_SANDBOX_PG_URL =
  "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30";

const globalForCwPg = globalThis as unknown as {
  __cwPgClients?: Map<string, PrismaClient>;
};

function clientRegistry(): Map<string, PrismaClient> {
  if (!globalForCwPg.__cwPgClients) {
    globalForCwPg.__cwPgClients = new Map();
  }
  return globalForCwPg.__cwPgClients;
}

export function resolveCeleWalletDatabaseUrl(overrideUrl?: string): string {
  const url = overrideUrl?.trim() || process.env.CELEWALLET_DATABASE_URL?.trim();
  if (requiresDisposableCeleWalletPg()) {
    if (!url) {
      throw new CeleWalletError(
        "DATABASE_UNAVAILABLE",
        "CELEWALLET_DATABASE_URL is required for disposable PostgreSQL CI tests.",
        503
      );
    }
    assertDisposableCeleWalletPgUrl(url);
    return url;
  }
  if (url) return url;
  if (process.env.NODE_ENV === "production") {
    throw new CeleWalletError(
      "DATABASE_UNAVAILABLE",
      "CELEWALLET_DATABASE_URL must be explicitly configured in production.",
      503
    );
  }
  return DEFAULT_SANDBOX_PG_URL;
}

export function getCeleWalletPgClient(overrideUrl?: string): PrismaClient {
  const url = resolveCeleWalletDatabaseUrl(overrideUrl);
  const reg = clientRegistry();
  let client = reg.get(url);
  if (!client) {
    client = new PrismaClient({
      datasources: { db: { url } },
    });
    reg.set(url, client);
  }
  return client;
}

export async function disconnectAllCeleWalletPgClients(): Promise<void> {
  const reg = clientRegistry();
  const tasks = [...reg.values()].map((c) => c.$disconnect().catch(() => {}));
  await Promise.all(tasks);
  reg.clear();
}

function isRetryablePgConcurrencyError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const msg = "message" in err ? String((err as { message?: unknown }).message) : "";
  const code = "code" in err ? String((err as { code?: unknown }).code) : "";
  // PostgreSQL 40P01 (deadlock_detected), 40001 (serialization_failure), Prisma P2034
  return (
    code === "P2034" ||
    msg.includes("40P01") ||
    msg.includes("40001") ||
    msg.toLowerCase().includes("deadlock detected") ||
    msg.toLowerCase().includes("could not serialize access")
  );
}

/**
 * Executes a PostgreSQL transaction with bounded retry on deadlock (40P01) or
 * serialization conflict (40001). Never retries domain/validation failures.
 */
export async function withCeleWalletTx<T>(
  fn: (tx: CwPgTx) => Promise<T>,
  options?: {
    client?: PrismaClient;
    isolationLevel?: Prisma.TransactionIsolationLevel;
    maxRetries?: number;
    timeoutMs?: number;
  }
): Promise<T> {
  const client = options?.client ?? getCeleWalletPgClient();
  const maxRetries = options?.maxRetries ?? 4;
  const isolationLevel = options?.isolationLevel ?? Prisma.TransactionIsolationLevel.ReadCommitted;
  const timeout = options?.timeoutMs ?? 15_000;

  let attempt = 0;
  while (true) {
    try {
      return await client.$transaction(fn, {
        isolationLevel,
        maxWait: 10_000,
        timeout,
      });
    } catch (error) {
      if (attempt < maxRetries && isRetryablePgConcurrencyError(error)) {
        attempt += 1;
        const backoffMs = Math.min(25 * Math.pow(2, attempt), 250);
        await new Promise((resolve) => setTimeout(resolve, backoffMs));
        continue;
      }
      throw error;
    }
  }
}

export function toBigIntMinor(value: bigint | number | string): bigint {
  if (typeof value === "bigint") return value;
  if (typeof value === "number") {
    if (!Number.isSafeInteger(value)) {
      throw new CeleWalletError(
        "VALIDATION_ERROR",
        "Floating-point or unsafe integer financial amounts are prohibited.",
        400
      );
    }
    return BigInt(value);
  }
  const trimmed = value.trim();
  if (!/^-?\d+$/.test(trimmed)) {
    throw new CeleWalletError("VALIDATION_ERROR", `Invalid integer minor amount: ${value}`, 400);
  }
  return BigInt(trimmed);
}
