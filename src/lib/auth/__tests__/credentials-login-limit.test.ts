import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, afterEach, describe, it } from "node:test";
import { redis } from "@/lib/redis";
import {
  CREDENTIALS_LOGIN_IDENTIFIER_LIMIT,
  CREDENTIALS_LOGIN_IP_LIMIT,
  CREDENTIALS_LOGIN_LIMIT_MESSAGE,
  CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE,
  clientIpFromAuthHeaders,
  decideCredentialsLoginLimit,
  enforceCredentialsLoginLimit,
  normalizeLoginIdentifier,
} from "../credentials-login-limit";

const savedNodeEnv = process.env.NODE_ENV;
const savedRedisUrl = process.env.REDIS_URL;

function setNodeEnv(value: string | undefined) {
  const env = process.env as { NODE_ENV?: string };
  if (value === undefined) delete env.NODE_ENV;
  else env.NODE_ENV = value;
}

afterEach(() => {
  setNodeEnv(savedNodeEnv);
  const env = process.env as { REDIS_URL?: string };
  if (savedRedisUrl === undefined) delete env.REDIS_URL;
  else env.REDIS_URL = savedRedisUrl;
});

after(async () => {
  await redis?.quit().catch(() => undefined);
});

describe("credentials login rate limit", { concurrency: 1 }, () => {
  it("normalizes email the same way a lookup does and leaves phone case alone", () => {
    assert.equal(normalizeLoginIdentifier("  Ada@Celeventic.com "), "ada@celeventic.com");
    assert.equal(normalizeLoginIdentifier("  +233 24 000 0000 "), "+233240000000");
    assert.equal(normalizeLoginIdentifier("0240000000"), "+233240000000");
    assert.equal(normalizeLoginIdentifier("+44 7911 123456"), "+447911123456");
    assert.equal(normalizeLoginIdentifier("   "), "");
  });

  it("reads the client IP the same way other auth routes do", () => {
    assert.equal(
      clientIpFromAuthHeaders({ "x-forwarded-for": "203.0.113.4, 10.0.0.8" }),
      "203.0.113.4"
    );
    assert.equal(clientIpFromAuthHeaders({ "x-real-ip": "198.51.100.8" }), "198.51.100.8");
    assert.equal(clientIpFromAuthHeaders(undefined), "anonymous");
  });

  it("stops before a password check and uses one generic message", async () => {
    const seen: string[] = [];
    const identifier = `Person-${randomUUID()}@Example.com`;
    const decision = await enforceCredentialsLoginLimit(
      { ip: "203.0.113.10", identifier },
      async (key) => {
        seen.push(key);
        return { success: false, failClosed: false };
      }
    );

    assert.deepEqual(seen, [
      `credentials-login:${identifier.toLowerCase()}`,
      "credentials-login-ip:203.0.113.10",
    ]);
    assert.equal(decision.ok, false);
    if (decision.ok) return;
    assert.equal(decision.failClosed, false);
    assert.equal(decision.message, CREDENTIALS_LOGIN_LIMIT_MESSAGE);
    assert.equal(decision.message.toLowerCase().includes("example.com"), false);
    assert.equal(decision.message.toLowerCase().includes("person-"), false);
    assert.equal(decision.message.includes("not found"), false);
  });

  it("fails closed with a generic unavailable message and does not name the account", () => {
    const decision = decideCredentialsLoginLimit([
      { success: false, failClosed: true },
      { success: true },
    ]);
    assert.equal(decision.ok, false);
    if (decision.ok) return;
    assert.equal(decision.failClosed, true);
    assert.equal(decision.message, CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE);
    assert.equal(decision.message.toLowerCase().includes("redis"), false);
    assert.equal(decision.message.toLowerCase().includes("@"), false);
  });

  it("does not share one identifier bucket across blank logins", async () => {
    const seen: string[] = [];
    await enforceCredentialsLoginLimit({ ip: "203.0.113.11", identifier: "  " }, async (key) => {
      seen.push(key);
      return { success: true };
    });
    assert.deepEqual(seen, ["credentials-login-ip:203.0.113.11"]);
  });

  it("allows the identifier budget and then returns the same generic limit", async () => {
    setNodeEnv(undefined);
    const identifier = `ada-${randomUUID()}@celeventic.com`;
    const ip = `198.51.100.${randomUUID()}`;
    let lastOk = true;
    for (let attempt = 0; attempt < CREDENTIALS_LOGIN_IDENTIFIER_LIMIT; attempt += 1) {
      const decision = await enforceCredentialsLoginLimit({ ip, identifier });
      assert.equal(decision.ok, true);
      lastOk = decision.ok;
    }
    assert.equal(lastOk, true);
    const blocked = await enforceCredentialsLoginLimit({
      ip: `198.51.100.${randomUUID()}`,
      identifier: identifier.toUpperCase(),
    });
    assert.equal(blocked.ok, false);
    if (blocked.ok) return;
    assert.equal(blocked.message, CREDENTIALS_LOGIN_LIMIT_MESSAGE);
    assert.equal(blocked.failClosed, false);
  });

  it("fails closed in production when Redis is absent", async () => {
    setNodeEnv("production");
    delete (process.env as { REDIS_URL?: string }).REDIS_URL;
    if (redis) {
      await redis.quit().catch(() => undefined);
    }
    const decision = await enforceCredentialsLoginLimit({
      ip: "203.0.113.20",
      identifier: `closed-${randomUUID()}@celeventic.com`,
    });
    assert.equal(decision.ok, false);
    if (decision.ok) return;
    assert.equal(decision.failClosed, true);
    assert.equal(decision.message, CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE);
    assert.equal(decision.message.toLowerCase().includes("celeventic.com"), false);
  });

  it("keeps the IP budget above the identifier budget", () => {
    assert.equal(CREDENTIALS_LOGIN_IP_LIMIT > CREDENTIALS_LOGIN_IDENTIFIER_LIMIT, true);
  });
});
