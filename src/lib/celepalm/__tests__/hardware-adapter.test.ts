import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { createSyntheticCelePalmAdapter } from "@/lib/celepalm/hardware-adapter";

describe("CelePalm hardware adapter synthetic harness", () => {
  const adapter = createSyntheticCelePalmAdapter();

  it("refuses colour-camera fixtures and never writes a template", async () => {
    const result = await adapter.capture({
      deviceSerial: "SYN-001",
      publicKeyRef: "pk-synth-001",
      nearInfrared: false,
      presentationAttackSuspected: false,
    });
    assert.equal(result.accepted, false);
    assert.equal(result.matched, false);
    assert.equal(result.templateWritten, false);
    assert.equal(result.authorizesPayments, false);
    assert.match(result.reason, /near-infrared/i);
  });

  it("refuses presentation-attack fixtures", async () => {
    const result = await adapter.capture({
      deviceSerial: "SYN-001",
      publicKeyRef: "pk-synth-001",
      nearInfrared: true,
      presentationAttackSuspected: true,
    });
    assert.equal(result.matched, false);
    assert.match(result.reason, /Presentation-attack/i);
  });

  it("refuses matching even for a well-formed near-infrared fixture", async () => {
    const result = await adapter.capture({
      deviceSerial: "SYN-002",
      publicKeyRef: "pk-synth-002",
      nearInfrared: true,
      presentationAttackSuspected: false,
    });
    assert.equal(result.accepted, false);
    assert.equal(result.live, false);
    assert.equal(result.matched, false);
    assert.equal(result.authorizesPayments, false);
    assert.match(result.reason, /MATCHER_NOT_CONFIGURED|refuses matching/i);
  });
});
