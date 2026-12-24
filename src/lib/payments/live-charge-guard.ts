import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { CANONICAL_PUBLIC_HOST, CANONICAL_PUBLIC_ORIGIN } from "@/lib/app-url";

/**
 * Authoritative live merchant book after the sqlite cutover.
 * Copies, backups, previews, and any other sqlite file are not this identity.
 */
export const DEFAULT_PRODUCTION_SQLITE_PATH =
  "/home/celeadmin/apps/celeventic-production/prisma/production.db";

/** Canonical production listen port. Preview :3000 and isolated :3020 are not this runtime. */
export const PRODUCTION_LISTEN_PORT = "3001";

const NON_PRODUCTION_APP_ENVS = new Set([
  "preview",
  "integration",
  "development",
  "test",
  "sandbox",
]);

/**
 * Decides whether this process may open a live card, mobile-money, or bank checkout.
 *
 * Every refusal class is evaluated independently. Setting
 * CELEVENTIC_PAYMENT_ENV=production or NODE_ENV=production does not skip sqlite
 * identity, canonical origin, trusted runtime, localhost, or automated-test
 * checks. Naming a copied database production.db cannot authorize checkout.
 * CELEVENTIC_ALLOW_LIVE_PAYMENTS never opens a charge.
 */
export function livePaymentNetworkRefusal(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): string | null {
  if (env.NODE_TEST_CONTEXT || env.VITEST) {
    return "Automated tests cannot open a live payment.";
  }

  const paymentEnv = (env.CELEVENTIC_PAYMENT_ENV ?? "").trim().toLowerCase();
  if (paymentEnv === "test" || paymentEnv === "integration" || paymentEnv === "sandbox") {
    return `Payment environment ${paymentEnv} cannot open a live payment.`;
  }

  const appEnv = (env.CELEVENTIC_APP_ENV ?? "").trim().toLowerCase();
  if (NON_PRODUCTION_APP_ENVS.has(appEnv)) {
    return `App environment ${appEnv} cannot open a live payment.`;
  }

  if (appUrlLooksLocal(env)) {
    return "A local app URL cannot open a live payment.";
  }

  const database = (env.DATABASE_URL ?? "").trim();
  const sqliteIdentity = inspectSqliteIdentity(database, env);
  if (sqliteIdentity.kind === "copy") {
    return "This database is a local copy. Live provider checkout is refused.";
  }
  if (sqliteIdentity.kind === "unapproved") {
    return "This SQLite database is not the approved production book. Live provider checkout is refused.";
  }

  if (env.CELEVENTIC_ALLOW_LIVE_PAYMENTS === "1") {
    return "CELEVENTIC_ALLOW_LIVE_PAYMENTS does not open a live payment. Set CELEVENTIC_PAYMENT_ENV=production on the production host.";
  }

  if (paymentEnv !== "production") {
    return "Live provider checkout requires CELEVENTIC_PAYMENT_ENV=production on the authorized production runtime.";
  }

  if ((env.NODE_ENV ?? "").trim() !== "production") {
    return "Live provider checkout requires NODE_ENV=production on the authorized production runtime.";
  }

  if (!originsAreCanonicalProduction(env)) {
    return "Live provider checkout requires the canonical production origin https://www.celeventic.com.";
  }

  if (!isTrustedProductionRuntime(env)) {
    return "Live provider checkout requires the authorized production runtime on port 3001.";
  }

  if (database.startsWith("file:")) {
    const declared = (env.CELEVENTIC_PRODUCTION_DATABASE_PATH ?? "").trim();
    if (!declared || path.resolve(declared) !== approvedProductionSqlitePath(env)) {
      return "Live provider checkout requires trusted production database configuration.";
    }
  }

  if (database.startsWith("postgres")) return null;
  if (sqliteIdentity.kind === "approved") return null;
  return "Live provider checkout requires the approved production database.";
}

export function approvedProductionSqlitePath(
  _env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): string {
  return path.resolve(DEFAULT_PRODUCTION_SQLITE_PATH);
}

export function resolveSqliteFilePath(databaseUrl: string, cwd: string = process.cwd()): string | null {
  if (!databaseUrl.startsWith("file:")) return null;
  let filePath: string;
  try {
    if (databaseUrl.startsWith("file://")) {
      filePath = new URL(databaseUrl).pathname;
    } else {
      filePath = databaseUrl.slice("file:".length).split("?")[0];
    }
  } catch {
    filePath = databaseUrl.slice("file:".length).split("?")[0];
  }
  if (!filePath) return null;
  const resolved = path.resolve(cwd, filePath);
  try {
    if (fs.existsSync(resolved)) return fs.realpathSync.native(resolved);
  } catch {
    /* use resolved path when the file is not yet present */
  }
  return resolved;
}

export function inspectSqliteIdentity(
  databaseUrl: string,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env,
  cwd: string = process.cwd()
): { kind: "not_sqlite" | "approved" | "copy" | "unapproved" } {
  if (!databaseUrl.startsWith("file:")) return { kind: "not_sqlite" };
  if (isEphemeralSqliteUrl(databaseUrl)) return { kind: "copy" };
  const resolved = resolveSqliteFilePath(databaseUrl, cwd);
  if (!resolved) return { kind: "copy" };
  if (pathLooksLikeCopiedSqlite(resolved)) return { kind: "copy" };
  if (path.basename(resolved) !== "production.db") return { kind: "copy" };
  const declared = (env.CELEVENTIC_PRODUCTION_DATABASE_PATH ?? "").trim();
  const approved = approvedProductionSqlitePath(env);
  if (!declared || path.resolve(declared) !== approved) return { kind: "unapproved" };
  if (resolved !== approved) return { kind: "unapproved" };
  return { kind: "approved" };
}

export function isEphemeralSqliteUrl(database: string): boolean {
  if (!database) return false;
  if (database.includes("integration-test.db")) return true;
  if (/\/tmp\/[^/?]+\.db/.test(database)) return true;
  if (database.includes(":memory:")) return true;
  return false;
}

export function isLiveProductionSqliteUrl(
  database: string,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  return inspectSqliteIdentity(database, env).kind === "approved";
}

export function isLocalCopySqliteUrl(
  database: string,
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  const identity = inspectSqliteIdentity(database, env);
  return identity.kind === "copy" || identity.kind === "unapproved";
}

export function sanitizeLiveChargeRefusal(reason: string): string {
  return reason
    .replace(/file:[^\s]+/gi, "file:[redacted]")
    .replace(/\/home\/[^\s]+/g, "[path]")
    .replace(/sk_(?:live|test)_[a-z0-9]+/gi, "[secret]")
    .slice(0, 240);
}

export function liveChargeCorrelationId(): string {
  return `paycorr_${randomBytes(8).toString("hex")}`;
}

export function isTrustedProductionRuntime(
  env: NodeJS.ProcessEnv | Record<string, string | undefined> = process.env
): boolean {
  return (env.PORT ?? "").trim() === PRODUCTION_LISTEN_PORT;
}

function appUrlLooksLocal(env: NodeJS.ProcessEnv | Record<string, string | undefined>): boolean {
  const appUrl = `${env.NEXTAUTH_URL ?? ""} ${env.NEXT_PUBLIC_APP_URL ?? ""}`;
  return appUrl.includes("127.0.0.1") || appUrl.includes("localhost");
}

function originsAreCanonicalProduction(
  env: NodeJS.ProcessEnv | Record<string, string | undefined>
): boolean {
  return isCanonicalOrigin(env.NEXTAUTH_URL) && isCanonicalOrigin(env.NEXT_PUBLIC_APP_URL);
}

function isCanonicalOrigin(value: string | undefined): boolean {
  if (!value?.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return (
      parsed.protocol === "https:" &&
      parsed.hostname === CANONICAL_PUBLIC_HOST &&
      `${parsed.protocol}//${parsed.hostname}` === CANONICAL_PUBLIC_ORIGIN
    );
  } catch {
    return false;
  }
}

function pathLooksLikeCopiedSqlite(resolved: string): boolean {
  const lower = resolved.toLowerCase();
  if (lower.includes("/tmp/") || lower.startsWith("/tmp/")) return true;
  if (/\/celeventic-integration(?:-[^/]+)?\//i.test(resolved)) return true;
  return /(?:backup|copy|bak|preview|snapshot|restore|worktree|payments-preview)/i.test(resolved);
}
