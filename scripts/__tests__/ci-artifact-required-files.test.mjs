import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it } from "node:test";
import {
  REQUIRED_MIGRATION_PATHS,
  REQUIRED_RUNTIME_FILES,
  assertRuntimeArtifactCompleteness,
  checkRuntimeArtifactCompleteness,
} from "../ci-artifact-required-files.mjs";

describe("ci runtime artifact completeness", () => {
  it("lists the Edwin published design with a pinned checksum", () => {
    assert.ok(REQUIRED_RUNTIME_FILES.some((f) => f.rel.endsWith("edwin-lordina-design.json")));
    assert.equal(
      REQUIRED_RUNTIME_FILES.find((f) => f.rel.endsWith("edwin-lordina-design.json"))?.sha256,
      "23df1c19a614ea9096e6da6c0b6d120ebefcb35f8cf47ac8aa32bd7b139b713d"
    );
  });

  it("pins every scripts/fixtures file used by recovery and isolated acceptance", () => {
    const rels = REQUIRED_RUNTIME_FILES.map((f) => f.rel).sort();
    assert.deepEqual(rels, [
      "scripts/fixtures/applied-sqlite-schema.sql",
      "scripts/fixtures/edwin-lordina-design.json",
      "scripts/fixtures/kojo-fafa-design.json",
    ]);
  });

  it("documents why the packager previously omitted fixtures", () => {
    const packager = join(import.meta.dirname, "..", "ci-package-build-artifact.mjs");
    const source = readFileSync(packager, "utf8");
    assert.match(source, /scripts\/fixtures/);
    assert.match(source, /omitted scripts\/fixtures/);
  });

  it("requires product, tickets-pg, CeleWallet, and additive migration assets", () => {
    assert.ok(REQUIRED_MIGRATION_PATHS.includes("prisma/migrations/migration_lock.toml"));
    assert.ok(REQUIRED_MIGRATION_PATHS.includes("prisma/tickets-pg/migrations/0001_ticket_concurrency.sql"));
    assert.ok(REQUIRED_MIGRATION_PATHS.includes("prisma/celewallet-pg/migrations/0001_celewallet_double_entry_ledger.sql"));
    const packager = readFileSync(join(import.meta.dirname, "..", "ci-package-build-artifact.mjs"), "utf8");
    assert.match(packager, /prisma\/migrations/);
    assert.match(packager, /tickets-pg/);
    assert.match(packager, /omitted them/);
  });

  it("passes when required fixtures are present in the repo workspace", () => {
    const root = join(import.meta.dirname, "..", "..");
    const result = checkRuntimeArtifactCompleteness(root, root);
    assert.equal(result.ok, true);
  });

  it("fails when fixtures exist but migration assets are omitted", () => {
    const root = join(import.meta.dirname, "..", "..");
    const dir = mkdtempSync(join(tmpdir(), "cele-no-migrations-"));
    try {
      mkdirSync(join(dir, "scripts", "fixtures"), { recursive: true });
      for (const { rel } of REQUIRED_RUNTIME_FILES) {
        writeFileSync(join(dir, rel), readFileSync(join(root, rel)));
      }
      const result = checkRuntimeArtifactCompleteness(dir);
      assert.equal(result.ok, false);
      assert.ok(result.missing?.includes("prisma/schema.prisma"));
      assert.ok(result.missing?.includes("prisma/tickets-pg/migrations/0001_ticket_concurrency.sql"));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails when Edwin fixture is missing from a staged runtime", () => {
    const dir = mkdtempSync(join(tmpdir(), "cele-stage-"));
    try {
      assert.throws(() => assertRuntimeArtifactCompleteness(dir), /missing required files/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("fails on checksum mismatch", () => {
    const dir = mkdtempSync(join(tmpdir(), "cele-bad-sha-"));
    const rel = REQUIRED_RUNTIME_FILES[0].rel;
    mkdirSync(join(dir, "scripts", "fixtures"), { recursive: true });
    writeFileSync(join(dir, rel), "{}", "utf8");
    try {
      const result = checkRuntimeArtifactCompleteness(dir);
      assert.equal(result.ok, false);
      assert.ok(result.mismatches?.length);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});