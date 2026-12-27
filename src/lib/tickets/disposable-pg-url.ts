/**
 * Fail-closed ticket PostgreSQL URL checks for isolated concurrency tests.
 * The product Prisma schema remains SQLite. These checks refuse production,
 * host 5432, CeleWallet ledgers, and any non-loopback host.
 */

export type ParsedTicketPgUrl = {
  host: string;
  port: string;
  user: string;
  password: string;
  database: string;
  raw: string;
};

const DISPOSABLE_DB = /^celeventic_pg_test([A-Za-z0-9_]*)$/;
const FORBIDDEN_MARKERS = [
  "celewallet_sandbox",
  "celewallet_dev",
  "production",
  "celeventic-production",
  "hetzner",
];

export function parseTicketPgUrl(raw: string): ParsedTicketPgUrl {
  const trimmed = raw.trim();
  if (!trimmed) {
    throw new Error("CELEVENTIC_PG_TEST_URL is empty");
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed.replace(/^postgresql:/i, "http:").replace(/^postgres:/i, "http:"));
  } catch {
    throw new Error("CELEVENTIC_PG_TEST_URL is not a valid PostgreSQL URL");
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

export function assertDisposableTicketPgUrl(raw: string): ParsedTicketPgUrl {
  const parsed = parseTicketPgUrl(raw);
  const lowered = raw.toLowerCase();
  for (const marker of FORBIDDEN_MARKERS) {
    if (lowered.includes(marker)) {
      throw new Error(
        `Refusing ticket PostgreSQL URL that looks protected (${marker}). Isolated tests must use celeventic_pg_test.`
      );
    }
  }
  if (parsed.port === "5432") {
    throw new Error("Refusing ticket PostgreSQL on host port 5432");
  }
  if (parsed.host !== "127.0.0.1" && parsed.host !== "localhost") {
    throw new Error(`Refusing ticket PostgreSQL host ${parsed.host}; isolated tests require loopback`);
  }
  if (parsed.user !== "celewallet_ci") {
    throw new Error(`Refusing ticket PostgreSQL user ${parsed.user}; isolated tests require celewallet_ci`);
  }
  if (!DISPOSABLE_DB.test(parsed.database)) {
    throw new Error(
      `Refusing ticket PostgreSQL database ${parsed.database}; isolated tests require celeventic_pg_test`
    );
  }
  return parsed;
}

export function requireTicketTestDatabaseUrl(): string {
  const explicit = process.env.CELEVENTIC_PG_TEST_URL?.trim();
  if (!explicit) {
    throw new Error("CELEVENTIC_PG_TEST_URL is required for isolated ticket PostgreSQL tests");
  }
  assertDisposableTicketPgUrl(explicit);
  return explicit;
}
