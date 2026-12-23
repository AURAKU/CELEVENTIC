import { normalizeGhanaPhone } from "@/lib/guest-import/contact";

/**
 * Shared country-aware identity helpers for registration, login, onboarding,
 * account updates, and password recovery.
 *
 * Lookup never rewrites stored User rows. New writes may canonicalize only when
 * the country is confident from the typed number or an explicit country hint.
 */

export type AuthIdentifierKind = "email" | "phone" | "empty";

export interface PhoneIdentityOptions {
  /** ISO-3166 alpha-2 or a calling code. Used only when the typed number has no country. */
  countryHint?: string | null;
}

export interface PhoneIdentityAnalysis {
  raw: string;
  compact: string;
  e164: string | null;
  ghanaConfident: boolean;
  internationalConfident: boolean;
  countryCallingCode: string | null;
  candidates: string[];
}

const ISO_CALLING_CODES: Record<string, string> = {
  GH: "233",
  NG: "234",
  US: "1",
  CA: "1",
  GB: "44",
  UK: "44",
  FR: "33",
  CN: "86",
  DE: "49",
  ZA: "27",
  KE: "254",
  CI: "225",
  TG: "228",
  BJ: "229",
  SN: "221",
  IN: "91",
  AE: "971",
  NL: "31",
  BE: "32",
  IT: "39",
  ES: "34",
  PT: "351",
};

function digitsOnly(value: string): string {
  return value.replace(/\D+/g, "");
}

function addCandidate(out: Set<string>, value: string | null | undefined): void {
  const trimmed = value?.trim();
  if (trimmed) out.add(trimmed);
}

export function classifyAuthIdentifier(input: string | null | undefined): AuthIdentifierKind {
  const trimmed = (input ?? "").trim();
  if (!trimmed) return "empty";
  if (trimmed.includes("@")) return "email";
  return "phone";
}

export function normalizeAuthEmail(input: string | null | undefined): string {
  return (input ?? "").trim().toLowerCase();
}

export function compactPhoneInput(input: string): string {
  return input.trim().replace(/[\s().-]/g, "");
}

export function callingCodeFromCountryHint(countryHint?: string | null): string | null {
  const hint = (countryHint ?? "").trim().toUpperCase();
  if (!hint) return null;
  if (ISO_CALLING_CODES[hint]) return ISO_CALLING_CODES[hint];
  if (/^\d{1,3}$/.test(hint)) return hint;
  return null;
}

function ghanaAliases(nationalNine: string, out: Set<string>): void {
  if (!/^\d{9}$/.test(nationalNine)) return;
  addCandidate(out, `0${nationalNine}`);
  addCandidate(out, `+233${nationalNine}`);
  addCandidate(out, `233${nationalNine}`);
  addCandidate(out, `00233${nationalNine}`);
}

function addInternationalForms(digits: string, out: Set<string>): void {
  if (digits.length < 8 || digits.length > 15) return;
  addCandidate(out, `+${digits}`);
  addCandidate(out, digits);
  addCandidate(out, `00${digits}`);
}

function ghanaNationalFromConfidentValue(value: string): string | null {
  const digits = digitsOnly(value);
  if (digits.startsWith("233") && digits.length === 12) return digits.slice(3);
  if (digits.length === 10 && digits.startsWith("0")) return digits.slice(1);
  if (digits.length === 9) return digits;
  return null;
}

/**
 * Analyse a typed phone into lookup candidates covering stored legacy forms
 * and international E.164. Ghana rewriting applies only when Ghana is confident.
 */
export function analyzePhoneIdentity(
  input: string | null | undefined,
  options?: PhoneIdentityOptions
): PhoneIdentityAnalysis | null {
  const raw = (input ?? "").trim();
  if (!raw || raw.includes("@")) return null;

  const compact = compactPhoneInput(raw);
  const out = new Set<string>();
  addCandidate(out, raw);
  addCandidate(out, compact);

  let digits = digitsOnly(compact);
  let explicitInternational = compact.startsWith("+");
  if (digits.startsWith("00") && digits.length >= 10) {
    digits = digits.slice(2);
    explicitInternational = true;
    addInternationalForms(digits, out);
  }

  const hintCode = callingCodeFromCountryHint(options?.countryHint);
  let ghanaConfident = false;
  let internationalConfident = false;
  let e164: string | null = null;
  let countryCallingCode: string | null = null;

  if (explicitInternational) {
    if (digits.startsWith("233") && digits.length === 12) {
      ghanaConfident = true;
      countryCallingCode = "233";
      e164 = `+${digits}`;
      ghanaAliases(digits.slice(3), out);
    } else if (digits.length >= 8 && digits.length <= 15) {
      internationalConfident = true;
      countryCallingCode = digits.startsWith("1") && digits.length >= 11 ? "1" : null;
      e164 = `+${digits}`;
      addInternationalForms(digits, out);
    }
  } else if (digits.startsWith("233") && digits.length === 12) {
    ghanaConfident = true;
    countryCallingCode = "233";
    e164 = `+${digits}`;
    ghanaAliases(digits.slice(3), out);
  } else {
    const ghana = normalizeGhanaPhone(compact || raw);
    const ghanaValue = ghana.normalized && ghana.value ? ghana.value : null;
    const hintIsGhana = hintCode === "233" || (options?.countryHint ?? "").trim().toUpperCase() === "GH";
    const hintIsForeign = Boolean(hintCode && hintCode !== "233");

    if (ghanaValue && !hintIsForeign) {
      ghanaConfident = true;
      countryCallingCode = "233";
      e164 = ghanaValue;
      const national = ghanaNationalFromConfidentValue(ghanaValue);
      if (national) ghanaAliases(national, out);
      addCandidate(out, ghanaValue);
    } else if (hintIsGhana && ghana.value && !ghana.invalid && ghana.value.startsWith("+233")) {
      ghanaConfident = true;
      countryCallingCode = "233";
      e164 = ghana.value;
      const national = ghanaNationalFromConfidentValue(ghana.value);
      if (national) ghanaAliases(national, out);
    } else if (hintIsForeign && hintCode) {
      internationalConfident = true;
      countryCallingCode = hintCode;
      let national = digits;
      if (national.startsWith(hintCode) && national.length > hintCode.length + 5) {
        e164 = `+${national}`;
      } else {
        if (national.startsWith("0")) national = national.slice(1);
        if (national.length >= 6 && national.length <= 14) {
          e164 = `+${hintCode}${national}`;
        }
      }
      if (e164) {
        addInternationalForms(e164.slice(1), out);
        if (national && !digits.startsWith("0")) addCandidate(out, `0${national}`);
      }
    } else if (digits.length >= 10 && digits.length <= 15 && !digits.startsWith("0")) {
      // Bare international digits without +. Do not invent a Ghana rewrite.
      internationalConfident = true;
      e164 = `+${digits}`;
      addInternationalForms(digits, out);
    }
  }

  return {
    raw,
    compact,
    e164,
    ghanaConfident,
    internationalConfident,
    countryCallingCode,
    candidates: [...out].filter((value) => value.length > 0),
  };
}

export function buildCredentialPhoneLookupCandidates(
  input: string,
  options?: PhoneIdentityOptions
): string[] {
  return analyzePhoneIdentity(input, options)?.candidates ?? [];
}

/**
 * Persist a canonical phone for NEW writes when the country is confident.
 * Existing production rows are never rewritten by this helper.
 */
export function canonicalizeSignupPhone(phone: string, options?: PhoneIdentityOptions): string {
  const analysis = analyzePhoneIdentity(phone, options);
  if (!analysis) return phone.trim();
  if (analysis.e164 && (analysis.ghanaConfident || analysis.internationalConfident)) {
    return analysis.e164;
  }
  return analysis.compact || phone.trim();
}

/** Stable rate-limit key spanning equivalent phone aliases. */
export function credentialPhoneRateLimitKey(input: string, options?: PhoneIdentityOptions): string {
  const analysis = analyzePhoneIdentity(input, options);
  if (!analysis) return input.trim();
  if (analysis.e164) return analysis.e164;
  return analysis.compact || input.trim();
}

export function distinctUsersById<T extends { id: string }>(rows: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const row of rows) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    out.push(row);
  }
  return out;
}

export function classifyIdentityMatchCount(distinctCount: number): "none" | "unique" | "ambiguous" {
  if (distinctCount <= 0) return "none";
  if (distinctCount === 1) return "unique";
  return "ambiguous";
}
