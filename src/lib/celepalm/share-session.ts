import { getCelePalmMatcher } from "@/lib/celepalm/matcher";
import {
  evaluateCelePalmShareAttempt,
  type CelePalmShareDecisionResult,
  type CelePalmShareHandSide,
  type CelePalmShareQuality,
} from "@/lib/celepalm/share-decision";
import {
  buildShareSession,
  CELEPALM_SHARE_MAX_ATTEMPTS,
  findShareSessionByToken,
  listOwnerShareSessions,
  publicShareSessionView,
  upsertShareSession,
  type CelePalmShareSessionRecord,
  type CelePalmShareSessionStore,
} from "@/lib/celepalm/share-session-store";

export type CelePalmShareOwnerGates = {
  consentActive: boolean;
  sharingEnabled: boolean;
  ownerSuspended: boolean;
  profilePublished: boolean;
  cardId: string;
};

export type CelePalmShareVerifyInput = {
  guestToken: string;
  captureAttempted: boolean;
  deviceSupported: boolean;
  quality: CelePalmShareQuality | null;
  claimedHand: CelePalmShareHandSide;
  enrolledHand: CelePalmShareHandSide | null;
  presentationAttackSuspected: boolean;
  now?: Date;
  gates: Omit<CelePalmShareOwnerGates, "cardId">;
};

export function createOwnerShareSession(
  store: CelePalmShareSessionStore,
  ownerUserId: string,
  gates: CelePalmShareOwnerGates,
  now = new Date()
): { ok: true; session: CelePalmShareSessionRecord } | { ok: false; reason: string } {
  if (!gates.consentActive || !gates.sharingEnabled) {
    return { ok: false, reason: "SHARING_DISABLED" };
  }
  if (gates.ownerSuspended) return { ok: false, reason: "CHANNEL_SUSPENDED" };
  if (!gates.profilePublished) return { ok: false, reason: "PROFILE_UNPUBLISHED" };
  if (!gates.cardId) return { ok: false, reason: "CARD_REQUIRED" };
  const active = listOwnerShareSessions(store, ownerUserId).find(
    (row) => row.status === "PENDING" && Date.parse(row.expiresAt) > now.getTime()
  );
  if (active) return { ok: true, session: active };
  const session = buildShareSession({ ownerUserId, cardId: gates.cardId, now });
  upsertShareSession(store, session);
  return { ok: true, session };
}

export function revokeOwnerShareSessions(
  store: CelePalmShareSessionStore,
  ownerUserId: string,
  now = new Date()
): number {
  const rows = store.read();
  let changed = 0;
  const next = rows.map((row) => {
    if (row.ownerUserId !== ownerUserId || row.status !== "PENDING") return row;
    changed += 1;
    return {
      ...row,
      status: "REVOKED" as const,
      revokedAt: now.toISOString(),
    };
  });
  if (changed) store.write(next);
  return changed;
}

export function guestSharePreview(
  store: CelePalmShareSessionStore,
  guestToken: string,
  now = new Date()
): ReturnType<typeof publicShareSessionView> | null {
  const record = findShareSessionByToken(store, guestToken);
  if (!record) return null;
  if (record.status === "PENDING" && Date.parse(record.expiresAt) <= now.getTime()) {
    const expired = { ...record, status: "EXPIRED" as const };
    upsertShareSession(store, expired);
    return publicShareSessionView(expired);
  }
  return publicShareSessionView(record);
}

export function verifyGuestShareAttempt(
  store: CelePalmShareSessionStore,
  input: CelePalmShareVerifyInput
): CelePalmShareDecisionResult & { sessionId: string | null } {
  const now = input.now ?? new Date();
  const record = findShareSessionByToken(store, input.guestToken);
  if (!record) {
    return {
      decision: "SESSION_EXPIRED",
      publicUrl: null,
      authorizesPayments: false,
      authorizesAuth: false,
      authorizesAdmission: false,
      templatesExposed: false,
      reason: "SESSION_NOT_FOUND",
      sessionId: null,
    };
  }

  const matcher = getCelePalmMatcher();
  const result = evaluateCelePalmShareAttempt({
    now,
    session: {
      status: record.status,
      expiresAt: new Date(record.expiresAt),
      sharingEnabled: input.gates.sharingEnabled,
      consentActive: input.gates.consentActive,
      ownerSuspended: input.gates.ownerSuspended,
      profilePublished: input.gates.profilePublished,
    },
    captureAttempted: input.captureAttempted,
    deviceSupported: input.deviceSupported,
    quality: input.quality,
    claimedHand: input.claimedHand,
    enrolledHand: input.enrolledHand,
    presentationAttackSuspected: input.presentationAttackSuspected,
    matcher: {
      recognizes: matcher.recognizes,
      authorizesPayments: false,
      matched: false,
      reason: "MATCHER_NOT_CONFIGURED",
    },
  });

  const attemptCount = record.attemptCount + 1;
  const exhausted = attemptCount >= CELEPALM_SHARE_MAX_ATTEMPTS;
  upsertShareSession(store, {
    ...record,
    attemptCount,
    lastDecision: result.decision,
    status: exhausted && record.status === "PENDING" ? "FAILED" : record.status,
  });

  return { ...result, sessionId: record.id };
}

export function ownerShareGuestPath(session: CelePalmShareSessionRecord): string {
  return `/share/palm/${session.guestToken}`;
}
