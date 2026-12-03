import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Provision a completely isolated temporary SQLite database whose schema
 * matches `prisma/schema.prisma`, without touching `dev.db` or `production.db`.
 */
export function createIsolatedTestDatabase(prefix = "celeyou-prod-test-"): {
  tmpDir: string;
  dbPath: string;
  databaseUrl: string;
} {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  const dbPath = path.join(tmpDir, "test.db");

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
      cwd: process.cwd(),
      encoding: "utf8",
      maxBuffer: 20 * 1024 * 1024,
    }
  );

  // Prisma's SQLite diff emits unquoted JSON literal defaults (e.g. DEFAULT {} or DEFAULT ["GHS"]).
  const sqliteSafeSql = rawSql.replace(
    /DEFAULT (\{[^\n,]*\}|\[[^\n]*?\])(,?)$/gm,
    (_m, literal: string, comma: string) =>
      `DEFAULT '${literal.replace(/'/g, "''")}'${comma}`
  );

  execFileSync("sqlite3", [dbPath], {
    input: `PRAGMA foreign_keys=ON;\n${sqliteSafeSql}`,
    stdio: ["pipe", "pipe", "pipe"],
  });

  return {
    tmpDir,
    dbPath,
    databaseUrl: `file:${dbPath}`,
  };
}
