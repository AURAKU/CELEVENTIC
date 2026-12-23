import fs from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { sharedSecretWebhookAllowed } from "../webhook-guard";

test("rejects disabled providers", () => {
  assert.equal(sharedSecretWebhookAllowed(false, "secret", "secret"), false);
});

test("rejects missing shared secret even when enabled", () => {
  assert.equal(sharedSecretWebhookAllowed(true, null, "anything"), false);
  assert.equal(sharedSecretWebhookAllowed(true, "", "anything"), false);
});

test("rejects missing signature", () => {
  assert.equal(sharedSecretWebhookAllowed(true, "secret", ""), false);
  assert.equal(sharedSecretWebhookAllowed(true, "secret", null), false);
});

test("accepts an exact shared secret match", () => {
  assert.equal(sharedSecretWebhookAllowed(true, "secret", "secret"), true);
  assert.equal(sharedSecretWebhookAllowed(true, "secret", "other"), false);
});

test("rejects a wrong or different-length secret without throwing", () => {
  assert.equal(sharedSecretWebhookAllowed(true, "secret", "secreT"), false);
  assert.equal(sharedSecretWebhookAllowed(true, "secret", "secret-longer"), false);
  assert.equal(sharedSecretWebhookAllowed(true, "secret-longer", "secret"), false);
});

test("compares the webhook secret in constant time", () => {
  const guard = fs.readFileSync(new URL("../webhook-guard.ts", import.meta.url), "utf8");
  assert.match(guard, /timingSafeEqual/);
  assert.equal(guard.includes("=== configuredSecret"), false);
  assert.equal(guard.includes("signature === "), false);
  const payments = fs.readFileSync(
    new URL("../../../services/payments/payment.service.ts", import.meta.url),
    "utf8"
  );
  assert.equal(payments.includes("signature === "), false);
  assert.match(payments, /sharedSecretWebhookAllowed/);
});
