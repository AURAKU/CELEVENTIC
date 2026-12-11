import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  ECOSYSTEM_FEATURE_DEFINITIONS,
  isEcosystemFeatureEnabled,
} from "@/lib/ecosystem/feature-flags";
import { handleConsentAccept, handleSyntheticCapture } from "@/lib/celepalm/consent-handlers";
import { createMemoryConsentStore } from "@/lib/celepalm/consent-store";
import {
  CELEPALM_MATCHING_GATED_REASON,
  CELEPALM_CONSENT_ABSENT_REASON,
  honestEnrollmentStatus,
  attemptSyntheticCapture,
} from "@/lib/celepalm/synthetic-capture";
import { CELEPALM_BIOMETRIC_MATCH_STATUS } from "../../../../packages/contracts/src/celepalm";

const session = { user: { id: "user-a" } };

describe("CelePalm synthetic capture refusal", () => {
  it("refuses when consent is absent and writes nothing", () => {
    const store = createMemoryConsentStore();
    const outcome = handleSyntheticCapture(session, { side: "LEFT" }, store);
    assert.equal(outcome.status, 200);
    if (outcome.status !== 200) return;
    assert.deepEqual(outcome.body, attemptSyntheticCapture({ activeConsent: false }));
    assert.equal(outcome.body.status, "refused");
    assert.equal(outcome.body.availability, "unavailable");
    assert.equal(outcome.body.availability, CELEPALM_BIOMETRIC_MATCH_STATUS);
    assert.equal(outcome.body.reason, CELEPALM_CONSENT_ABSENT_REASON);
    assert.equal(outcome.body.hardware, "synthetic");
    assert.equal(outcome.body.templateWritten, false);
    assert.equal(outcome.body.cameraInvoked, false);
    assert.equal(outcome.body.verified, false);
    assert.equal(store.read().length, 0);
  });

  it("still refuses when consent is present because biometric matching is gated", () => {
    const store = createMemoryConsentStore();
    const accepted = handleConsentAccept(session, {}, store, new Date("2026-12-10T00:00:00.000Z"));
    assert.equal(accepted.status, 200);
    const before = JSON.stringify(store.read());
    const outcome = handleSyntheticCapture(session, { side: "RIGHT" }, store);
    assert.equal(outcome.status, 200);
    if (outcome.status !== 200) return;
    assert.equal(outcome.body.status, "refused");
    assert.equal(outcome.body.availability, "unavailable");
    assert.equal(outcome.body.reason, CELEPALM_MATCHING_GATED_REASON);
    assert.equal(outcome.body.templateWritten, false);
    assert.equal(outcome.body.cameraInvoked, false);
    assert.equal(outcome.body.verified, false);
    assert.equal(JSON.stringify(store.read()), before);
    assert.equal(store.read().length, 1);
    assert.equal(store.read()[0]?.withdrawnAt, null);
  });

  it("drops a posted image or template instead of storing it", () => {
    const store = createMemoryConsentStore();
    handleConsentAccept(session, {}, store, new Date("2026-12-10T00:00:00.000Z"));
    const before = JSON.stringify(store.read());
    const outcome = handleSyntheticCapture(
      session,
      { side: "LEFT", template: "SECRET-TEMPLATE", cameraFrame: "SECRET-FRAME", verified: true },
      store
    );
    assert.equal(outcome.status, 400);
    if (outcome.status !== 400) return;
    assert.equal(outcome.body.status, "refused");
    assert.equal(outcome.body.availability, "unavailable");
    assert.equal(outcome.body.templateWritten, false);
    assert.equal(outcome.body.cameraInvoked, false);
    assert.equal(outcome.body.verified, false);
    const encoded = JSON.stringify(outcome.body);
    assert.equal(encoded.includes("SECRET-TEMPLATE"), false);
    assert.equal(encoded.includes("SECRET-FRAME"), false);
    assert.equal(JSON.stringify(store.read()), before);
  });

  it("refuses anonymous capture and keeps enrollment UI off", () => {
    const store = createMemoryConsentStore();
    const outcome = handleSyntheticCapture(null, { userId: "user-a", side: "LEFT" }, store);
    assert.equal(outcome.status, 401);
    assert.equal(store.read().length, 0);

    const other = handleSyntheticCapture(session, { userId: "user-b", side: "LEFT" }, store);
    assert.equal(other.status, 403);
    assert.equal(store.read().length, 0);

    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celepalmEnrollmentUi.defaultEnabled, false);
    assert.equal(ECOSYSTEM_FEATURE_DEFINITIONS.celepalmCameraPreview.defaultEnabled, false);
    assert.equal(isEcosystemFeatureEnabled("celepalmEnrollmentUi", {}), false);
    assert.equal(isEcosystemFeatureEnabled("celepalmCameraPreview", {}), false);

    const message = honestEnrollmentStatus("LEFT", CELEPALM_MATCHING_GATED_REASON);
    assert.match(message, /LEFT enrollment refused: Biometric matching is gated\./);
    assert.match(message, /Real enrollment did not happen\. No palm was stored\./);
    assert.equal(/enrollment succeeded|palm enrolled|verified/i.test(message), false);

    const captureRoute = readFileSync(
      new URL("../../../app/api/v2/celepalm/capture/route.ts", import.meta.url),
      "utf8"
    );
    const captureSource = readFileSync(new URL("../synthetic-capture.ts", import.meta.url), "utf8");
    assert.match(captureRoute, /const session = await getSession\(\)/);
    assert.match(captureRoute, /handleSyntheticCapture\(session,/);
    assert.equal(/getUserMedia|mediaDevices/.test(captureRoute + captureSource), false);
  });
});
