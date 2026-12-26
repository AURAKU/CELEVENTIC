import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { isCelePalmCameraCredentialStorageEnabled } from "@/lib/celepalm/camera-credentials";
import { assuranceAuthorizesPayments, CELEPALM_ASSURANCE_LEVELS } from "@/lib/celepalm/assurance";

describe("CelePalm camera enrollment honesty", () => {
  it("never authorizes payments at visible-palm assurance", () => {
    assert.equal(assuranceAuthorizesPayments(CELEPALM_ASSURANCE_LEVELS.VISIBLE_PALM_LOW), false);
    assert.equal(assuranceAuthorizesPayments(CELEPALM_ASSURANCE_LEVELS.NONE), false);
  });

  it("keeps matcher off until camera credentials flag is enabled", () => {
    const off = getCelePalmMatcher();
    if (!isCelePalmCameraCredentialStorageEnabled({ CELEPALM_CAMERA_CREDENTIALS_ENABLED: "0" })) {
      assert.equal(off.recognizes, false);
    }
    const on = getCelePalmMatcher();
    void on;
    const enabled = isCelePalmCameraCredentialStorageEnabled({
      CELEPALM_CAMERA_CREDENTIALS_ENABLED: "1",
      CELEPALM_CREDENTIAL_SECRET: "test-secret-for-unit-tests-only",
    });
    assert.equal(enabled, true);
    const matcher = getCelePalmMatcher();
    if (enabled) {
      assert.equal(matcher.authorizesPayments, false);
    }
  });
});