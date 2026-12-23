#!/usr/bin/env node
/**
 * P0 SUPER_ADMIN password recovery writer.
 *
 * Reads the replacement password from stdin only. Never from argv, env, files,
 * or process title. Prints only sanitized status fields. Never prints passwords,
 * emails, hashes, or tokens.
 *
 * Live recovery requires:
 *   argv includes AUTHORIZE_ADMIN_PASSWORD_RECOVERY
 *   argv includes --apply
 *
 * --self-test writes a throwaway SQLite file and never opens production.db.
 * --isolated-copy <path> updates a lab copy only; refuses the live production path.
 *
 * Backup VACUUM + PRAGMA integrity_check must equal ok before any password UPDATE.
 * sessionInvalidatedAt / updatedAt / audit createdAt are Unix milliseconds (integer),
 * matching production DATETIME storage so Gate A Prisma Date.getTime() honors them.
 * Passwords whose UTF-8 byte length exceeds bcrypt's 72-byte limit are refused.
 */
import { DatabaseSync } from "node:sqlite";
import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, realpathSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const require = createRequire(import.meta.url);

const AUTHORIZE = "AUTHORIZE_ADMIN_PASSWORD_RECOVERY";
const ADMIN_ID = "cmrhu1d9g0000lan2wpp6n6cp";
const ADMIN_ROLE = "SUPER_ADMIN";
const BCRYPT_ROUNDS = 12;
const PASSWORD_MIN = 8;
const BCRYPT_MAX_BYTES = 72;
const LIVE_DB = "/home/celeadmin/apps/celeventic-production/prisma/production.db";

function fail(reason) {
  process.stdout.write(`status=REFUSED\nreason=${reason}\n`);
  process.exit(2);
}

function sha256(value) {
  return createHash("sha256").update(String(value ?? ""), "utf8").digest("hex");
}

function stampMs() {
  return Date.now();
}

function backupStamp() {
  return new Date().toISOString().replace(/[:.]/g, "");
}

async function readStdinPassword() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString("utf8");
}

function hashSnapshot(db) {
  const rows = db.prepare("SELECT id, passwordHash FROM users ORDER BY id").all();
  return rows.map((row) => `${row.id}:${sha256(row.passwordHash)}`);
}

function passwordPolicyReason(password) {
  if (!password || password.length < PASSWORD_MIN) return "PASSWORD_POLICY";
  if (Buffer.byteLength(password, "utf8") > BCRYPT_MAX_BYTES) return "PASSWORD_BCRYPT_LIMIT";
  if (password.includes("\n") || password.includes("\r") || password.includes("\0")) {
    return "PASSWORD_POLICY";
  }
  return null;
}

function pragmaIntegrityOk(path) {
  try {
    const db = new DatabaseSync(path, { readOnly: true });
    try {
      const rows = db.prepare("PRAGMA integrity_check;").all();
      if (rows.length !== 1) return false;
      return Object.values(rows[0])[0] === "ok";
    } finally {
      db.close();
    }
  } catch {
    return false;
  }
}

function samePath(a, b) {
  try {
    return realpathSync(a) === realpathSync(b);
  } catch {
    return false;
  }
}

function createSelfTestDb(path) {
  const db = new DatabaseSync(path);
  db.exec(`
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT,
      passwordHash TEXT,
      name TEXT,
      role TEXT,
      status TEXT,
      lastLoginAt INTEGER,
      sessionInvalidatedAt INTEGER,
      createdAt INTEGER,
      updatedAt INTEGER
    );
    CREATE TABLE sessions (
      id TEXT PRIMARY KEY,
      sessionToken TEXT,
      userId TEXT,
      expires INTEGER
    );
    CREATE TABLE audit_logs (
      id TEXT PRIMARY KEY,
      userId TEXT,
      action TEXT NOT NULL,
      entity TEXT,
      entityId TEXT,
      details TEXT,
      ipAddress TEXT,
      userAgent TEXT,
      createdAt INTEGER NOT NULL
    );
  `);
  const stamp = 1783863110500;
  db.prepare(
    `INSERT INTO users (id, email, passwordHash, name, role, status, lastLoginAt, sessionInvalidatedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)`
  ).run(ADMIN_ID, "admin-self-test@invalid.local", "$2b$12$placeholderhashnotarealvalue000000000000000000000u", "Super Admin", ADMIN_ROLE, "ACTIVE", stamp, stamp, stamp);
  db.prepare(
    `INSERT INTO users (id, email, passwordHash, name, role, status, lastLoginAt, sessionInvalidatedAt, createdAt, updatedAt)
     VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)`
  ).run("customer-self-test-id", "customer-self-test@invalid.local", "$2b$12$customercustomercustomercustomercustomercustomerxx", "Customer", "ORGANIZER", "ACTIVE", stamp, stamp);
  db.prepare(`INSERT INTO sessions (id, sessionToken, userId, expires) VALUES (?, ?, ?, ?)`).run(
    "sess-admin",
    "token-admin",
    ADMIN_ID,
    4102444800000
  );
  db.close();
}

const args = process.argv.slice(2);
const authorized = args.includes(AUTHORIZE);
const apply = args.includes("--apply");
const selfTest = args.includes("--self-test");
const isolatedIdx = args.indexOf("--isolated-copy");
const isolatedPath = isolatedIdx >= 0 ? args[isolatedIdx + 1] : "";
const isolated = isolatedIdx >= 0;

if (isolated && (!isolatedPath || isolatedPath.startsWith("--"))) fail("INVALID_FLAGS");
if (selfTest && apply) fail("INVALID_FLAGS");
if (selfTest && isolated) fail("INVALID_FLAGS");
if (isolated && apply) fail("INVALID_FLAGS");
if (!selfTest && !isolated && (!authorized || !apply)) fail("AUTHORIZATION_REQUIRED");
if ((selfTest || isolated) && !authorized) fail("AUTHORIZATION_REQUIRED");

let bcrypt;
try {
  bcrypt = require("bcryptjs");
} catch {
  fail("BCRYPT_UNAVAILABLE");
}

const password = await readStdinPassword();
const policy = passwordPolicyReason(password);
if (policy) fail(policy);

let dbPath = LIVE_DB;
let backupPath = "";
const lab = process.env.CELEVENTIC_P0_RECOVERY_LAB || "";
if (selfTest) {
  const dir = join(tmpdir(), `p0-admin-recovery-selftest-${randomBytes(6).toString("hex")}`);
  mkdirSync(dir, { mode: 0o700 });
  dbPath = join(dir, "self-test.db");
  createSelfTestDb(dbPath);
} else if (isolated) {
  if (!existsSync(isolatedPath)) fail("DATABASE_MISSING");
  if (existsSync(LIVE_DB) && samePath(isolatedPath, LIVE_DB)) fail("LIVE_PATH_FORBIDDEN");
  if (!lab) fail("LAB_MISSING");
  dbPath = realpathSync(isolatedPath);
  backupPath = join(lab, `isolated-pre-admin-recovery-${backupStamp()}.db`);
} else {
  if (!existsSync(LIVE_DB)) fail("DATABASE_MISSING");
  if (!lab) fail("LAB_MISSING");
  backupPath = join(lab, `production-pre-admin-recovery-${backupStamp()}.db`);
}

const hash = await bcrypt.hash(password, BCRYPT_ROUNDS);
if (!hash.startsWith("$2") || !hash.includes(`$${BCRYPT_ROUNDS}$`)) fail("HASH_REJECTED");
const matches = await bcrypt.compare(password, hash);
if (!matches) fail("HASH_REJECTED");

if (!selfTest) {
  try {
    const live = new DatabaseSync(dbPath, { readOnly: true });
    try {
      live.exec(`VACUUM INTO '${backupPath.replace(/'/g, "''")}'`);
    } finally {
      live.close();
    }
  } catch {
    fail("BACKUP_FAILED");
  }
  if (!existsSync(backupPath) || !pragmaIntegrityOk(backupPath)) fail("BACKUP_INTEGRITY");
  if (!pragmaIntegrityOk(dbPath)) fail("DATABASE_INTEGRITY");
}

const db = new DatabaseSync(dbPath);
db.exec("BEGIN IMMEDIATE");
try {
  const admin = db.prepare(
    "SELECT id, role, status, passwordHash FROM users WHERE id = ?"
  ).get(ADMIN_ID);
  if (!admin) {
    db.exec("ROLLBACK");
    fail("ADMIN_NOT_FOUND");
  }
  if (admin.role !== ADMIN_ROLE) {
    db.exec("ROLLBACK");
    fail("ROLE_MISMATCH");
  }
  if (admin.status === "SUSPENDED") {
    db.exec("ROLLBACK");
    fail("ACCOUNT_SUSPENDED");
  }

  const before = hashSnapshot(db);
  const stamp = stampMs();
  const updated = db.prepare(
    `UPDATE users
     SET passwordHash = ?, sessionInvalidatedAt = ?, updatedAt = ?
     WHERE id = ? AND role = ?`
  ).run(hash, stamp, stamp, ADMIN_ID, ADMIN_ROLE);
  if (updated.changes !== 1) {
    db.exec("ROLLBACK");
    fail("UPDATE_REJECTED");
  }

  const preserved = db.prepare(
    "SELECT id, role, status, typeof(sessionInvalidatedAt) AS invalidatedType FROM users WHERE id = ?"
  ).get(ADMIN_ID);
  if (!preserved || preserved.id !== ADMIN_ID || preserved.role !== ADMIN_ROLE || preserved.status !== admin.status) {
    db.exec("ROLLBACK");
    fail("PRESERVATION_FAILED");
  }
  if (preserved.invalidatedType !== "integer") {
    db.exec("ROLLBACK");
    fail("TIMESTAMP_INCOMPATIBLE");
  }

  const sessionsDeleted = db.prepare("DELETE FROM sessions WHERE userId = ?").run(ADMIN_ID).changes;
  const auditId = randomUUID();
  db.prepare(
    `INSERT INTO audit_logs (id, userId, action, entity, entityId, details, ipAddress, userAgent, createdAt)
     VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?)`
  ).run(
    auditId,
    ADMIN_ID,
    "UPDATE",
    "user",
    ADMIN_ID,
    JSON.stringify({
      action: "p0_admin_password_recovery",
      source: "founder_authorized_terminal",
      algorithm: "bcrypt",
      rounds: BCRYPT_ROUNDS,
      sessionsDeleted,
    }),
    stamp
  );
  const audit = db.prepare(
    `SELECT action, entity, entityId, typeof(createdAt) AS createdType,
            json_extract(details, '$.action') AS detailAction
     FROM audit_logs WHERE id = ?`
  ).get(auditId);
  if (!audit || audit.action !== "UPDATE" || audit.entity !== "user" || audit.entityId !== ADMIN_ID) {
    db.exec("ROLLBACK");
    fail("AUDIT_REJECTED");
  }
  if (audit.detailAction !== "p0_admin_password_recovery" || audit.createdType !== "integer") {
    db.exec("ROLLBACK");
    fail("AUDIT_REJECTED");
  }

  const after = hashSnapshot(db);
  const beforeMap = new Map(before.map((row) => row.split(":")).map(([id, digest]) => [id, digest]));
  const afterMap = new Map(after.map((row) => row.split(":")).map(([id, digest]) => [id, digest]));
  if (afterMap.get(ADMIN_ID) === beforeMap.get(ADMIN_ID)) {
    db.exec("ROLLBACK");
    fail("HASH_UNCHANGED");
  }
  for (const [id, digest] of beforeMap) {
    if (id === ADMIN_ID) continue;
    if (afterMap.get(id) !== digest) {
      db.exec("ROLLBACK");
      fail("CUSTOMER_HASH_DRIFT");
    }
  }

  db.exec("COMMIT");
  process.stdout.write("status=RECOVERED\n");
  process.stdout.write(`userId=${ADMIN_ID}\n`);
  process.stdout.write(`role=${ADMIN_ROLE}\n`);
  process.stdout.write("identityPreserved=YES\n");
  process.stdout.write("otherHashesUnchanged=YES\n");
  process.stdout.write("adminHashChanged=YES\n");
  process.stdout.write(`sessionsDeleted=${sessionsDeleted}\n`);
  process.stdout.write(`auditId=${auditId}\n`);
  process.stdout.write("algorithm=bcrypt\n");
  process.stdout.write(`rounds=${BCRYPT_ROUNDS}\n`);
  process.stdout.write("timestampStorage=integer_ms\n");
  process.stdout.write("productionRestart=NONE\n");
  process.stdout.write("gateB=CLOSED\n");
  if (backupPath) {
    process.stdout.write(`backup=${backupPath}\n`);
    process.stdout.write("backupIntegrity=ok\n");
  }
  if (selfTest) process.stdout.write("mode=SELF_TEST\n");
  if (isolated) process.stdout.write("mode=ISOLATED_COPY\n");
} catch (error) {
  try {
    db.exec("ROLLBACK");
  } catch {
    /* ignore */
  }
  fail("DATABASE_ERROR");
} finally {
  db.close();
  if (selfTest) {
    try {
      unlinkSync(dbPath);
    } catch {
      /* ignore */
    }
  }
}
