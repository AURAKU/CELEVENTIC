#!/usr/bin/env node
/**
 * Provision a disposable SQLite database from the candidate Prisma schema.
 * Compatible with Release A trees that do not contain isolated-sqlite.ts.
 * Refuses production and customer database paths.
 */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { parseCliArgs, resolveCandidateWorkspace } from "./ci-workspace.mjs";

const FORBIDDEN_MARKERS = [
  "production.db",
  "integration-test.db",
  "prisma/dev.db",
  "/dev.db",
  "customer",
  "celeventic-production",
];

function quoteSqliteDefault(rawSql) {
  return rawSql.replace(
    /DEFAULT (\{[^\n,]*\}|\[[^\n]*?\])(,?)$/gm,
    (_m, literal, comma) => `DEFAULT '${literal.replace(/'/g, "''")}'${comma}`
  );
}

function refuseProtected(pathOrUrl) {
  for (const marker of FORBIDDEN_MARKERS) {
    if (pathOrUrl.includes(marker)) {
      throw new Error(`Refusing disposable sqlite path that looks protected (${marker}): ${pathOrUrl}`);
    }
  }
}

const args = parseCliArgs();
const root = resolveCandidateWorkspace(args.workspace);
const relative = String(args.db || process.env.CELEVENTIC_CI_SQLITE || "prisma/ci.db");
const dbPath = resolve(root, relative);
refuseProtected(dbPath);
refuseProtected(relative);

if (!dbPath.endsWith(".db")) {
  throw new Error(`disposable sqlite path must end with .db: ${dbPath}`);
}
if (basename(dbPath) !== "ci.db" && !dbPath.startsWith("/tmp/") && !dbPath.includes("/prisma/ci-")) {
  throw new Error(`disposable sqlite must be prisma/ci.db, prisma/ci-*, or under /tmp: ${dbPath}`);
}

mkdirSync(join(dbPath, ".."), { recursive: true });
for (const file of [dbPath, `${dbPath}-wal`, `${dbPath}-shm`, `${dbPath}-journal`]) {
  rmSync(file, { force: true });
}

const schemaPath = join(root, "prisma", "schema.prisma");
if (!existsSync(schemaPath)) {
  throw new Error(`missing prisma schema: ${schemaPath}`);
}

const prismaBin = join(root, "node_modules", ".bin", "prisma");
if (!existsSync(prismaBin)) {
  throw new Error(
    `candidate Prisma CLI is missing at ${prismaBin}; run npm ci in the candidate workspace before provisioning sqlite`
  );
}

const rawSql = execFileSync(
  prismaBin,
  ["migrate", "diff", "--from-empty", "--to-schema-datamodel", "prisma/schema.prisma", "--script"],
  {
    cwd: root,
    encoding: "utf8",
    maxBuffer: 20 * 1024 * 1024,
    env: { ...process.env, DATABASE_URL: `file:${dbPath}` },
  }
);

execFileSync("sqlite3", [dbPath], {
  input: `PRAGMA foreign_keys=ON;\n${quoteSqliteDefault(rawSql)}`,
  stdio: ["pipe", "pipe", "pipe"],
});

const databaseUrl = basename(dbPath) === "ci.db" && dbPath === resolve(root, "prisma/ci.db")
  ? "file:ci.db"
  : `file:${dbPath}`;

console.log(JSON.stringify({
  ok: true,
  workspace: root,
  dbPath,
  databaseUrl,
}, null, 2));
