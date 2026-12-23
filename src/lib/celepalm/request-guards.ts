/**
 * CelePalm request guards.
 * Client match booleans, uploaded photos, and candidate-list requests are refused.
 */

import { CELEPALM_FORBIDDEN_STORED_FIELDS } from "@/lib/celepalm/consent-policy";

const FORBIDDEN = new Set<string>(CELEPALM_FORBIDDEN_STORED_FIELDS);

export type CelePalmGuardRefusal = {
  ok: false;
  code:
    | "CLIENT_MATCH_BOOLEAN_REJECTED"
    | "UPLOADED_PHOTO_IDENTIFICATION_REFUSED"
    | "BIOMETRIC_MATERIAL_REJECTED"
    | "CANDIDATE_LIST_REFUSED"
    | "INVALID_BODY";
  matched: false;
  authorizesPayments: false;
};

export function refuseCelePalmClientClaims(body: unknown): { ok: true } | CelePalmGuardRefusal {
  if (body == null) return { ok: true };
  if (typeof body !== "object" || Array.isArray(body)) {
    return {
      ok: false,
      code: "INVALID_BODY",
      matched: false,
      authorizesPayments: false,
    };
  }
  const row = body as Record<string, unknown>;
  if (
    "matched" in row ||
    "clientClaimedMatch" in row ||
    "verified" in row ||
    row.matched === true ||
    row.clientClaimedMatch === true
  ) {
    return {
      ok: false,
      code: "CLIENT_MATCH_BOOLEAN_REJECTED",
      matched: false,
      authorizesPayments: false,
    };
  }
  if ("candidates" in row || "gallery" in row || "identifyAll" in row) {
    return {
      ok: false,
      code: "CANDIDATE_LIST_REFUSED",
      matched: false,
      authorizesPayments: false,
    };
  }
  if ("photo" in row || "uploadedPhoto" in row || "imageBase64" in row || "palmImage" in row) {
    return {
      ok: false,
      code: "UPLOADED_PHOTO_IDENTIFICATION_REFUSED",
      matched: false,
      authorizesPayments: false,
    };
  }
  for (const key of Object.keys(row)) {
    if (FORBIDDEN.has(key)) {
      return {
        ok: false,
        code: "BIOMETRIC_MATERIAL_REJECTED",
        matched: false,
        authorizesPayments: false,
      };
    }
  }
  return { ok: true };
}
