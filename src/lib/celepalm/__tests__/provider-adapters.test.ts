import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  identifyCelePalmOneToMany,
  listCelePalmProviderAdapters,
  verifyCelePalmOneToOne,
} from "@/lib/celepalm/provider-adapters";

describe("CelePalm provider adapters", () => {
  it("keeps all commercial matchers unconfigured", () => {
    const adapters = listCelePalmProviderAdapters();
    assert.equal(adapters.length, 3);
    for (const adapter of adapters) {
      assert.equal(adapter.healthy, false);
      assert.equal(adapter.matchingEnabled, false);
      assert.equal(adapter.identificationEnabled, false);
    }
  });

  it("rejects a client-supplied match boolean", () => {
    const result = verifyCelePalmOneToOne({
      subjectId: "user-1",
      deviceSerial: "DEV-1",
      challenge: "challenge",
      clientClaimedMatch: true,
    });
    assert.equal(result.matched, false);
    assert.equal(result.reason, "CLIENT_MATCH_BOOLEAN_REJECTED");
    assert.equal(result.authorizesPayments, false);
  });

  it("keeps 1:N identification gated", () => {
    const result = identifyCelePalmOneToMany();
    assert.equal(result.matched, false);
    assert.equal(result.reason, "IDENTIFICATION_GATED");
  });
});
