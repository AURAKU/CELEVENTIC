import { normalizeGhanaPhone } from "@/lib/guest-import/contact";

/**
 * Build phone values that may be stored on User.phone for a given login input.
 * Login must accept the same variants users type after register/import (0…, +233…, spaces).
 */
export function buildCredentialPhoneLookupCandidates(input: string): string[] {
  const trimmed = input.trim();
  if (!trimmed || trimmed.includes("@")) return [];

  const out = new Set<string>([trimmed]);
  const compact = trimmed.replace(/[\s()-]/g, "");
  if (compact) out.add(compact);

  for (const candidate of [trimmed, compact]) {
    if (!candidate) continue;
    const gh = normalizeGhanaPhone(candidate);
    if (gh.value) out.add(gh.value);
  }

  const cleaned = compact || trimmed;
  if (/^0\d{9}$/.test(cleaned)) {
    out.add(`+233${cleaned.slice(1)}`);
    out.add(`233${cleaned.slice(1)}`);
  } else if (/^\+233\d{9}$/.test(cleaned)) {
    out.add(`0${cleaned.slice(4)}`);
    out.add(cleaned.slice(1));
  } else if (/^233\d{9}$/.test(cleaned)) {
    out.add(`+${cleaned}`);
    out.add(`0${cleaned.slice(3)}`);
  }

  return [...out].filter((v) => v.length > 0);
}

/** Persist Ghana phones in E.164 when rules confidently apply. */
export function canonicalizeSignupPhone(phone: string): string {
  const trimmed = phone.trim();
  const gh = normalizeGhanaPhone(trimmed);
  return gh.value && gh.normalized ? gh.value : trimmed;
}

/** Stable rate-limit key for phone identifiers (matches lookup aliases). */
export function credentialPhoneRateLimitKey(input: string): string {
  const candidates = buildCredentialPhoneLookupCandidates(input);
  if (candidates.length === 0) return input.trim();
  const e164 = candidates.find((c) => /^\+233\d{9}$/.test(c));
  if (e164) return e164;
  return candidates.sort((a, b) => a.replace(/\s/g, "").length - b.replace(/\s/g, "").length)[0]!;
}