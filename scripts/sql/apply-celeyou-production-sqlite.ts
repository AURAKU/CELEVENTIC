#!/usr/bin/env tsx
/**
 * Duplicate-safe additive tables & indexes for CeleYou Production Hub on SQLite.
 * Never overwrites production.db. Never drops columns or tables.
 *
 * Usage:
 *   npx tsx scripts/sql/apply-celeyou-production-sqlite.ts prisma/celeyou-production-dev.db
 */
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const dbPath = path.resolve(
  process.argv[2] ||
    (process.env.DATABASE_URL || "").replace(/^file:/, "") ||
    "prisma/celeyou-production-dev.db"
);

if (!fs.existsSync(dbPath)) {
  console.error(`[celeyou-production-sqlite] missing database: ${dbPath}`);
  process.exit(1);
}

const migrationPath = path.resolve(
  process.cwd(),
  "prisma/migrations/20261203180000_celeyou_production_hub/migration.sql"
);

const rawSql = fs.readFileSync(migrationPath, "utf8");
const idempotentSql = rawSql
  .replace(/CREATE TABLE "/g, 'CREATE TABLE IF NOT EXISTS "')
  .replace(/CREATE UNIQUE INDEX "/g, 'CREATE UNIQUE INDEX IF NOT EXISTS "')
  .replace(/CREATE INDEX "/g, 'CREATE INDEX IF NOT EXISTS "');

execFileSync("sqlite3", [dbPath], {
  input: idempotentSql,
  stdio: ["pipe", "pipe", "pipe"],
});

const integrity = execFileSync("sqlite3", [dbPath, "PRAGMA integrity_check;"], {
  encoding: "utf8",
}).trim();
if (integrity !== "ok") {
  console.error(`[celeyou-production-sqlite] integrity check failed: ${integrity}`);
  process.exit(1);
}

console.log(`[celeyou-production-sqlite] applied cleanly to ${dbPath}`);
