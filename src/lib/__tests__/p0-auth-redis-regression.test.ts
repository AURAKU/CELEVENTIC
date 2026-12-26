/**
 * P0 2026-12-26 — Redis Admin disable vs credential login limiter.
 *
 * Production must fail closed for high-risk auth when Redis is administratively
 * disabled or unreachable. Env REDIS_URL must not silently restore a memory
 * limiter. Enabling Redis with an empty stored secret still allows env fill.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { PASSWORD_RESET_UNAVAILABLE_MESSAGE } from "@/lib/auth/password-reset";
import {
  CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE,
  decideCredentialsLoginLimit,
} from "@/lib/auth/credentials-login-limit";
import { LoginFailureReason, toSafeLoginMessage } from "@/lib/auth/login-diagnostics";
import { hashPassword, isBcryptHash, verifyPassword } from "@/lib/auth/password";
import { canAccessAdminPanel } from "@/lib/rbac";
import { redisUrlFromCredentials } from "@/lib/integrations/redis-runtime";
import { resolveRuntimeCredentials } from "@/lib/integrations/runtime-precedence";
import { REDIS_RESOLVE_TTL_MS, invalidateRedisRuntimeCache } from "@/lib/redis";

const ENV_URL = "redis://127.0.0.1:6379";

function resolvedRedisUrl(
  row: Parameters<typeof resolveRuntimeCredentials>[0],
  envUrl: string | null
) {
  const resolved = resolveRuntimeCredentials(row, {
    configured: Boolean(envUrl),
    secret: envUrl,
    publicKey: null,
  });
  return redisUrlFromCredentials(resolved);
}

describe("P0 Redis × credentials limiter", () => {
  it("Redis enabled + stored URL uses the stored URL", () => {
    const url = resolvedRedisUrl(
      {
        isEnabled: true,
        secret: "redis://stored.example:6379",
        publicKey: null,
        webhookUrl: null,
        config: {},
      },
      ENV_URL
    );
    assert.equal(url, "redis://stored.example:6379");
  });

  it("Redis enabled + empty stored secret fills from environment", () => {
    const url = resolvedRedisUrl(
      {
        isEnabled: true,
        secret: null,
        publicKey: null,
        webhookUrl: null,
        config: {},
      },
      ENV_URL
    );
    assert.equal(url, ENV_URL);
  });

  it("Redis enabled but unreachable is fail-closed, not a memory bypass", () => {
    const decision = decideCredentialsLoginLimit([{ success: false, failClosed: true }]);
    assert.equal(decision.ok, false);
    if (decision.ok) return;
    assert.equal(decision.failClosed, true);
    assert.equal(decision.message, CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE);
    assert.equal(decision.message.toLowerCase().includes("redis"), false);
  });

  it("Redis disabled with environment REDIS_URL present does not use env (no silent bypass)", () => {
    const url = resolvedRedisUrl(
      {
        isEnabled: false,
        secret: null,
        publicKey: null,
        webhookUrl: null,
        config: {},
      },
      ENV_URL
    );
    assert.equal(url, null);
    const decision = decideCredentialsLoginLimit([{ success: false, failClosed: true }]);
    assert.equal(decision.ok, false);
    if (decision.ok) return;
    assert.equal(decision.failClosed, true);
  });

  it("missing Redis configuration yields no URL", () => {
    const url = resolvedRedisUrl(null, null);
    assert.equal(url, null);
  });

  it("no admin row still bootstraps from environment", () => {
    const url = resolvedRedisUrl(null, ENV_URL);
    assert.equal(url, ENV_URL);
  });

  it("integration cache TTL is 5 seconds and can be invalidated", () => {
    assert.equal(REDIS_RESOLVE_TTL_MS, 5_000);
    invalidateRedisRuntimeCache();
  });
});

describe("P0 credentials and password compatibility", () => {
  it("invalid credentials share one generic message (not unavailable)", () => {
    const invalid = toSafeLoginMessage(LoginFailureReason.WRONG_PASSWORD);
    const missing = toSafeLoginMessage(LoginFailureReason.USER_NOT_FOUND);
    assert.equal(invalid, missing);
    assert.equal(invalid.toLowerCase().includes("unavailable"), false);
    assert.notEqual(invalid, CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE);
  });

  it("limiter unavailable is distinct from wrong password", () => {
    assert.equal(
      CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE.includes("temporarily unavailable"),
      true
    );
    assert.notEqual(
      toSafeLoginMessage(LoginFailureReason.WRONG_PASSWORD),
      CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE
    );
  });

  it("verifies bcrypt hashes and rejects the wrong password", async () => {
    const hash = await hashPassword("SyntheticP0-Auth-9!");
    assert.equal(isBcryptHash(hash), true);
    assert.equal(hash.length, 60);
    assert.equal(await verifyPassword("SyntheticP0-Auth-9!", hash), true);
    assert.equal(await verifyPassword("wrong-password", hash), false);
    assert.equal(await verifyPassword("SyntheticP0-Auth-9!", null), false);
  });

  it("administrator panel access is role-gated; organizers are regular users", () => {
    assert.equal(canAccessAdminPanel("SUPER_ADMIN"), true);
    assert.equal(canAccessAdminPanel("ADMIN"), true);
    assert.equal(canAccessAdminPanel("ORGANIZER"), false);
    assert.equal(canAccessAdminPanel("VENDOR"), false);
  });
});

describe("P0 forgot-password protection", () => {
  it("uses the same fail-closed user message as live 503", () => {
    assert.equal(
      PASSWORD_RESET_UNAVAILABLE_MESSAGE,
      "Password recovery is temporarily unavailable. Please retry shortly."
    );
    assert.equal(PASSWORD_RESET_UNAVAILABLE_MESSAGE.toLowerCase().includes("@"), false);
  });
});
