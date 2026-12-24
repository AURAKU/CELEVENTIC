#!/usr/bin/env node
/**
 * Runtime files that production depends on but are easy to omit from packaging.
 * `ci-package-build-artifact.mjs` used to copy only a short scripts/ whitelist,
 * which excluded `scripts/fixtures/` and broke Edwin recovery on live.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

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

/**
 * @param {string} runtimeDir absolute path to staged or extracted runtime root
 * @returns {{ ok: true } | { ok: false, missing: string[], mismatches: object[] }}
 */
export function checkRuntimeArtifactCompleteness(runtimeDir) {
  const missing = [];
  const mismatches = [];
  for (const { rel, sha256 } of REQUIRED_RUNTIME_FILES) {
    const full = join(runtimeDir, rel);
    if (!existsSync(full)) {
      missing.push(rel);
      continue;
    }
    const hash = createHash("sha256").update(readFileSync(full)).digest("hex");
    if (hash !== sha256) mismatches.push({ rel, hash, expected: sha256 });
  }
  if (missing.length || mismatches.length) {
    return { ok: false, missing, mismatches };
  }
  return { ok: true };
}

/**
 * @param {string} runtimeDir
 */
export function assertRuntimeArtifactCompleteness(runtimeDir) {
  const result = checkRuntimeArtifactCompleteness(runtimeDir);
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
