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
  });

  it("marks env credentials with DB toggle off as operational_via_env", () => {
    assert.equal(
      deriveIntegrationOperationalStatus({
        isEnabled: false,
        hasSecret: false,
        hasEnvFallback: true,
      }),
      "operational_via_env"
    );
    assert.equal(
      integrationOperationalLabel("operational_via_env"),
      "Operational via environment"
    );
  });

  it("does not force re-entry when env already supplies credentials", () => {
    const status = deriveIntegrationOperationalStatus({
      isEnabled: false,
      hasSecret: false,
      hasEnvFallback: true,
    });
    assert.notEqual(status, "not_configured");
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
