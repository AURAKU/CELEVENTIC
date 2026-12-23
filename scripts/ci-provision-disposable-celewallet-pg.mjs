#!/usr/bin/env node
/**
 * Provision the existing CeleWallet PostgreSQL schema onto a disposable CI database.
 * Reuses prisma/celewallet-pg migrations. Refuses sandbox, production, and host 5432.
 */
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { parseCliArgs, resolveCandidateWorkspace } from "./ci-workspace.mjs";

const FORBIDDEN_MARKERS = [
  "celewallet_sandbox",
  "celewallet_dev",
  "production",
  "celeventic-production",
  "hetzner",
];
const DISPOSABLE_DB = /^(celewallet_ci([A-Za-z0-9_]*)?|celewallet_restore_verify_[A-Za-z0-9_]+)$/;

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
    throw new Error("CELEWALLET_DATABASE_URL is required for disposable CeleWallet CI provisioning");
  }
  const lowered = raw.toLowerCase();
  for (const marker of FORBIDDEN_MARKERS) {
    if (lowered.includes(marker)) {
      throw new Error(`Refusing CeleWallet PostgreSQL URL that looks protected (${marker})`);
    }
  }
  const parsed = parsePgUrl(raw);
  if (parsed.port === "5432") throw new Error("Refusing CeleWallet PostgreSQL on host port 5432");
  if (parsed.host !== "127.0.0.1" && parsed.host !== "localhost") {
    throw new Error(`Refusing CeleWallet PostgreSQL host ${parsed.host}`);
  }
  if (parsed.user !== "celewallet_ci") {
    throw new Error(`Refusing CeleWallet PostgreSQL user ${parsed.user}`);
  }
  if (!DISPOSABLE_DB.test(parsed.database)) {
    throw new Error(`Refusing CeleWallet PostgreSQL database ${parsed.database}`);
  }
  return parsed;
}

async function waitForReady(url, attempts = 30) {
  const { PrismaClient } = await import("../node_modules/.prisma/celewallet-pg/index.js");
  let last = null;
  for (let i = 0; i < attempts; i += 1) {
    const client = new PrismaClient({ datasources: { db: { url } } });
    try {
      const rows = await client.$queryRaw`SELECT version() AS version, current_database() AS database, current_user AS user`;
      await client.$disconnect();
      return rows[0];
    } catch (error) {
      last = error;
      await client.$disconnect().catch(() => {});
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
  throw new Error(
    `Disposable CeleWallet PostgreSQL was not ready: ${last instanceof Error ? last.message : String(last)}`
  );
}

const args = parseCliArgs();
const root = resolveCandidateWorkspace(args.workspace);
const url = String(args.url || process.env.CELEWALLET_DATABASE_URL || "").trim();
const parsed = assertDisposable(url);

if (!existsSync(join(root, "node_modules", ".prisma", "celewallet-pg"))) {
  execFileSync("npx", ["prisma", "generate", "--schema=prisma/celewallet-pg/schema.prisma"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, CELEWALLET_DATABASE_URL: url },
  });
}

const ready = await waitForReady(url);
if (!/PostgreSQL 16/i.test(String(ready.version || ""))) {
  throw new Error(`Disposable CeleWallet database is not PostgreSQL 16: ${ready.version}`);
}
if (ready.database !== parsed.database) {
  throw new Error(`Connected database ${ready.database} != ${parsed.database}`);
}

for (const file of [
  "prisma/celewallet-pg/migrations/0001_celewallet_double_entry_ledger.sql",
  "prisma/celewallet-pg/migrations/0002_authorization_binding.sql",
]) {
  execFileSync(
    "npx",
    ["prisma", "db", "execute", "--schema=prisma/celewallet-pg/schema.prisma", `--file=${file}`],
    {
      cwd: root,
      stdio: "inherit",
      env: { ...process.env, CELEWALLET_DATABASE_URL: url },
    }
  );
}

const verified = await waitForReady(url, 5);
console.log(
  JSON.stringify(
    {
      ok: true,
      host: parsed.host,
      port: parsed.port,
      database: verified.database,
      user: verified.user,
      version: verified.version,
      migrations: [
        "0001_celewallet_double_entry_ledger.sql",
        "0002_authorization_binding.sql",
      ],
    },
    null,
    2
  )
);
