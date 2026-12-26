import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  CELEPALM_SHARE_DECISIONS,
  celePalmShareNeverReturnsClosestProfile,
  evaluateCelePalmShareAttempt,
} from "@/lib/celepalm/share-decision";
import {
  createOwnerShareSession,
  guestSharePreview,
  revokeOwnerShareSessions,
  verifyGuestShareAttempt,
} from "@/lib/celepalm/share-session";
import {
  createMemoryShareSessionStore,
  sanitizeShareSession,
} from "@/lib/celepalm/share-session-store";
import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import { CELEPALM_BIOMETRIC_MATCH_STATUS } from "../../../../packages/contracts/src/celepalm";
import { refuseCelePalmClientClaims } from "@/lib/celepalm/request-guards";

const goodQuality = {
  lightingOk: true,
  sharpnessOk: true,
  motionLow: true,
  framingOk: true,
};

const pendingSession = {
  status: "PENDING" as const,
  expiresAt: new Date("2026-12-26T12:00:00.000Z"),
  sharingEnabled: true,
  consentActive: true,
  ownerSuspended: false,
  profilePublished: true,
};

describe("CelePalm Share decision engine", () => {
  it("lists every required decision state", () => {
    for (const state of [
      "VERIFIED_MATCH",
      "INSUFFICIENT_QUALITY",
      "UNCERTAIN_MATCH",
      "NO_VERIFIED_MATCH",
      "CONFLICTING_FEATURES",
      "PRESENTATION_ATTACK_SUSPECTED",
      "SHARING_DISABLED",
      "SESSION_EXPIRED",
      "UNSUPPORTED_DEVICE",
      "SERVICE_UNAVAILABLE",
    ]) {
      assert.ok(CELEPALM_SHARE_DECISIONS.includes(state as (typeof CELEPALM_SHARE_DECISIONS)[number]));
    }
  });

  it("never returns a public URL while the matcher is unconfigured", () => {
    const result = evaluateCelePalmShareAttempt({
      now: new Date("2026-12-26T11:00:00.000Z"),
      session: pendingSession,
      captureAttempted: true,
      deviceSupported: true,
      quality: goodQuality,
      claimedHand: "LEFT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: false,
      matcher: {
        recognizes: false,
        authorizesPayments: false,
        matched: false,
        reason: "MATCHER_NOT_CONFIGURED",
      },
    });
    assert.equal(result.decision, "SERVICE_UNAVAILABLE");
    assert.equal(result.publicUrl, null);
    assert.equal(result.authorizesPayments, false);
    assert.equal(result.authorizesAuth, false);
    assert.equal(result.authorizesAdmission, false);
    assert.equal(result.templatesExposed, false);
  });

  it("refuses closest-profile fallbacks and payment authority", () => {
    assert.equal(celePalmShareNeverReturnsClosestProfile(), true);
    assert.equal(getCelePalmMatcher().recognizes, false);
    assert.equal(CELEPALM_BIOMETRIC_MATCH_STATUS, "unavailable");
  });

  it("expires, disables, and quality-gates before matching", () => {
    const expired = evaluateCelePalmShareAttempt({
      now: new Date("2026-12-26T13:00:00.000Z"),
      session: pendingSession,
      captureAttempted: true,
      deviceSupported: true,
      quality: goodQuality,
      claimedHand: "LEFT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: false,
      matcher: { recognizes: false, authorizesPayments: false, matched: false, reason: "MATCHER_NOT_CONFIGURED" },
    });
    assert.equal(expired.decision, "SESSION_EXPIRED");

    const disabled = evaluateCelePalmShareAttempt({
      now: new Date("2026-12-26T11:00:00.000Z"),
      session: { ...pendingSession, consentActive: false },
      captureAttempted: true,
      deviceSupported: true,
      quality: goodQuality,
      claimedHand: "LEFT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: false,
      matcher: { recognizes: false, authorizesPayments: false, matched: false, reason: "MATCHER_NOT_CONFIGURED" },
    });
    assert.equal(disabled.decision, "SHARING_DISABLED");

    const quality = evaluateCelePalmShareAttempt({
      now: new Date("2026-12-26T11:00:00.000Z"),
      session: pendingSession,
      captureAttempted: true,
      deviceSupported: true,
      quality: { ...goodQuality, lightingOk: false },
      claimedHand: "LEFT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: false,
      matcher: { recognizes: false, authorizesPayments: false, matched: false, reason: "MATCHER_NOT_CONFIGURED" },
    });
    assert.equal(quality.decision, "INSUFFICIENT_QUALITY");
  });

  it("flags conflicting hands and suspected presentation attacks", () => {
    const conflict = evaluateCelePalmShareAttempt({
      now: new Date("2026-12-26T11:00:00.000Z"),
      session: pendingSession,
      captureAttempted: true,
      deviceSupported: true,
      quality: goodQuality,
      claimedHand: "RIGHT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: false,
      matcher: { recognizes: false, authorizesPayments: false, matched: false, reason: "MATCHER_NOT_CONFIGURED" },
    });
    assert.equal(conflict.decision, "CONFLICTING_FEATURES");

    const spoof = evaluateCelePalmShareAttempt({
      now: new Date("2026-12-26T11:00:00.000Z"),
      session: pendingSession,
      captureAttempted: true,
      deviceSupported: true,
      quality: goodQuality,
      claimedHand: "LEFT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: true,
      matcher: { recognizes: false, authorizesPayments: false, matched: false, reason: "MATCHER_NOT_CONFIGURED" },
    });
    assert.equal(spoof.decision, "PRESENTATION_ATTACK_SUSPECTED");
  });
});

describe("CelePalm Share sessions", () => {
  const gates = {
    consentActive: true,
    sharingEnabled: true,
    ownerSuspended: false,
    profilePublished: true,
    cardId: "card-1",
  };

  it("creates a session-bound guest token without storing biometrics", () => {
    const store = createMemoryShareSessionStore();
    const created = createOwnerShareSession(store, "owner-a", gates);
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.session.mode, "SESSION_BOUND_VERIFICATION");
    assert.equal(created.session.purpose, "CELEYOU_PUBLIC_PROFILE_SHARE");
    assert.equal("palmImage" in created.session, false);
    const preview = guestSharePreview(store, created.session.guestToken);
    assert.ok(preview);
    assert.equal("ownerUserId" in preview, false);
    assert.equal("guestToken" in preview, false);
  });

  it("is idempotent for an unexpired pending session", () => {
    const store = createMemoryShareSessionStore();
    const first = createOwnerShareSession(store, "owner-a", gates);
    const second = createOwnerShareSession(store, "owner-a", gates);
    assert.equal(first.ok && second.ok, true);
    if (!first.ok || !second.ok) return;
    assert.equal(first.session.id, second.session.id);
    assert.equal(store.read().length, 1);
  });

  it("revokes sessions and refuses guest verify after revoke", () => {
    const store = createMemoryShareSessionStore();
    const created = createOwnerShareSession(store, "owner-a", gates);
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(revokeOwnerShareSessions(store, "owner-a"), 1);
    const result = verifyGuestShareAttempt(store, {
      guestToken: created.session.guestToken,
      captureAttempted: true,
      deviceSupported: true,
      quality: goodQuality,
      claimedHand: "LEFT",
      enrolledHand: "LEFT",
      presentationAttackSuspected: false,
      gates,
    });
    assert.equal(result.decision, "SHARING_DISABLED");
    assert.equal(result.publicUrl, null);
  });

  it("drops biometric payloads from stored rows", () => {
    assert.equal(
      sanitizeShareSession({
        id: "x",
        guestToken: "abcdefghijklmnop",
        ownerUserId: "owner-a",
        cardId: "card-1",
        status: "PENDING",
        purpose: "CELEYOU_PUBLIC_PROFILE_SHARE",
        mode: "SESSION_BOUND_VERIFICATION",
        createdAt: "2026-12-26T11:00:00.000Z",
        expiresAt: "2026-12-26T11:15:00.000Z",
        revokedAt: null,
        completedAt: null,
        attemptCount: 0,
        lastDecision: null,
        palmImage: "nope",
      }),
      null
    );
  });

  it("refuses client-claimed match bodies", () => {
    const refused = refuseCelePalmClientClaims({ matched: true, guestToken: "abcdefghijklmnop" });
    assert.equal(refused.ok, false);
  });
});
