#!/usr/bin/env node
/**
 * Runtime files that production depends on but are easy to omit from packaging.
 * `ci-package-build-artifact.mjs` used to copy only a short scripts/ whitelist,
 * which excluded `scripts/fixtures/` and broke Edwin recovery on live.
 * The 713e005a artifact also omitted product SQLite migrations and tickets-pg SQL.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

/** @type {{ rel: string, sha256: string }[]} */
export const REQUIRED_RUNTIME_FILES = [
  {
    rel: "scripts/fixtures/edwin-lordina-design.json",
    sha256: "23df1c19a614ea9096e6da6c0b6d120ebefcb35f8cf47ac8aa32bd7b139b713d",
  },
  {
    rel: "scripts/fixtures/kojo-fafa-design.json",
    sha256: "59604c9c6fd4ed69eda770609904cdc38795e945cd102b58e67ffb8ae20321ae",
  },
  {
    rel: "scripts/fixtures/applied-sqlite-schema.sql",
    sha256: "023a608e0831b9014347f603a0a224fe46a480af7dab76ced42d8779e627ce3b",
  },
];

/** Paths that must exist in every packaged runtime. */
export const REQUIRED_MIGRATION_PATHS = [
  "prisma/schema.prisma",
  "prisma/migrations/migration_lock.toml",
  "prisma/celewallet-pg/schema.prisma",
  "prisma/celewallet-pg/migrations/0001_celewallet_double_entry_ledger.sql",
  "prisma/celewallet-pg/migrations/0002_authorization_binding.sql",
  "prisma/tickets-pg/schema.prisma",
  "prisma/tickets-pg/migrations/0001_ticket_concurrency.sql",
  "prisma/additive/2026-12-18-celeme-calls-celepalm-lifecycle.sql",
];

function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walkFiles(full, acc);
    else acc.push(full);
  }
  return acc;
}

function listProductMigrationSql(runtimeDir) {
  const root = join(runtimeDir, "prisma", "migrations");
  if (!existsSync(root)) return [];
  return readdirSync(root)
    .filter((name) => existsSync(join(root, name, "migration.sql")))
    .sort();
}

/**
 * @param {string} runtimeDir absolute path to staged or extracted runtime root
 * @param {string} [sourceRoot] optional git/workspace root used to compare packaged hashes
 * @returns {{ ok: true } | { ok: false, missing: string[], mismatches: object[] }}
 */
export function checkRuntimeArtifactCompleteness(runtimeDir, sourceRoot) {
  const missing = [];
  const mismatches = [];
  for (const { rel, sha256 } of REQUIRED_RUNTIME_FILES) {
    const full = join(runtimeDir, rel);
    if (!existsSync(full)) {
      missing.push(rel);
      continue;
    }
    const hash = sha256File(full);
    if (hash !== sha256) mismatches.push({ rel, hash, expected: sha256 });
  }

  for (const rel of REQUIRED_MIGRATION_PATHS) {
    if (!existsSync(join(runtimeDir, rel))) missing.push(rel);
  }

  const packagedMigrations = listProductMigrationSql(runtimeDir);
  if (packagedMigrations.length === 0) {
    missing.push("prisma/migrations/*/migration.sql");
  }

  if (sourceRoot) {
    const sourceMigrations = listProductMigrationSql(sourceRoot);
    if (sourceMigrations.join("\n") !== packagedMigrations.join("\n")) {
      mismatches.push({
        rel: "prisma/migrations",
        hash: packagedMigrations.join(","),
        expected: sourceMigrations.join(","),
      });
    }
    for (const name of sourceMigrations) {
      const rel = `prisma/migrations/${name}/migration.sql`;
      const packaged = join(runtimeDir, rel);
      const source = join(sourceRoot, rel);
      if (!existsSync(packaged) || !existsSync(source)) {
        missing.push(rel);
        continue;
      }
      const hash = sha256File(packaged);
      const expected = sha256File(source);
      if (hash !== expected) mismatches.push({ rel, hash, expected });
    }
    for (const rel of [
      "prisma/schema.prisma",
      "prisma/tickets-pg/schema.prisma",
      "prisma/tickets-pg/migrations/0001_ticket_concurrency.sql",
      "prisma/celewallet-pg/schema.prisma",
      "prisma/celewallet-pg/migrations/0001_celewallet_double_entry_ledger.sql",
      "prisma/celewallet-pg/migrations/0002_authorization_binding.sql",
      "prisma/additive/2026-12-18-celeme-calls-celepalm-lifecycle.sql",
    ]) {
      const packaged = join(runtimeDir, rel);
      const source = join(sourceRoot, rel);
      if (!existsSync(source)) {
        missing.push(`source:${rel}`);
        continue;
      }
      if (!existsSync(packaged)) continue;
      const hash = sha256File(packaged);
      const expected = sha256File(source);
      if (hash !== expected) mismatches.push({ rel, hash, expected });
    }
  }

  if (missing.length || mismatches.length) {
    return { ok: false, missing, mismatches };
  }
  return { ok: true };
}

/**
 * @param {string} runtimeDir
 * @param {string} [sourceRoot]
 */
export function assertRuntimeArtifactCompleteness(runtimeDir, sourceRoot) {
  const result = checkRuntimeArtifactCompleteness(runtimeDir, sourceRoot);
  if (result.ok) return;
  const message = [
    "runtime artifact is missing required files",
    result.missing?.length ? `missing: ${result.missing.join(", ")}` : "",
    result.mismatches?.length ? `checksum: ${JSON.stringify(result.mismatches)}` : "",
  ]
    .filter(Boolean)
    .join("; ");
  throw new Error(message);
}

export function listPackagedMigrationInventory(runtimeDir) {
  return {
    productMigrations: listProductMigrationSql(runtimeDir),
    files: walkFiles(join(runtimeDir, "prisma")).map((file) => relative(runtimeDir, file).replaceAll("\\", "/")),
  };
}
