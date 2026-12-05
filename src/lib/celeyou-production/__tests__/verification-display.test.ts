import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { describeVerification } from "../verification-display";

describe("verification display", () => {
  it("keeps the four operator-visible states distinct", () => {
    const labels = ["AUTO_VERIFIED", "OPERATOR_ATTESTED", "UNVERIFIED", "VERIFICATION_FAILED"].map(
      (s) => describeVerification(s)
    );
    assert.deepEqual(
      labels.map((l) => l.label),
      ["AUTO_VERIFIED", "OPERATOR_ATTESTED", "VERIFICATION_PENDING", "VERIFICATION_FAILED"]
    );
    assert.equal(new Set(labels.map((l) => l.badgeClass)).size, 4, "each state must look different");
  });

  it("never presents an attestation or a pending card as machine-verified", () => {
    assert.notEqual(describeVerification("OPERATOR_ATTESTED").tone, "success");
    assert.notEqual(describeVerification("UNVERIFIED").tone, "success");
    assert.notEqual(describeVerification(null).tone, "success");
    assert.notEqual(describeVerification("anything-unknown").tone, "success");
  });

  it("treats the legacy FAILED value as VERIFICATION_FAILED", () => {
    assert.equal(describeVerification("FAILED").label, "VERIFICATION_FAILED");
  });
});
