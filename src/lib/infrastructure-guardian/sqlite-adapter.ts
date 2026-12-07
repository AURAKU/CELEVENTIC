/**
 * SQLite adapter for the guardian, built on the sqlite3 CLI that the deploy
 * scripts already require. Invoked through execFileSync with an argument
 * vector (no shell) and `-init /dev/null` so a user ~/.sqliterc cannot change
 * output modes. Source databases are opened `-readonly` for every inspection
 * and backup. Paths are refused when the sqlite3 dot-command parser could not
 * quote them unambiguously.
 */
import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { SqliteGenerationStamp } from "./generation";
import type { DatabaseFilePermissions, OpenHandleProbeMethod, OpenHandleProbeResult } from "./quiescence";

const SQLITE_BIN = "sqlite3";
const BASE_ARGS = ["-init", "/dev/null", "-batch", "-bail", "-noheader", "-list"] as const;
const DEFAULT_TIMEOUT_MS = 10 * 60 * 1000;
const UNSAFE_DOT_COMMAND_PATH = /['"\\\u0000-\u001f\u007f]/;
const SQL_IDENTIFIER = /^[A-Za-z_][A-Za-z0-9_]*$/;

export function assertDotCommandSafePath(p: string): void {
  if (!path.isAbsolute(p)) throw new Error(`sqlite path must be absolute: ${p}`);
  if (UNSAFE_DOT_COMMAND_PATH.test(p)) {
    throw new Error(`refusing path with quote, backslash, or control characters: ${JSON.stringify(p)}`);
  }
}

function quoteForDotCommand(p: string): string {
  assertDotCommandSafePath(p);
  return `'${p}'`;
}

interface RunOptions {
  readonly: boolean;
  /** When false (default) the database file must already exist, so sqlite3 never creates one by accident. */
  allowCreate?: boolean;
}

export function runSqlite(dbPath: string, commands: string[], options: RunOptions): string {
  assertDotCommandSafePath(dbPath);
  if (!options.allowCreate && !fs.existsSync(dbPath)) {
    throw new Error(`database does not exist: ${dbPath}`);
  }
  const args = [...BASE_ARGS, ...(options.readonly ? ["-readonly"] : []), dbPath, ...commands];
  try {
    return execFileSync(SQLITE_BIN, args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "pipe"],
      timeout: DEFAULT_TIMEOUT_MS,
      maxBuffer: 64 * 1024 * 1024,
    });
  } catch (error) {
    const failure = error as { stderr?: string | Buffer; message: string };
    const detail = String(failure.stderr ?? "").trim() || failure.message;
    throw new Error(`sqlite3 ${commands.join(" ; ")} failed on ${dbPath}: ${detail}`);
  }
}

function lines(output: string): string[] {
  return output.split("\n").map((l) => l.trim()).filter((l) => l.length > 0);
}

export function sqliteCliVersion(): string {
  const out = execFileSync(SQLITE_BIN, ["--version"], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
  const version = out.trim().split(/\s+/)[0] ?? "";
  if (!/^\d+\.\d+\.\d+/.test(version)) throw new Error(`unexpected sqlite3 --version output: ${out.trim()}`);
  return version;
}

function parseCount(raw: string | undefined, label: string): number {
  if (raw === undefined || !/^\d+$/.test(raw)) throw new Error(`unexpected ${label} value: ${String(raw)}`);
  return Number(raw);
}

export function observeSqliteFile(dbPath: string): SqliteGenerationStamp["file"] {
  const main = fs.statSync(dbPath);
  const walPath = `${dbPath}-wal`;
  const walBytes = fs.existsSync(walPath) ? fs.statSync(walPath).size : null;
  return { bytes: main.size, mtimeMs: main.mtimeMs, walBytes };
}

export function captureGenerationStamp(dbPath: string, now: () => Date = () => new Date()): SqliteGenerationStamp {
  const out = lines(
    runSqlite(
      dbPath,
      [
        "PRAGMA data_version;",
        "PRAGMA schema_version;",
        "PRAGMA user_version;",
        "PRAGMA page_count;",
        "PRAGMA page_size;",
        "PRAGMA freelist_count;",
        "PRAGMA journal_mode;",
        ".sha3sum --schema --sha3-256",
      ],
      { readonly: true }
    )
  );
  if (out.length !== 8) throw new Error(`unexpected generation stamp output (${out.length} lines) for ${dbPath}`);
  const [dataVersion, schemaVersion, userVersion, pageCount, pageSize, freelistCount, journalMode, hash] = out;
  if (!/^[0-9a-f]{64}$/.test(hash ?? "")) throw new Error(`unexpected .sha3sum output for ${dbPath}`);
  return {
    capturedAt: now().toISOString(),
    dataVersion: parseCount(dataVersion, "data_version"),
    schemaVersion: parseCount(schemaVersion, "schema_version"),
    userVersion: parseCount(userVersion, "user_version"),
    pageCount: parseCount(pageCount, "page_count"),
    pageSize: parseCount(pageSize, "page_size"),
    freelistCount: parseCount(freelistCount, "freelist_count"),
    journalMode: String(journalMode).toLowerCase(),
    contentSha3_256: String(hash),
    file: observeSqliteFile(dbPath),
  };
}

export function integrityCheck(dbPath: string): string[] {
  return lines(runSqlite(dbPath, ["PRAGMA integrity_check;"], { readonly: true }));
}

export function foreignKeyViolationCount(dbPath: string): number {
  return lines(runSqlite(dbPath, ["PRAGMA foreign_key_check;"], { readonly: true })).length;
}

/** Counts only tables that exist; names are validated identifiers, never interpolated raw. */
export function criticalTableCounts(
  dbPath: string,
  requested: readonly string[]
): { counts: Record<string, number>; absent: string[] } {
  for (const table of requested) {
    if (!SQL_IDENTIFIER.test(table)) throw new Error(`invalid critical table name: ${table}`);
  }
  const existing = new Set(
    lines(runSqlite(dbPath, ["SELECT name FROM sqlite_master WHERE type='table';"], { readonly: true }))
  );
  const present = requested.filter((t) => existing.has(t));
  const absent = requested.filter((t) => !existing.has(t));
  const counts: Record<string, number> = {};
  if (present.length > 0) {
    const out = lines(runSqlite(dbPath, present.map((t) => `SELECT COUNT(*) FROM "${t}";`), { readonly: true }));
    if (out.length !== present.length) throw new Error(`unexpected critical table count output for ${dbPath}`);
    present.forEach((table, i) => {
      counts[table] = parseCount(out[i], `COUNT(${table})`);
    });
  }
  return { counts, absent };
}

/** SQLite backup API from a read-only source connection. Never overwrites an existing file. */
export function backupDatabase(sourcePath: string, destinationPath: string): void {
  if (fs.existsSync(destinationPath)) throw new Error(`backup destination already exists: ${destinationPath}`);
  runSqlite(sourcePath, [`.backup ${quoteForDotCommand(destinationPath)}`], { readonly: true });
  if (!fs.existsSync(destinationPath)) throw new Error(`sqlite3 .backup produced no file at ${destinationPath}`);
}

/**
 * Converts a freshly written backup to rollback-journal mode so the artifact is
 * one self-contained file whose checksum is stable and which opens read-only
 * without -wal/-shm companions. Only header bytes change; content does not.
 */
export function normalizeBackupJournalMode(artifactPath: string): void {
  const out = lines(runSqlite(artifactPath, ["PRAGMA journal_mode=DELETE;"], { readonly: false }));
  if (out[0] !== "delete") throw new Error(`could not switch backup artifact to DELETE journal mode: ${out.join(" ")}`);
  const wal = `${artifactPath}-wal`;
  const shm = `${artifactPath}-shm`;
  if (fs.existsSync(wal)) {
    if (fs.statSync(wal).size > 0) throw new Error(`backup artifact still has a non-empty -wal: ${wal}`);
    fs.rmSync(wal);
  }
  if (fs.existsSync(shm)) fs.rmSync(shm);
}

/** Restores `backupPath` into `targetPath` through the SQLite backup API (WAL-aware, unlike cp). */
export function restoreDatabase(targetPath: string, backupPath: string, options: { allowCreate: boolean }): void {
  runSqlite(targetPath, [`.restore ${quoteForDotCommand(backupPath)}`], {
    readonly: false,
    allowCreate: options.allowCreate,
  });
}

export function sha256File(filePath: string): { sha256: string; bytes: number } {
  const hash = crypto.createHash("sha256");
  const fd = fs.openSync(filePath, "r");
  const buffer = Buffer.allocUnsafe(1024 * 1024);
  let bytes = 0;
  try {
    for (;;) {
      const read = fs.readSync(fd, buffer, 0, buffer.length, null);
      if (read === 0) break;
      hash.update(buffer.subarray(0, read));
      bytes += read;
    }
  } finally {
    fs.closeSync(fd);
  }
  return { sha256: hash.digest("hex"), bytes };
}

export function databaseFilePermissions(dbPath: string): DatabaseFilePermissions {
  const stats = fs.statSync(dbPath);
  return { ownerUid: stats.uid, mode: stats.mode & 0o777 };
}

const SYSTEM_BINARY_DIRS = ["/usr/sbin", "/usr/bin", "/sbin", "/bin"];

export function findExecutable(name: string, envPath: string | undefined = process.env.PATH): string | null {
  const dirs = [...(envPath ?? "").split(path.delimiter).filter(Boolean), ...SYSTEM_BINARY_DIRS];
  for (const dir of dirs) {
    const candidate = path.join(dir, name);
    try {
      fs.accessSync(candidate, fs.constants.X_OK);
      if (fs.statSync(candidate).isFile()) return candidate;
    } catch {
      continue;
    }
  }
  return null;
}

function sleepSync(ms: number): void {
  if (ms > 0) Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** lsof -t and fuser both print only PIDs on stdout; everything else goes to stderr. */
function parsePids(stdout: string): number[] {
  return stdout
    .split(/\s+/)
    .filter((token) => /^\d+$/.test(token))
    .map(Number);
}

function probeOnce(method: Exclude<OpenHandleProbeMethod, "unavailable">, binary: string, paths: string[]): number[] {
  const args = method === "lsof" ? ["-w", "-t", "--", ...paths] : paths;
  try {
    const out = execFileSync(binary, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
    return parsePids(out);
  } catch (error) {
    const failure = error as { status?: number; stdout?: string | Buffer; stderr?: string | Buffer };
    const stdout = String(failure.stdout ?? "");
    const stderr = String(failure.stderr ?? "").trim();
    if (failure.status === 1 && stdout.trim() === "" && (method === "fuser" || stderr === "")) return [];
    if (failure.status === 1 && stdout.trim() !== "") return parsePids(stdout);
    throw new Error(`${method} failed (status ${String(failure.status)}): ${stderr || "no output"}`);
  }
}

/**
 * Looks for any process holding the database, -wal or -shm open. Retries so a
 * process that is still shutting down after `pm2 stop` gets a chance to exit.
 */
export function probeOpenHandles(
  dbPath: string,
  options: { attempts: number; intervalMs: number; now?: () => Date }
): OpenHandleProbeResult {
  const now = options.now ?? (() => new Date());
  const checkedPaths = [dbPath, `${dbPath}-wal`, `${dbPath}-shm`].filter((p) => fs.existsSync(p));
  const probeUid = typeof process.getuid === "function" ? process.getuid() : null;
  const lsof = findExecutable("lsof");
  const fuser = lsof ? null : findExecutable("fuser");
  const method: OpenHandleProbeMethod = lsof ? "lsof" : fuser ? "fuser" : "unavailable";
  const binary = lsof ?? fuser;
  const base = { method, checkedPaths, probeUid };

  if (checkedPaths.length === 0 || !checkedPaths.includes(dbPath)) {
    return { ...base, attempts: 0, holderPids: [], probedAt: now().toISOString(), error: `database file does not exist: ${dbPath}` };
  }
  if (method === "unavailable" || !binary) {
    return { ...base, attempts: 0, holderPids: [], probedAt: now().toISOString(), error: null };
  }
  const attempts = Math.max(1, Math.floor(options.attempts));
  let holderPids: number[] = [];
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      holderPids = Array.from(new Set(probeOnce(method, binary, checkedPaths))).filter((pid) => pid !== process.pid);
    } catch (error) {
      return { ...base, attempts: attempt, holderPids: [], probedAt: now().toISOString(), error: (error as Error).message };
    }
    if (holderPids.length === 0) {
      return { ...base, attempts: attempt, holderPids, probedAt: now().toISOString(), error: null };
    }
    if (attempt < attempts) sleepSync(options.intervalMs);
  }
  return { ...base, attempts, holderPids: holderPids.sort((a, b) => a - b), probedAt: now().toISOString(), error: null };
}
