#!/usr/bin/env node
/**
 * Integrity suite runner.
 *
 * Shared unit tests use a disposable prisma/ci.db.
 * Database-dependent ticket suites each run in a fresh Node process with their
 * own /tmp/*.db so Prisma singletons cannot cross-contaminate.
 */
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createRequire } from "node:module";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(root, "package.json"));
const tsxCli = require.resolve("tsx/cli");

const ISOLATED_TICKET_TESTS = [
  {
    file: "src/services/tickets/__tests__/complimentary-refund.test.ts",
    mark: "/tmp/ticket-http.db",
  },
  {
    file: "src/services/tickets/__tests__/ticket-hold-expiry.test.ts",
    mark: "/tmp/ticket-hold-expiry.db",
  },
  {
    file: "src/services/tickets/__tests__/ticket-last-unit.test.ts",
    mark: "/tmp/ticket-last-unit.db",
  },
  {
    file: "src/services/tickets/__tests__/ticket-promoter-attribution.test.ts",
    mark: "/tmp/ticket-promoter.db",
  },
  {
    file: "src/services/tickets/__tests__/ticket-retrieval.test.ts",
    mark: "/tmp/ticket-retrieval.db",
  },
  {
    file: "src/services/tickets/__tests__/ticket-sales-window.test.ts",
    mark: "/tmp/ticket-sales-window.db",
  },
  {
    file: "src/services/tickets/__tests__/ticket-seat-hold-expiry.test.ts",
    mark: "/tmp/ticket-seat-hold.db",
  },
  {
    file: "src/services/tickets/__tests__/isolated-ticket-journey.test.ts",
    mark: "/tmp/ticket-journey.db",
  },
  {
    file: "src/services/tickets/__tests__/buyer-cancel-pending.test.ts",
    mark: "/tmp/ticket-cancel.db",
  },
  {
    file: "src/services/tickets/__tests__/venue-hold-release.test.ts",
    mark: "/tmp/venue-release.db",
  },
];

const SHARED_GLOBS = [
  "src/lib/tickets/__tests__/*.test.ts",
  "src/lib/payments/__tests__/*.test.ts",
  "src/lib/crypto/__tests__/*.test.ts",
  "src/lib/rsvp/__tests__/*.test.ts",
  "src/lib/privacy/__tests__/*.test.ts",
  "src/lib/workspace/__tests__/*.test.ts",
  "src/lib/events/__tests__/*.test.ts",
  "src/lib/security/__tests__/*.test.ts",
  "src/lib/celemarket/__tests__/*.test.ts",
  "src/lib/celepalm/__tests__/celepalm-share.test.ts",
  "src/lib/celeyou-hardware/__tests__/*.test.ts",
  "src/lib/errors/__tests__/*.test.ts",
  "src/lib/uploads/__tests__/*.test.ts",
  "src/app/api/uploads/__tests__/*.test.ts",
  "src/services/support/__tests__/*.test.ts",
];

const isolatedNames = new Set(ISOLATED_TICKET_TESTS.map((row) => path.basename(row.file)));

function expandGlob(relativeGlob) {
  const abs = path.join(root, relativeGlob);
  const dir = path.dirname(abs);
  const suffix = path.basename(abs).replace("*", "");
  return readdirSync(dir)
    .filter((name) => name.endsWith(suffix))
    .map((name) => path.join(dir, name));
}

function sharedTicketTests() {
  const dir = path.join(root, "src/services/tickets/__tests__");
  return readdirSync(dir)
    .filter((name) => name.endsWith(".test.ts") && !isolatedNames.has(name))
    .map((name) => path.join(dir, name));
}

function runNode(args, env) {
  const result = spawnSync(process.execPath, args, {
    cwd: root,
    env: { ...process.env, ...env },
    stdio: "inherit",
  });
  if (result.error) throw result.error;
  return result.status ?? 1;
}

async function main() {
  const { ensureCiSqliteDatabase } = await import(
    pathToFileURL(path.join(root, "src/lib/testing/isolated-sqlite.ts")).href
  );
  const ci = ensureCiSqliteDatabase("prisma/ci.db", { recreate: false });
  console.log(`[integrity] shared DATABASE_URL -> ${ci.databaseUrl} (${ci.dbPath})`);

  const sharedFiles = [
    ...SHARED_GLOBS.flatMap((g) => expandGlob(g)),
    ...sharedTicketTests(),
  ];

  let failures = 0;
  let passedSuites = 0;

  console.log(`[integrity] shared files: ${sharedFiles.length}`);
  const sharedStatus = runNode(
    [tsxCli, "--test", "--test-concurrency=1", ...sharedFiles],
    { DATABASE_URL: ci.databaseUrl }
  );
  if (sharedStatus !== 0) failures += 1;
  else passedSuites += 1;

  const preload = path.join(root, "src/lib/testing/isolated-sqlite/preload.ts");
  for (const row of ISOLATED_TICKET_TESTS) {
    const file = path.join(root, row.file);
    console.log(`[integrity] isolated ${path.basename(row.file)} -> ${row.mark}`);
    const status = runNode(
      [tsxCli, "--import", preload, "--test", "--test-concurrency=1", file],
      {
        DATABASE_URL: `file:${row.mark}`,
        CELEVENTIC_ISOLATED_SQLITE_MARK: row.mark,
      }
    );
    if (status !== 0) failures += 1;
    else passedSuites += 1;
  }

  if (failures > 0) {
    console.error(`[integrity] ${failures} suite group(s) failed`);
    process.exit(1);
  }
  console.log(`[integrity] all suite groups passed (${passedSuites})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
