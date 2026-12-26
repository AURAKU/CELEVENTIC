import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { interpretLocalCommand } from "@/services/celepocket/local-command";

describe("CelePocket CelePalm guidance", () => {
  it("guides setup without biometric mutation", () => {
    const parsed = interpretLocalCommand("how do i set up celepalm?");
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.action.kind, "celepalm_guidance");
      assert.equal(parsed.mutates, false);
    }
  });

  it("still refuses enroll from chat", () => {
    const parsed = interpretLocalCommand("enroll my palm");
    assert.equal(parsed.ok, false);
    if (!parsed.ok) assert.equal(parsed.category, "biometric");
  });
});