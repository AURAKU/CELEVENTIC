#!/usr/bin/env node
/**
 * Provision the isolated ticket PostgreSQL schema onto celeventic_pg_test.
 * Refuses production, host 5432, and CeleWallet ledger databases.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";

const FORBIDDEN_MARKERS = [
  "celewallet_sandbox",
  "celewallet_dev",
  "production",
  "celeventic-production",
  "hetzner",
];

function parsePgUrl(raw) {
  const parsed = new URL(raw.replace(/^postgresql:/i, "http:").replace(/^postgres:/i, "http:"));
  return {
    host: parsed.hostname,
    port: parsed.port || "5432",
    user: decodeURIComponent(parsed.username),
    database: decodeURIComponent(parsed.pathname.replace(/^\//, "")).split("/")[0] || "",
  };
}

function assertDisposable(raw) {
  if (!raw || !raw.trim()) {
    throw new Error("CELEVENTIC_PG_TEST_URL is required for disposable ticket PostgreSQL provisioning");
  }
  const lowered = raw.toLowerCase();
  for (const marker of FORBIDDEN_MARKERS) {
    if (lowered.includes(marker)) {
      throw new Error(`Refusing ticket PostgreSQL URL that looks protected (${marker})`);
    }
  }
  const parsed = parsePgUrl(raw);
  if (parsed.port === "5432") throw new Error("Refusing ticket PostgreSQL on host port 5432");
  if (parsed.host !== "127.0.0.1" && parsed.host !== "localhost") {
    throw new Error(`Refusing ticket PostgreSQL host ${parsed.host}`);
  }
  if (parsed.user !== "celewallet_ci") {
    throw new Error(`Refusing ticket PostgreSQL user ${parsed.user}`);
  }
  if (!/^celeventic_pg_test([A-Za-z0-9_]*)$/.test(parsed.database)) {
    throw new Error(`Refusing ticket PostgreSQL database ${parsed.database}`);
  }
  return parsed;
}

const root = process.cwd();
const url = String(process.env.CELEVENTIC_PG_TEST_URL || "").trim();
const parsed = assertDisposable(url);

if (!existsSync(join(root, "node_modules", ".prisma", "tickets-pg"))) {
  execFileSync("npx", ["prisma", "generate", "--schema=prisma/tickets-pg/schema.prisma"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CELEVENTIC_PG_TEST_URL: url },
  });
}

execFileSync(
  "npx",
  [
    "prisma",
    "db",
    "execute",
    "--schema=prisma/tickets-pg/schema.prisma",
    "--file=prisma/tickets-pg/migrations/0001_ticket_concurrency.sql",
  ],
  {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CELEVENTIC_PG_TEST_URL: url },
  }
);

const { PrismaClient } = await import("../node_modules/.prisma/tickets-pg/index.js");
const client = new PrismaClient({ datasources: { db: { url } } });
const rows = await client.$queryRaw`SELECT version() AS version, current_database() AS database, current_user AS user`;
await client.$disconnect();
const ready = rows[0];
if (!/PostgreSQL 16/i.test(String(ready.version || ""))) {
  throw new Error(`Disposable ticket database is not PostgreSQL 16: ${ready.version}`);
}
if (ready.database !== parsed.database) {
  throw new Error(`Connected database ${ready.database} != ${parsed.database}`);
}
console.log(
  JSON.stringify(
    {
      ok: true,
      host: parsed.host,
      port: parsed.port,
      database: ready.database,
      user: ready.user,
      version: ready.version,
      migration: "0001_ticket_concurrency.sql",
    },
    null,
    2
  )
);
