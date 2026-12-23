import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { assessCelePalmCameraCapability } from "@/lib/celepalm/camera-capability";
import { assessCelePalmCaptureQuality } from "@/lib/celepalm/camera-quality";
import { attemptCelePalmPublicDiscovery, celePalmPublicOneToManyEnabled, evaluateCelePalmDiscoveryGates } from "@/lib/celepalm/discovery";
import { evaluateCelePalmEnrollmentGate } from "@/lib/celepalm/enrollment-gate";
import { attemptCelePalmMerchantAssistedScan } from "@/lib/celepalm/merchant-scan";
import { attemptCelePalmPaymentRecipientDiscovery, recipientPalmNeverAuthorizesDebit } from "@/lib/celepalm/payment-journey";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";
import { runCelePalmFailClosedPipeline } from "@/lib/celepalm/scanner-pipeline";
import { attemptCelePalmTerminalPaymentAuthorization, CELEPALM_TERMINAL_PAYMENT_POLICY } from "@/lib/celepalm/terminal-payment";
import { CELEPALM_TECHNOLOGY_DECISION, celepalmValidatedSmartphoneMatcherAvailable } from "@/lib/celepalm/technology-decision";
import { readFileSync } from "node:fs";
import path from "node:path";

function solidFrame(width: number, height: number, rgb: [number, number, number]) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 4] = rgb[0];
    data[i * 4 + 1] = rgb[1];
    data[i * 4 + 2] = rgb[2];
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

describe("Assignment 10 CelePalm mobile fail-closed behaviour", () => {
  it("requires HTTPS and MediaDevices without claiming default camera recognition", () => {
    const insecure = assessCelePalmCameraCapability({
      isBrowser: true,
      isSecureContext: false,
      hasMediaDevices: true,
      hasGetUserMedia: true,
    });
    assert.equal(insecure.supported, false);
    assert.equal(insecure.reason, "INSECURE_CONTEXT");
    assert.equal(insecure.defaultCameraAppRecognizesCelePalm, false);
    const ok = assessCelePalmCameraCapability({
      isBrowser: true,
      isSecureContext: true,
      hasMediaDevices: true,
      hasGetUserMedia: true,
    });
    assert.equal(ok.supported, true);
  });

  it("treats lighting and blur as guidance, never identity", () => {
    const dark = assessCelePalmCaptureQuality({ frame: solidFrame(32, 32, [8, 8, 8]) });
    assert.equal(dark.identityVerified, false);
    assert.equal(dark.handLandmarksUsed, false);
    assert.equal(dark.guidanceState, "INSUFFICIENT_LIGHT");
    const flat = assessCelePalmCaptureQuality({ frame: solidFrame(32, 32, [120, 120, 120]) });
    assert.equal(flat.identityVerified, false);
    assert.equal(flat.sharpnessOk, false);
  });

  it("rejects client match booleans and uploaded-photo identification", () => {
    const claimed = refuseCelePalmClientClaims({ matched: true });
    assert.equal(claimed.ok, false);
    if (!claimed.ok) assert.equal(claimed.code, "CLIENT_MATCH_BOOLEAN_REJECTED");
    const photo = refuseCelePalmClientClaims({ uploadedPhoto: "abc" });
    assert.equal(photo.ok, false);
    if (!photo.ok) assert.equal(photo.code, "UPLOADED_PHOTO_IDENTIFICATION_REFUSED");
    const gallery = refuseCelePalmClientClaims({ candidates: [] });
    assert.equal(gallery.ok, false);
  });

  it("keeps public discovery and 1:N fail-closed with no profile", async () => {
    assert.equal(celePalmPublicOneToManyEnabled(), false);
    const result = await attemptCelePalmPublicDiscovery({ body: { captureAttempted: true } });
    assert.equal(result.matched, false);
    assert.equal(result.resolved, false);
    assert.equal(result.redirectUrl, null);
    assert.equal(result.profile, null);
    assert.equal(result.candidates, null);
    assert.equal(result.publicOneToMany, false);
    assert.equal(result.authorizesPayments, false);
    const gates = evaluateCelePalmDiscoveryGates({
      credentialActive: true,
      publicDiscoveryOptIn: true,
      profilePublished: true,
      entitlementActive: true,
      revoked: false,
      suspended: false,
      actionPermitted: true,
      challengeValid: true,
      privacySatisfied: true,
    });
    assert.equal(gates.permitted, true);
  });

  it("does not enroll without ownership, consent, and step-up, and never writes a template", () => {
    const thirdParty = evaluateCelePalmEnrollmentGate({
      signedInUserId: "user-a",
      requestedUserId: "user-b",
      consentActive: true,
      stepUpSatisfied: true,
    });
    assert.equal(thirdParty.reason, "THIRD_PARTY_ENROLLMENT_REFUSED");
    const noStepUp = evaluateCelePalmEnrollmentGate({
      signedInUserId: "user-a",
      consentActive: true,
      stepUpSatisfied: false,
    });
    assert.equal(noStepUp.reason, "STEP_UP_REQUIRED");
    const gated = evaluateCelePalmEnrollmentGate({
      signedInUserId: "user-a",
      consentActive: true,
      stepUpSatisfied: true,
    });
    assert.equal(gated.allowedToAttempt, true);
    assert.equal(gated.templateWritten, false);
    assert.equal(gated.enrollmentCompleted, false);
    assert.equal(gated.reason, "MATCHER_NOT_CONFIGURED");
  });

  it("stops Scan Palm to Pay before any debit", async () => {
    const signedOut = await attemptCelePalmPaymentRecipientDiscovery({ signedIn: false });
    assert.equal(signedOut.reason, "SIGN_IN_REQUIRED");
    const signedIn = await attemptCelePalmPaymentRecipientDiscovery({
      signedIn: true,
      body: { captureAttempted: true },
    });
    assert.equal(signedIn.recipientResolved, false);
    assert.equal(signedIn.paymentCreated, false);
    assert.equal(signedIn.paymentExecuted, false);
    assert.equal(signedIn.debitAuthorized, false);
    assert.equal(signedIn.recipientPalmAuthorizesDebit, false);
    assert.equal(recipientPalmNeverAuthorizesDebit(), false);
  });

  it("prevents a merchant scan from debiting a customer", async () => {
    const result = await attemptCelePalmMerchantAssistedScan({
      merchantSignedIn: true,
      body: { captureAttempted: true },
    });
    assert.equal(result.merchantScanCanDebit, false);
    assert.equal(result.debitAuthorized, false);
    assert.equal(result.paymentRequestCreated, false);
    assert.equal(result.customerMustAuthorize, true);
  });

  it("keeps terminal biometric payment authorization disabled", () => {
    assert.equal(CELEPALM_TERMINAL_PAYMENT_POLICY.biometricPaymentAuthorizationEnabled, false);
    const attempt = attemptCelePalmTerminalPaymentAuthorization({
      matcherConfigured: true,
      livenessPassed: true,
    });
    assert.equal(attempt.authorized, false);
    assert.equal(attempt.settled, false);
    assert.equal(attempt.reason, "BIOMETRIC_PAYMENT_AUTHORIZATION_DISABLED");
  });

  it("separates scanner stages and documents no validated smartphone matcher", () => {
    const pipeline = runCelePalmFailClosedPipeline({ captureAttempted: true });
    assert.equal(pipeline.haltedAt, "RECOGNITION");
    assert.equal(pipeline.executed, false);
    assert.equal(pipeline.authorizationGranted, false);
    assert.equal(celepalmValidatedSmartphoneMatcherAvailable(), false);
    assert.equal(CELEPALM_TECHNOLOGY_DECISION.mediaPipeAdded, false);
    assert.equal(CELEPALM_TECHNOLOGY_DECISION.rgbEqualsPalmVein, false);
    assert.equal(CELEPALM_TECHNOLOGY_DECISION.handLandmarksAreIdentity, false);
  });

  it("wires Universal Scanner CelePalm mode without removing QR resolve", () => {
    const src = readFileSync(path.join(process.cwd(), "src/components/ecosystem/universal-scanner-client.tsx"), "utf8");
    assert.match(src, /\/api\/scan\/resolve/);
    assert.match(src, /QrCameraScanner/);
    assert.match(src, /CelePalmCameraPreview/);
    assert.match(src, /scannerModePalm/);
  });
});
