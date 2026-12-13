import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { celefindPlaceholdersMatch, standardCardRecoveryFacts } from "../celefind";

describe("CeleFind recovery honesty", () => {
  it("keeps English, French, and Chinese copy", () => {
    assert.equal(celefindPlaceholdersMatch(), true);
  });

  it("does not grant GPS or a tracking network to a standard passive card", () => {
    const facts = standardCardRecoveryFacts();
    assert.equal(facts.passiveNfc, "VERIFIED");
    assert.equal(facts.qrRecovery, "VERIFIED");
    assert.equal(facts.gps, "UNSUPPORTED");
    assert.equal(facts.bleNearbyDiscovery, "UNSUPPORTED");
    assert.equal(facts.appleFindMy, "UNSUPPORTED");
    assert.equal(facts.googleFindHub, "UNSUPPORTED");
  });
});
