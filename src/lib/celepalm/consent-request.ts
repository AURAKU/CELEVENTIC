import { CELEPALM_CONSENT_POLICY_VERSION, CELEPALM_FORBIDDEN_STORED_FIELDS } from "@/lib/celepalm/consent-policy";
import {
  attemptSyntheticCapture,
  biometricMaterialRefusal,
  type CelePalmSyntheticRefusal,
} from "@/lib/celepalm/synthetic-capture";

export type SessionLike = { user?: { id?: string | null } | null } | null | undefined;

const FORBIDDEN = new Set<string>(CELEPALM_FORBIDDEN_STORED_FIELDS);

export function requireSignedInUser(
  session: SessionLike,
  body: unknown
): { ok: true; userId: string } | { ok: false; status: 401 | 403; error: string } {
  const userId = session?.user?.id;
  if (typeof userId !== "string" || userId.length === 0) {
    return { ok: false, status: 401, error: "Unauthorized" };
  }
  if (body && typeof body === "object" && !Array.isArray(body) && "userId" in body) {
    const requested = (body as { userId?: unknown }).userId;
    if (requested !== userId) {
      return {
        ok: false,
        status: 403,
        error: "CelePalm consent applies only to the signed-in user.",
      };
    }
  }
  return { ok: true, userId };
}

export async function readJsonBody(
  req: Request
): Promise<{ ok: true; body: unknown } | { ok: false; error: string }> {
  const text = await req.text();
  if (!text.trim()) return { ok: true, body: {} };
  try {
    return { ok: true, body: JSON.parse(text) as unknown };
  } catch {
    return { ok: false, error: "Invalid JSON" };
  }
}

export function guardConsentBody(
  body: unknown
): { ok: true } | { ok: false; status: 400; error: string } {
  if (body == null) return { ok: true };
  if (typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, error: "Invalid consent body." };
  }
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (key === "userId") continue;
    if (FORBIDDEN.has(key)) {
      return {
        ok: false,
        status: 400,
        error: "Biometric material is not accepted and was not stored.",
      };
    }
    if (key === "policyVersion") {
      if (value !== CELEPALM_CONSENT_POLICY_VERSION) {
        return { ok: false, status: 400, error: "Unknown CelePalm consent policy version." };
      }
      continue;
    }
    return { ok: false, status: 400, error: "Unexpected consent field." };
  }
  return { ok: true };
}

export function guardCaptureBody(
  body: unknown
): { ok: true } | { ok: false; status: 400; refusal: CelePalmSyntheticRefusal } {
  if (body == null) return { ok: true };
  if (typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, status: 400, refusal: biometricMaterialRefusal() };
  }
  for (const [key, value] of Object.entries(body as Record<string, unknown>)) {
    if (key === "userId") continue;
    if (FORBIDDEN.has(key)) {
      return { ok: false, status: 400, refusal: biometricMaterialRefusal() };
    }
    if (key === "side") {
      if (value !== "LEFT" && value !== "RIGHT") {
        return {
          ok: false,
          status: 400,
          refusal: {
            ...attemptSyntheticCapture({ activeConsent: false }),
            reason: "Synthetic capture does not accept this request.",
          },
        };
      }
      continue;
    }
    return { ok: false, status: 400, refusal: biometricMaterialRefusal() };
  }
  return { ok: true };
}
