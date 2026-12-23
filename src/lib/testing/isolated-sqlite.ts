/**
 * Disposable SQLite provisioning for database-dependent tests.
 *
 * Creates a schema-compatible empty database under an allowed absolute path,
 * sets DATABASE_URL before Prisma loads, and refuses production / customer DBs.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";

const FORBIDDEN_MARKERS = [
  "production.db",
  "integration-test.db",
  "prisma/dev.db",
  "/dev.db",
  "customer",
  "celeventic-production",
] as const;

const ALLOWED_ROOTS = ["/tmp/", path.join(process.cwd(), "prisma", "ci-")] as const;

export type IsolatedSqliteProvision = {
  dbPath: string;
  databaseUrl: string;
  markPath: string;
};

function normalizeMarkPath(markPath: string): string {
  const resolved = path.resolve(markPath);
  if (!path.isAbsolute(resolved)) {
    throw new Error(`Isolated sqlite mark must be absolute: ${markPath}`);
  }
  return resolved;
}

export function assertDisposableSqlitePath(markPath: string): string {
  const resolved = normalizeMarkPath(markPath);
  const allowed = ALLOWED_ROOTS.some(
    (root) => resolved === root.slice(0, -1) || resolved.startsWith(root)
  );
  if (!allowed) {
    throw new Error(
      `Refusing disposable sqlite outside allowed roots (${ALLOWED_ROOTS.join(", ")}): ${resolved}`
    );
  }
  for (const marker of FORBIDDEN_MARKERS) {
    if (resolved.includes(marker)) {
      throw new Error(`Refusing disposable sqlite path that looks like a protected database: ${resolved}`);
    }
  }
  if (!resolved.endsWith(".db")) {
    throw new Error(`Isolated sqlite path must end with .db: ${resolved}`);
  }
  return resolved;
}

export function assertDisposableDatabaseUrl(url: string, requiredMark?: string): void {
  const value = (url ?? "").trim();
  if (!value.startsWith("file:")) {
    throw new Error("Isolated tests require a file: DATABASE_URL");
  }
  for (const marker of FORBIDDEN_MARKERS) {
    if (value.includes(marker)) {
      throw new Error(`Refusing DATABASE_URL that targets a protected database (${marker})`);
    }
  }
  if (requiredMark) {
    const mark = assertDisposableSqlitePath(requiredMark);
    if (!value.includes(mark) && !value.includes(requiredMark)) {
      throw new Error(`Refusing to run outside ${requiredMark}`);
    }
  }
}

function sqliteSidecars(dbPath: string): string[] {
  return [dbPath, `${dbPath}-wal`, `${dbPath}-shm`, `${dbPath}-journal`];
}

/** Remove only verified disposable sqlite files (never production paths). */
export function removeIsolatedSqliteFiles(markPath: string): void {
  const dbPath = assertDisposableSqlitePath(markPath);
  for (const file of sqliteSidecars(dbPath)) {
    rmSync(file, { force: true });
  }
}

function quoteSqliteDefault(rawSql: string): string {
  // Prisma's SQLite diff emits unquoted JSON literal defaults (e.g. DEFAULT {} or DEFAULT ["GHS"]).
  return rawSql.replace(
    /DEFAULT (\{[^\n,]*\}|\[[^\n]*?\])(,?)$/gm,
    (_m, literal: string, comma: string) =>
      `DEFAULT '${literal.replace(/'/g, "''")}'${comma}`
  );
}

function applySchemaFromPrisma(dbPath: string): void {
  const cwd = process.cwd();
  const schemaPath = path.join(cwd, "prisma", "schema.prisma");
  if (!existsSync(schemaPath)) {
    throw new Error(`Missing prisma schema at ${schemaPath}`);
  }

  mkdirSync(path.dirname(dbPath), { recursive: true });

  const rawSql = execFileSync(
    "npx",
    [
      "prisma",
      "migrate",
      "diff",
      "--from-empty",
      "--to-schema-datamodel",
      "prisma/schema.prisma",
      "--script",
    ],
    {
      cwd,
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
      env: process.env,
    }
  );

  execFileSync("sqlite3", [dbPath], {
    input: `PRAGMA foreign_keys=ON;\n${quoteSqliteDefault(rawSql)}`,
    stdio: ["pipe", "pipe", "pipe"],
  });
}

/**
 * Create a fresh schema-compatible sqlite file and point DATABASE_URL at it.
 * Call this before importing `@/lib/prisma` (via --import preload or a first side-effect import).
 */
export function ensureIsolatedSqliteEnv(options: {
  markPath: string;
  recreate?: boolean;
}): IsolatedSqliteProvision {
  const dbPath = assertDisposableSqlitePath(options.markPath);
  const recreate = options.recreate !== false;

  if (recreate) {
    removeIsolatedSqliteFiles(dbPath);
  }

  if (recreate || !existsSync(dbPath)) {
    applySchemaFromPrisma(dbPath);
  }

  const databaseUrl = `file:${dbPath}`;
  assertDisposableDatabaseUrl(databaseUrl, dbPath);
  process.env.DATABASE_URL = databaseUrl;

  return { dbPath, databaseUrl, markPath: dbPath };
}

/**
 * Schema-relative URL for prisma/ci.db.
 * Prisma resolves file: paths relative to the schema directory — use file:ci.db,
 * never file:./prisma/ci.db (that becomes prisma/prisma/ci.db).
 */
export function schemaRelativeCiDatabaseUrl(ciRelative = "prisma/ci.db"): string {
  const normalized = ciRelative.replace(/\\/g, "/");
  if (normalized === "prisma/ci.db" || normalized.endsWith("/prisma/ci.db")) {
    return "file:ci.db";
  }
  const base = path.basename(normalized);
  if (base === "ci.db") {
    return "file:ci.db";
  }
  return `file:${path.resolve(process.cwd(), ciRelative)}`;
}

/**
 * Ensure the shared CI sqlite file exists with the current Prisma schema
 * (not for customer data). Prefer schema-relative file:ci.db so admission /
 * integrity match the CI workflow DATABASE_URL.
 */
export function ensureCiSqliteDatabase(
  ciRelative = "prisma/ci.db",
  options?: { recreate?: boolean }
): IsolatedSqliteProvision {
  const dbPath = path.resolve(process.cwd(), ciRelative);
  if (
    dbPath.includes("production.db") ||
    dbPath.includes("integration-test.db") ||
    dbPath.endsWith(`${path.sep}dev.db`)
  ) {
    throw new Error(`Refusing to treat protected path as ci.db: ${dbPath}`);
  }
  mkdirSync(path.dirname(dbPath), { recursive: true });
  const recreate = options?.recreate === true;
  if (recreate) {
    for (const file of sqliteSidecars(dbPath)) {
      rmSync(file, { force: true });
    }
  }
  if (recreate || !existsSync(dbPath)) {
    applySchemaFromPrisma(dbPath);
  }
  const databaseUrl = schemaRelativeCiDatabaseUrl(ciRelative);
  process.env.DATABASE_URL = databaseUrl;
  return { dbPath, databaseUrl, markPath: dbPath };
}

/**
 * Apply the current Prisma schema onto an already-asserted disposable path
 * without changing DATABASE_URL. Used by accept-sqlite fresh mode so it does
 * not reimplement migrate-diff + JSON default quoting.
 */
export function applyFreshPrismaSchemaToSqlite(dbPath: string): void {
  const resolved = assertDisposableSqlitePath(dbPath);
  applySchemaFromPrisma(resolved);
}
