/**
 * Fail-closed CeleWallet PostgreSQL URL checks for CI and isolated tests.
 * Local sandbox defaults stay in pg-pool; this module refuses production,
 * host 5432, and the long-lived celewallet_sandbox ledger.
 */

export type ParsedCeleWalletPgUrl = {
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
  raw: string;
};

const DISPOSABLE_DB = /^(celewallet_ci([A-Za-z0-9_]*)?|celewallet_restore_verify_[A-Za-z0-9_]+)$/;
const FORBIDDEN_MARKERS = [
  "celewallet_sandbox",
  "celewallet_dev",
  "production",
  "celeventic-production",
  "hetzner",
];

export function requiresDisposableCeleWalletPg(): boolean {
  return (
    process.env.GITHUB_ACTIONS === "true" ||
    process.env.CELEVENTIC_CI_REQUIRE_DISPOSABLE_PG === "1"
  );
}

export function parseCeleWalletPgUrl(raw: string): ParsedCeleWalletPgUrl {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("CELEWALLET_DATABASE_URL is empty");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed.replace(/^postgresql:/i, "http:").replace(/^postgres:/i, "http:"));
  } catch {
    throw new Error("CELEWALLET_DATABASE_URL is not a valid PostgreSQL URL");
  }
  const database = decodeURIComponent(parsed.pathname.replace(/^\//, "")).split("/")[0] || "";
  return {
    host: parsed.hostname,
    port: parsed.port || "5432",
    user: decodeURIComponent(parsed.username),
    password: decodeURIComponent(parsed.password),
    database,
    raw: trimmed,
  };
}

export function assertDisposableCeleWalletPgUrl(raw: string): ParsedCeleWalletPgUrl {
  const parsed = parseCeleWalletPgUrl(raw);
  const lowered = raw.toLowerCase();
  for (const marker of FORBIDDEN_MARKERS) {
    if (lowered.includes(marker)) {
      throw new Error(
        `Refusing CeleWallet PostgreSQL URL that looks protected (${marker}). CI must use a disposable celewallet_ci database.`
      );
    }
  }
  if (parsed.port === "5432") {
    throw new Error("Refusing CeleWallet PostgreSQL on host port 5432");
  }
  if (parsed.host !== "127.0.0.1" && parsed.host !== "localhost") {
    throw new Error(`Refusing CeleWallet PostgreSQL host ${parsed.host}; CI requires loopback`);
  }
  if (parsed.user !== "celewallet_ci") {
    throw new Error(`Refusing CeleWallet PostgreSQL user ${parsed.user}; CI requires celewallet_ci`);
  }
  if (!DISPOSABLE_DB.test(parsed.database)) {
    throw new Error(
      `Refusing CeleWallet PostgreSQL database ${parsed.database}; CI requires celewallet_ci or a restore-verify database`
    );
  }
  return parsed;
}

export function withCeleWalletDatabaseName(raw: string, database: string): string {
  const parsed = new URL(raw.replace(/^postgresql:/i, "http:").replace(/^postgres:/i, "http:"));
  parsed.pathname = `/${database}`;
  const protocol = raw.toLowerCase().startsWith("postgres://") ? "postgres:" : "postgresql:";
  return `${protocol}//${parsed.username}${parsed.password ? `:${parsed.password}` : ""}@${parsed.host}${parsed.pathname}${parsed.search}`;
}

export function requireCeleWalletTestDatabaseUrl(
  fallbackSandboxUrl = "postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=30"
): string {
  const explicit = process.env.CELEWALLET_DATABASE_URL?.trim();
  if (requiresDisposableCeleWalletPg()) {
    if (!explicit) {
      throw new Error(
        "CELEWALLET_DATABASE_URL is required for disposable PostgreSQL CI tests and was not set"
      );
    }
    assertDisposableCeleWalletPgUrl(explicit);
    return explicit;
  }
  return explicit || fallbackSandboxUrl;
}
