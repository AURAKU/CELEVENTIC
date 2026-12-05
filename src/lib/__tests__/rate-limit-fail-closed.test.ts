/**
 * Phase 10.2G — Redis fail-closed verification for high-risk financial limits.
 * Spawns isolated processes so REDIS_URL / redis singleton are not polluted
 * by the parent acceptance Redis on :56379.
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import path from "node:path";

const root = path.resolve(__dirname, "../../..");

function runScript(scriptRel: string, env: Record<string, string | undefined>) {
  return spawnSync("npx", ["tsx", scriptRel], {
    cwd: root,
    encoding: "utf8",
    env: { ...process.env, ...env },
    timeout: 60_000,
  });
}

test("rateLimitHighRisk fails closed when Redis unavailable in production", () => {
  const result = runScript("scripts/_rate-limit-fail-closed-prod.ts", {
    NODE_ENV: "production",
    REDIS_URL: "",
  });
  assert.equal(result.status, 0, `stderr=${result.stderr}\nstdout=${result.stdout}`);
  const line = result.stdout.trim().split("\n").filter(Boolean).pop() || "{}";
  const parsed = JSON.parse(line);
  assert.equal(parsed.failClosed, true);
  assert.equal(parsed.backend, "fail_closed");
  assert.equal(parsed.reason, "DISTRIBUTED_LIMITER_UNAVAILABLE");
});

test("standard rateLimit falls back to memory when Redis unavailable", () => {
  const result = runScript("scripts/_rate-limit-memory-fallback.ts", {
    NODE_ENV: "development",
    REDIS_URL: "",
  });
  assert.equal(result.status, 0, `stderr=${result.stderr}\nstdout=${result.stdout}`);
  const line = result.stdout.trim().split("\n").filter(Boolean).pop() || "{}";
  const parsed = JSON.parse(line);
  assert.equal(parsed.success, true);
  assert.equal(parsed.backend, "memory");
});
