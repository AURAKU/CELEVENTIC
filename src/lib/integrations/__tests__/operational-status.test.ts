import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  deriveIntegrationOperationalStatus,
  integrationOperationalLabel,
} from "../operational-status";

describe("deriveIntegrationOperationalStatus", () => {
  it("marks DB-enabled + secret as operational", () => {
    assert.equal(
      deriveIntegrationOperationalStatus({
        isEnabled: true,
        hasSecret: true,
        hasEnvFallback: false,
      }),
      "operational"
    );
    assert.equal(integrationOperationalLabel("operational"), "Configured");
  });

  it("does not treat a disabled admin row as operational via environment", () => {
    assert.equal(
      deriveIntegrationOperationalStatus({
        isEnabled: false,
        hasSecret: false,
        hasEnvFallback: true,
      }),
      "configured_disabled"
    );
  });

  it("does not force re-entry when env already supplies credentials on an enabled row", () => {
    const status = deriveIntegrationOperationalStatus({
      isEnabled: true,
      hasSecret: false,
      hasEnvFallback: true,
    });
    assert.equal(status, "configured_via_env");
  });

  it("flags enabled rows that lack both DB and env credentials", () => {
    assert.equal(
      deriveIntegrationOperationalStatus({
        isEnabled: true,
        hasSecret: false,
        hasEnvFallback: false,
      }),
      "enabled_missing_credentials"
    );
  });

  it("reports not_configured when nothing is present", () => {
    assert.equal(
      deriveIntegrationOperationalStatus({
        isEnabled: false,
        hasSecret: false,
        hasEnvFallback: false,
      }),
      "not_configured"
    );
  });
});
