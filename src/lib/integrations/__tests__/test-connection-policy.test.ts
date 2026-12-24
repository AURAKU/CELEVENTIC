import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { finalizeProviderTestResult } from "../test-connection-policy";
import { describePaystackMode } from "../paystack-keys";

describe("finalizeProviderTestResult", () => {
  it("keeps a successful probe when the provider is enabled", () => {
    const result = finalizeProviderTestResult(true, "PAYSTACK", {
      ok: true,
      message: "Paystack connection verified (test keys). Test keys are stored; this is not live money.",
    });
    assert.equal(result.ok, true);
  });

  it("does not report a disabled provider as operational after a successful probe", () => {
    const result = finalizeProviderTestResult(false, "PAYSTACK", {
      ok: true,
      message: "Paystack connection verified (test keys).",
    });
    assert.equal(result.ok, false);
    assert.match(result.message, /disabled/);
  });
});

describe("Paystack mode honesty", () => {
  it("labels test keys as test", () => {
    assert.equal(describePaystackMode("pk_test_abc", "sk_test_abc"), "test");
  });

  it("labels live keys as live without treating that as a completed live charge", () => {
    assert.equal(describePaystackMode("pk_live_abc", "sk_live_abc"), "live");
  });
});
