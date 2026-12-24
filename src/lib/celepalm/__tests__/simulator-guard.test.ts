import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCelePalmHardwareAdapter } from "@/lib/celepalm/hardware-adapter";
import { assessPalmResearchFrame } from "@/lib/celepalm/palm-research-harness";
import { isCelePalmSimulatorAllowed } from "@/lib/celepalm/simulator-guard";
import { getCeleFindHardwareAdapter } from "@/lib/ecosystem/celefind-hardware-adapter";

describe("CelePalm simulator isolation", () => {
  it("is off in production even when the simulator env flag is set", () => {
    assert.equal(
      isCelePalmSimulatorAllowed({ NODE_ENV: "production", CELEPALM_SIMULATOR: "1" }),
      false
    );
    assert.equal(isCelePalmSimulatorAllowed({ NODE_ENV: "test" }), true);
    assert.equal(isCelePalmSimulatorAllowed({ NODE_ENV: "development" }), true);
  });

  it("production adapter is unconfigured and never matches", async () => {
    const adapter = getCelePalmHardwareAdapter({ NODE_ENV: "production" });
    assert.equal(adapter.kind, "unconfigured");
    const result = await adapter.capture({
      deviceSerial: "SYN-001",
      publicKeyRef: "pk-synth-001",
      nearInfrared: true,
      presentationAttackSuspected: false,
    });
    assert.equal(result.matched, false);
    assert.equal(result.authorizesPayments, false);
    assert.equal(result.templateWritten, false);
    assert.equal(result.hardware, "unconfigured");
  });

  it("research framing in production still never verifies identity", () => {
    const observation = assessPalmResearchFrame({
      handDetected: true,
      lightingOk: true,
      motionLow: true,
      env: { NODE_ENV: "production" },
    });
    assert.equal(observation.identityVerified, false);
    assert.equal(observation.paymentAuthorized, false);
  });
});

describe("CeleFind hardware adapter", () => {
  it("refuses certified networks and never returns a location", () => {
    const adapter = getCeleFindHardwareAdapter();
    assert.equal(adapter.certified, false);
    assert.equal(adapter.liveLocation, false);
    const apple = adapter.invoke("apple");
    assert.equal(apple.available, false);
    assert.equal(apple.locationStored, false);
    assert.equal(apple.liveTracking, false);
  });
});
