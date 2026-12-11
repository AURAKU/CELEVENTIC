/**
 * Safely ensure ecosystem_outbox_events exists on the configured SQLite DATABASE_URL.
 * Does NOT reset databases. Applies only the outbox CREATE from phase1 foundations
 * when the table is missing (local schema drift recovery).
 */
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";

function resolveSqlitePath(url: string): string | null {
  if (!url.startsWith("file:")) return null;
  let p = url.replace(/^file:/, "").split("?")[0];
  if (p.startsWith("./") || (!p.startsWith("/") && !p.match(/^[A-Za-z]:/))) {
    // Prisma resolves relative to schema dir (prisma/)
    p = path.resolve(process.cwd(), "prisma", p.replace(/^\.\//, ""));
  }
  return p;
}

const url = process.env.DATABASE_URL?.trim() || "file:./dev.db";
const dbPath = resolveSqlitePath(url);
if (!dbPath) {
  console.error("Only SQLite file: URLs are supported by this helper");
  process.exit(1);
}

const exists = fs.existsSync(dbPath);
console.log(`DB: ${dbPath} (exists=${exists})`);
if (!exists) {
  console.error("Database file missing — create via normal app bootstrap, do not invent prod data");
  process.exit(1);
}

const tables = execFileSync("sqlite3", [dbPath, "SELECT name FROM sqlite_master WHERE name='ecosystem_outbox_events';"], {
  encoding: "utf8",
}).trim();

if (tables === "ecosystem_outbox_events") {
  console.log("ecosystem_outbox_events already present");
  process.exit(0);
}

const sqlPath = path.join(
  process.cwd(),
  "prisma/migrations/20261204180000_ecosystem_phase1_foundations/migration.sql"
);
const full = fs.readFileSync(sqlPath, "utf8");
// Extract only outbox table + indexes (first statements until next CREATE TABLE after outbox indexes)
const start = full.indexOf('CREATE TABLE "ecosystem_outbox_events"');
if (start < 0) {
  console.error("Could not locate outbox CREATE in phase1 migration");
  process.exit(1);
}
const nextTable = full.indexOf("CREATE TABLE", start + 10);
const chunk = full.slice(start, nextTable > 0 ? nextTable : undefined);
console.log("Applying outbox DDL only…");
execFileSync("sqlite3", [dbPath], { input: chunk });
console.log("Outbox table ensured");
