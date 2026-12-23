import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  mintCeleMeTurnRestCredential,
  verifyCeleMeTurnRestCredential,
} from "@/lib/celeme/turn-credentials";

describe("CeleMe short-lived TURN credentials", () => {
  it("mints and verifies a time-bounded credential", () => {
    const minted = mintCeleMeTurnRestCredential({
      secret: "turn-rest-test-secret",
      actorUserId: "user-9",
      nowMs: Date.UTC(2026, 11, 18, 12, 0, 0),
      ttlSeconds: 3600,
    });
    assert.equal(minted.username.endsWith(":user-9"), true);
    assert.equal(
      verifyCeleMeTurnRestCredential({
        secret: "turn-rest-test-secret",
        username: minted.username,
        credential: minted.credential,
        nowMs: Date.UTC(2026, 11, 18, 12, 30, 0),
      }),
      true
    );
  });

  it("rejects an expired credential", () => {
    const minted = mintCeleMeTurnRestCredential({
      secret: "turn-rest-test-secret",
      actorUserId: "user-9",
      nowMs: Date.UTC(2026, 11, 18, 12, 0, 0),
      ttlSeconds: 60,
    });
    assert.equal(
      verifyCeleMeTurnRestCredential({
        secret: "turn-rest-test-secret",
        username: minted.username,
        credential: minted.credential,
        nowMs: Date.UTC(2026, 11, 18, 12, 2, 0),
      }),
      false
    );
  });
});
