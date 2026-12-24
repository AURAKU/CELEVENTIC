import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { describe, it } from "node:test";
import {
  REQUIRED_RUNTIME_FILES,
  assertRuntimeArtifactCompleteness,
  checkRuntimeArtifactCompleteness,
} from "../ci-artifact-required-files.mjs";

describe("ci runtime artifact completeness", () => {
  it("lists the Edwin published design with a pinned checksum", () => {
    assert.ok(REQUIRED_RUNTIME_FILES.some((f) => f.rel.endsWith("edwin-lordina-design.json")));
  });

  it("passes when required fixtures are present in the repo workspace", () => {
    const root = join(import.meta.dirname, "..", "..");
    const result = checkRuntimeArtifactCompleteness(root);
    assert.equal(result.ok, true);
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