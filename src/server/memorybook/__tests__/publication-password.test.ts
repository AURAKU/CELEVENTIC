import { createHash } from "node:crypto";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  passwordMatches,
  readAccessPolicy,
  upgradedPublicationPassword,
  writeAccessPolicy,
} from "../policy";

describe("memory book publication password", () => {
  it("stores scrypt and accepts only the correct password", () => {
    const password = "correct-horse";
    const policy = writeAccessPolicy({ mode: "FAMILY" }, { mode: "PASSWORD", password });
    assert.equal(policy.passwordHash?.startsWith("scrypt$"), true);
    assert.equal(JSON.stringify(policy).includes(password), false);
    assert.equal(passwordMatches(policy, password), true);
    assert.equal(passwordMatches(policy, "wrong-horse"), false);
    assert.equal(upgradedPublicationPassword(policy, password), null);
  });

  it("still accepts a legacy salted sha256 secret and rehashes it to scrypt", () => {
    const salt = "0123456789abcdef0123456789abcdef";
    const password = "quiet-room";
    const legacy = createHash("sha256").update(`${salt}:${password}`, "utf8").digest("hex");
    const policy = readAccessPolicy({
      mode: "PASSWORD",
      passwordSalt: salt,
      passwordHash: legacy,
    });
    assert.equal(passwordMatches(policy, password), true);
    assert.equal(passwordMatches(policy, "wrong-room"), false);
    const upgraded = upgradedPublicationPassword(policy, password);
    assert.ok(upgraded);
    assert.equal(upgraded.passwordHash?.startsWith("scrypt$"), true);
    assert.equal(upgraded.passwordHash === legacy, false);
    assert.equal(JSON.stringify(upgraded).includes(password), false);
    assert.equal(passwordMatches(upgraded, password), true);
    assert.equal(passwordMatches(upgraded, "wrong-room"), false);
    assert.equal(upgradedPublicationPassword(policy, "wrong-room"), null);
  });

  it("still accepts a legacy plaintext secret", () => {
    const password = "family-word";
    const policy = readAccessPolicy({
      mode: "PASSWORD",
      passwordSalt: null,
      passwordHash: password,
    });
    assert.equal(passwordMatches(policy, password), true);
    assert.equal(passwordMatches(policy, "other-word"), false);
    const upgraded = upgradedPublicationPassword(policy, password);
    assert.ok(upgraded);
    assert.equal(upgraded.passwordHash?.startsWith("scrypt$"), true);
    assert.equal(passwordMatches(upgraded, password), true);
    assert.equal(passwordMatches(upgraded, "other-word"), false);
  });
});
