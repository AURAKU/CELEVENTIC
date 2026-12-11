import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isEcosystemFeatureEnabled,
  ECOSYSTEM_FEATURE_DEFINITIONS,
} from "@/lib/ecosystem/feature-flags";
import { CELEPALM_STATE_COPY, celepalmHandGuidanceCapability } from "@/lib/celepalm/camera-states";
import {
  CELEPALM_BIOMETRIC_MATCH_STATUS,
  CELEPALM_IDENTITY_METHODS,
} from "../../../../packages/contracts/src/celepalm";

describe("CelePalm foundations", () => {
  it("keeps camera and enrollment flags off by default", () => {
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celepalmCameraPreview.defaultEnabled, false);
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celepalmEnrollmentUi.defaultEnabled, false);
    assert.equal(isEcosystemFeatureEnabled("celepalmCameraPreview", {}), false);
    assert.equal(isEcosystemFeatureEnabled("celepalmEnrollmentUi", {}), false);
  });

  it("defines all required camera states with copy", () => {
    const required = [
      "INITIALIZING",
      "PERMISSION_REQUIRED",
      "PERMISSION_DENIED",
      "CAMERA_UNAVAILABLE",
      "SEARCHING_FOR_HAND",
      "HAND_DETECTED",
      "ADJUST_POSITION",
      "INSUFFICIENT_LIGHT",
      "CAPTURE_QUALITY_LOW",
      "READY_FOR_CAPTURE",
      "PROCESSING",
      "VERIFICATION_REQUIRED",
      "VERIFIED",
      "NOT_VERIFIED",
      "SESSION_EXPIRED",
      "UNSUPPORTED_DEVICE",
      "CANCELLED",
    ] as const;
    for (const s of required) {
      assert.ok(CELEPALM_STATE_COPY[s]?.length > 0);
    }
  });

  it("does not claim landmark matching or open-world ID", () => {
    assert.equal(celepalmHandGuidanceCapability(), "unsupported");
    assert.equal(CELEPALM_BIOMETRIC_MATCH_STATUS, "unavailable");
    assert.ok(CELEPALM_IDENTITY_METHODS.includes("PALM"));
  });
});
