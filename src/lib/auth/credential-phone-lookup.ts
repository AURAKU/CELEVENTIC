/**
 * Compatibility re-exports. Authoritative implementation is the shared
 * country-aware phone identity service.
 */
export {
  analyzePhoneIdentity,
  buildCredentialPhoneLookupCandidates,
  canonicalizeSignupPhone,
  classifyAuthIdentifier,
  classifyIdentityMatchCount,
  compactPhoneInput,
  credentialPhoneRateLimitKey,
  distinctUsersById,
  normalizeAuthEmail,
  type PhoneIdentityAnalysis,
  type PhoneIdentityOptions,
} from "@/lib/auth/phone-identity";
