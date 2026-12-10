import { guardCaptureBody, guardConsentBody, requireSignedInUser, type SessionLike } from "@/lib/celepalm/consent-request";
import {
  acceptCelePalmConsent,
  findActiveConsent,
  withdrawCelePalmConsent,
  type CelePalmConsentStore,
  type CelePalmStoredConsent,
} from "@/lib/celepalm/consent-store";
import { attemptSyntheticCapture, type CelePalmSyntheticRefusal } from "@/lib/celepalm/synthetic-capture";

export type ConsentAcceptOutcome =
  | { status: 401 | 403 | 400; body: { error: string } }
  | {
      status: 200;
      body: { active: true; created: boolean; record: CelePalmStoredConsent };
    };

export type ConsentWithdrawOutcome =
  | { status: 401 | 403 | 400; body: { error: string } }
  | {
      status: 200;
      body: { active: false; changed: boolean; record: CelePalmStoredConsent | null };
    };

export type CaptureOutcome =
  | { status: 401 | 403; body: { error: string } }
  | { status: 400 | 200; body: CelePalmSyntheticRefusal };

function gate(
  session: SessionLike,
  body: unknown
): { ok: true; userId: string } | { ok: false; status: 401 | 403 | 400; error: string } {
  const actor = requireSignedInUser(session, body);
  if (!actor.ok) return actor;
  const guarded = guardConsentBody(body);
  if (!guarded.ok) return { ok: false, status: guarded.status, error: guarded.error };
  return { ok: true, userId: actor.userId };
}

export function handleConsentAccept(
  session: SessionLike,
  body: unknown,
  store: CelePalmConsentStore,
  now?: Date
): ConsentAcceptOutcome {
  const actor = gate(session, body);
  if (!actor.ok) return { status: actor.status, body: { error: actor.error } };
  const before = store.read().length;
  const result = acceptCelePalmConsent(store, actor.userId, now);
  if (!result.created && store.read().length !== before) {
    throw new Error("Idempotent accept must not add another consent row.");
  }
  return {
    status: 200,
    body: { active: true, created: result.created, record: result.record },
  };
}

export function handleConsentWithdraw(
  session: SessionLike,
  body: unknown,
  store: CelePalmConsentStore,
  now?: Date
): ConsentWithdrawOutcome {
  const actor = gate(session, body);
  if (!actor.ok) return { status: actor.status, body: { error: actor.error } };
  const result = withdrawCelePalmConsent(store, actor.userId, now);
  return {
    status: 200,
    body: { active: false, changed: result.changed, record: result.record },
  };
}

/**
 * Synthetic capture. Reads consent, writes nothing, and never calls a camera.
 * Active consent still returns refused / unavailable because matching is gated.
 */
export function handleSyntheticCapture(
  session: SessionLike,
  body: unknown,
  store: CelePalmConsentStore
): CaptureOutcome {
  const actor = requireSignedInUser(session, body);
  if (!actor.ok) return { status: actor.status, body: { error: actor.error } };
  const guarded = guardCaptureBody(body);
  if (!guarded.ok) {
    return { status: guarded.status, body: guarded.refusal };
  }
  const before = JSON.stringify(store.read());
  const active = findActiveConsent(store, actor.userId) !== null;
  const refusal = attemptSyntheticCapture({ activeConsent: active });
  const after = JSON.stringify(store.read());
  if (before !== after) {
    throw new Error("Synthetic capture must not write a template, consent row, or camera frame.");
  }
  if (refusal.templateWritten || refusal.cameraInvoked || refusal.verified) {
    throw new Error("Synthetic capture must not write a template, call a camera, or set verified.");
  }
  return { status: 200, body: refusal };
}
