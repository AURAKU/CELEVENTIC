/**
 * Isolated SQLite migration integrity check (non-destructive to prisma/dev.db).
 * Creates a temp DB, applies selected ecosystem migrations in order, verifies
 * outbox + CeleMe + CelePocket + COM-1 tables exist.
 *
 * Usage: npx tsx scripts/verify-sqlite-migration-integrity.ts
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";

const root = process.cwd();
const migrationsDir = path.join(root, "prisma", "migrations");

const REQUIRED_TABLES = [
  "ecosystem_outbox_events",
  "celeme_groups",
  "celeme_group_members",
  "celeme_thread_preferences",
  "celeme_thread_read_states",
  "celepocket_assistant_profiles",
  "celepocket_memories",
  "celepocket_tasks",
  "commerce_merchants",
  "commerce_storefronts",
  "commerce_products",
  "commerce_product_variants",
  "commerce_inventory",
  "ticket_venue_layouts",
  "ticket_venue_seats",
  "ticket_seat_holds",
  "celepocket_calendar_events",
  "celepocket_calendar_accounts",
  "commerce_saved_products",
  "commerce_wishlist_collections",
];

const MIGRATION_FOLDERS = [
  "20261204180000_ecosystem_phase1_foundations",
  "20261205160000_celeme_safety_blocks_reports",
  "20261205183000_celeme_message_attachments",
  "20261205190000_cm1_celeme_and_celepocket",
  "20261205200000_cp2_memory_cp3_tasks",
  "20261205210000_cp3_task_reminders",
  "20261205220000_com1_tix1_foundations",
  "20261205230000_celeme_thread_read_states",
  "20261205240000_com2_catalog_tix2_venues",
  "20261205250000_cp4_local_calendar",
  "20261205260000_com3_saved_products",
];

function sqlite(dbPath: string, sql: string) {
  return execFileSync("sqlite3", [dbPath], { input: sql, encoding: "utf8" });
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "cele-migrate-"));
const dbPath = path.join(tmpDir, "integrity.db");

console.log(`Isolated integrity DB: ${dbPath}`);

// Minimal base tables referenced by later FKs (users, vendors, events, tickets stubs)
sqlite(
  dbPath,
  `
CREATE TABLE users (id TEXT PRIMARY KEY, name TEXT, email TEXT, createdAt DATETIME, updatedAt DATETIME);
CREATE TABLE vendors (id TEXT PRIMARY KEY, userId TEXT, businessName TEXT, category TEXT, country TEXT, verificationStatus TEXT, status TEXT, createdAt DATETIME, updatedAt DATETIME);
CREATE TABLE events (id TEXT PRIMARY KEY, slug TEXT, title TEXT, organizerId TEXT, createdAt DATETIME, updatedAt DATETIME);
CREATE TABLE tickets (id TEXT PRIMARY KEY, eventId TEXT, type TEXT, name TEXT, price REAL, currency TEXT, quantity INTEGER, soldCount INTEGER, status TEXT, qrToken TEXT, createdAt DATETIME, updatedAt DATETIME);
CREATE TABLE user_messages (id TEXT PRIMARY KEY, senderId TEXT, recipientId TEXT, body TEXT, threadId TEXT, isRead INTEGER, createdAt DATETIME, updatedAt DATETIME);
`
);


for (const folder of MIGRATION_FOLDERS) {
  const sqlPath = path.join(migrationsDir, folder, "migration.sql");
  if (!fs.existsSync(sqlPath)) {
    console.error(`MISSING migration SQL: ${folder}`);
    process.exit(1);
  }
  const sql = fs.readFileSync(sqlPath, "utf8");
  try {
    sqlite(dbPath, sql);
    console.log(`OK  ${folder}`);
  } catch (e) {
    console.error(`FAIL ${folder}`);
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  }
}

const tables = sqlite(
  dbPath,
  "SELECT name FROM sqlite_master WHERE type='table' ORDER BY name;"
)
  .split("\n")
  .map((s) => s.trim())
  .filter(Boolean);

const missing = REQUIRED_TABLES.filter((t) => !tables.includes(t));
if (missing.length) {
  console.error("Missing required tables:", missing);
  process.exit(1);
}

// Outbox uniqueness
sqlite(
  dbPath,
  `INSERT INTO ecosystem_outbox_events (eventId, domain, eventType, channel, idempotencyKey, payloadJson, status, attempts, createdAt)
   VALUES ('evt-1','messaging','test','user:1','idem-1','{}','PENDING',0,CURRENT_TIMESTAMP);`
);
try {
  sqlite(
    dbPath,
    `INSERT INTO ecosystem_outbox_events (eventId, domain, eventType, channel, idempotencyKey, payloadJson, status, attempts, createdAt)
     VALUES ('evt-2','messaging','test','user:1','idem-1','{}','PENDING',0,CURRENT_TIMESTAMP);`
  );
  console.error("Expected unique idempotencyKey constraint to reject duplicate");
  process.exit(1);
} catch {
  console.log("OK  outbox idempotency unique constraint");
}

console.log("\nMigration integrity PASS");
console.log(`Temp DB retained at ${dbPath} (safe to delete)`);
