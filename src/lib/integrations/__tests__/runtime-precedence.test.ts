import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { resolveRuntimeCredentials } from "../runtime-precedence";

describe("resolveRuntimeCredentials", () => {
  it("lets an admin disable win over environment credentials", () => {
    const resolved = resolveRuntimeCredentials(
      {
        isEnabled: false,
        secret: "db-secret",
        publicKey: "db-public",
        webhookUrl: null,
        config: {},
      },
      { configured: true, secret: "env-secret", publicKey: "env-public" }
    );
    assert.equal(resolved.enabled, false);
    assert.equal(resolved.secret, null);
    assert.equal(resolved.source, "admin");
  });

  it("uses the stored secret when the admin row is enabled", () => {
    const resolved = resolveRuntimeCredentials(
      {
        isEnabled: true,
        secret: "db-secret",
        publicKey: null,
        webhookUrl: "https://example.test/hook",
        config: { region: "eu-west-2" },
      },
      { configured: true, secret: "env-secret", publicKey: "env-public" }
    );
    assert.equal(resolved.enabled, true);
    assert.equal(resolved.secret, "db-secret");
    assert.equal(resolved.publicKey, "env-public");
    assert.equal(resolved.source, "admin");
  });

  it("falls back to environment only when no admin row exists", () => {
    const resolved = resolveRuntimeCredentials(null, {
      configured: true,
      secret: "env-secret",
      publicKey: "env-public",
    });
    assert.equal(resolved.enabled, true);
    assert.equal(resolved.secret, "env-secret");
    assert.equal(resolved.source, "environment");
  });
});
