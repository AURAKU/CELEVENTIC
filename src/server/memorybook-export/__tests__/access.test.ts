import test from "node:test";
import assert from "node:assert/strict";
import {
  decideMemoryBookAccess,
  hashAccessSecret,
  parseAccessPolicy,
} from "@/server/memorybook-export/access";
import { writeAccessPolicy } from "@/server/memorybook/policy";

test("parseAccessPolicy maps document passwordHash onto export secretHash", () => {
  const encoded = hashAccessSecret("quiet-room");
  const parsed = parseAccessPolicy({ mode: "PASSWORD", passwordHash: encoded });
  assert.equal(parsed.mode, "PASSWORD");
  assert.equal(parsed.secretHash, encoded);
});

test("parseAccessPolicy prefers explicit secretHash over passwordHash", () => {
  const secret = hashAccessSecret("export-secret");
  const password = hashAccessSecret("document-password");
  const parsed = parseAccessPolicy({ mode: "PASSWORD", secretHash: secret, passwordHash: password });
  assert.equal(parsed.secretHash, secret);
});

test("decideMemoryBookAccess accepts a publication passwordHash for PDF download", () => {
  const policy = writeAccessPolicy({ mode: "PASSWORD" }, { mode: "PASSWORD", password: "family-word" });
  assert.equal(policy.passwordHash?.startsWith("scrypt$"), true);

  assert.equal(decideMemoryBookAccess(policy, {}).reason, "MISSING_CREDENTIAL");
  assert.equal(decideMemoryBookAccess(policy, { password: "wrong" }).reason, "INVALID_CREDENTIAL");
  assert.equal(decideMemoryBookAccess(policy, { password: "family-word" }).reason, "PASSWORD_OK");
  assert.equal(decideMemoryBookAccess(policy, { password: "family-word" }).allowed, true);
});

test("PASSWORD mode without a verifier still fails closed", () => {
  assert.equal(decideMemoryBookAccess({ mode: "PASSWORD" }, { password: "anything" }).reason, "INVALID_CREDENTIAL");
  assert.equal(decideMemoryBookAccess({ mode: "PASSWORD" }, {}).reason, "MISSING_CREDENTIAL");
});
