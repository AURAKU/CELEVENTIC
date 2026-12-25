import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isSensitiveConfigKey,
  readWebhookSecretFromConfig,
  redactIntegrationConfig,
  writeWebhookSecretToConfig,
} from "../config-secrets";

describe("integration config secrets", () => {
  it("redacts webhook and other sensitive config keys from admin list payloads", () => {
    const redacted = redactIntegrationConfig({
      region: "eu-west-2",
      webhookSecret: "plain-should-not-leak",
      encryptedWebhookSecret: "cipher-should-not-leak",
      apiKey: "secret-should-not-leak",
      lastTestStatus: "ok",
    });
    assert.equal(redacted.hasWebhookSecret, true);
    assert.equal(redacted.config.region, "eu-west-2");
    assert.equal(redacted.config.lastTestStatus, "ok");
    assert.equal("webhookSecret" in redacted.config, false);
    assert.equal("encryptedWebhookSecret" in redacted.config, false);
    assert.equal("apiKey" in redacted.config, false);
  });

  it("encrypts webhook secrets and drops plaintext on write", () => {
    const stored = writeWebhookSecretToConfig(
      { region: "eu-west-2", webhookSecret: "legacy-plain" },
      "whsec_test_value"
    );
    assert.equal(stored.region, "eu-west-2");
    assert.equal("webhookSecret" in stored, false);
    assert.equal(typeof stored.encryptedWebhookSecret, "string");
    assert.notEqual(stored.encryptedWebhookSecret, "whsec_test_value");
    const roundTrip = readWebhookSecretFromConfig(stored, true, null);
    assert.equal(roundTrip, "whsec_test_value");
  });

  it("does not return a webhook secret while the provider is disabled", () => {
    const stored = writeWebhookSecretToConfig({}, "whsec_test_value");
    assert.equal(readWebhookSecretFromConfig(stored, false, "env-webhook"), null);
  });

  it("treats secret-like config keys as sensitive", () => {
    assert.equal(isSensitiveConfigKey("clientSecret"), true);
    assert.equal(isSensitiveConfigKey("region"), false);
  });
});
