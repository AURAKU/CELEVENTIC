#!/usr/bin/env node
/**
 * Isolated Gate A email verifier. Reads identifier/password from env.
 * Prints only reason, userId, and role. Never prints secrets.
 *
 * Required:
 *   CELEVENTIC_P0_ISOLATED_DB   path to a read-only SQLite copy
 *   CELEVENTIC_P0_IDENTIFIER
 *   CELEVENTIC_P0_PASSWORD
 */
import { DatabaseSync } from "node:sqlite";
import { createRequire } from "node:module";
import { existsSync } from "node:fs";

const require = createRequire(import.meta.url);

function out(reason, userId = "", role = "") {
  process.stdout.write(`reason=${reason}\n`);
  if (userId) process.stdout.write(`userId=${userId}\n`);
  if (role) process.stdout.write(`role=${role}\n`);
}

const dbPath = process.env.CELEVENTIC_P0_ISOLATED_DB || "";
const identifier = process.env.CELEVENTIC_P0_IDENTIFIER ?? "";
const password = process.env.CELEVENTIC_P0_PASSWORD ?? "";

if (!dbPath || !existsSync(dbPath)) {
  out("DATABASE_ERROR");
  process.exit(2);
}
if (!identifier.trim() || !password) {
  out("MISSING_CREDENTIALS");
  process.exit(2);
}

const trimmed = identifier.trim();
if (!trimmed.includes("@")) {
  out("MISSING_CREDENTIALS");
  process.exit(2);
}

let bcrypt;
try {
  bcrypt = require("bcryptjs");
} catch {
  out("DATABASE_ERROR");
  process.exit(2);
}

const db = new DatabaseSync(dbPath, { readOnly: true });
const normalized = trimmed.toLowerCase();
const hits = db.prepare("SELECT id, role, status, passwordHash, isVerified FROM users WHERE email = ?").all(normalized);

if (hits.length === 0) {
  out("USER_NOT_FOUND");
  process.exit(1);
}
if (hits.length > 1) {
  out("AMBIGUOUS_IDENTITY");
  process.exit(1);
}

const user = hits[0];
if (user.status === "SUSPENDED") {
  out("ACCOUNT_SUSPENDED", user.id, user.role);
  process.exit(1);
}
const platformAdmin = user.role === "SUPER_ADMIN" || user.role === "ADMIN";
if (!platformAdmin && user.status === "PENDING_VERIFICATION" && !user.isVerified) {
  out("EMAIL_NOT_VERIFIED", user.id, user.role);
  process.exit(1);
}
if (!user.passwordHash) {
  out("NO_PASSWORD_HASH", user.id, user.role);
  process.exit(1);
}

const match = await bcrypt.compare(password, user.passwordHash);
if (!match) {
  out("WRONG_PASSWORD", user.id, user.role);
  process.exit(1);
}
out("OK", user.id, user.role);
