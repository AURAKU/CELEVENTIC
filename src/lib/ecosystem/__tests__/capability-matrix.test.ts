import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  ECOSYSTEM_CAPABILITIES,
  NATIVE_READINESS,
  publicEcosystemCapabilities,
} from "../capability-matrix";

describe("ecosystem capability matrix", () => {
  it("does not mark Find My, palm matching, or native BLE as web-ready", () => {
    const findNetworks = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "find-networks");
    const palm = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "palm-match");
    assert.equal(findNetworks?.lane, "BLOCKED_EXTERNAL");
    assert.equal(findNetworks?.web, false);
    assert.equal(palm?.lane, "BLOCKED_EXTERNAL");
    assert.equal(palm?.liveMoney, false);
    assert.equal(NATIVE_READINESS.web.bleBackground, "unsupported");
  });

  it("keeps CeleYou as identity and CeleWallet off a second live ledger claim", () => {
    const identity = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "you-identity");
    const wallet = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "pay-internal");
    assert.equal(identity?.product, "CeleYou");
    assert.equal(wallet?.liveMoney, false);
    assert.ok(publicEcosystemCapabilities().every((row) => row.label.length > 0));
  });

  it("records trusted sharing as verified software and palm simulator as non-production", () => {
    const share = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "find-share");
    const simulator = ECOSYSTEM_CAPABILITIES.find((row) => row.id === "palm-simulator");
    assert.equal(share?.lane, "IMPLEMENTED_VERIFIED");
    assert.equal(share?.liveMoney, false);
    assert.equal(simulator?.lane, "IMPLEMENTED_VERIFIED");
    assert.match(simulator?.note ?? "", /Production/);
  });
});
