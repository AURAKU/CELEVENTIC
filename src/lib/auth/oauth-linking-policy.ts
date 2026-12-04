/**
 * Hardened OAuth account-linking policy (Phase 10.1B).
 *
 * Prevents pre-account / email-collision account takeover that was previously
 * possible under `allowDangerousEmailAccountLinking: true`.
 */

export interface OAuthLinkingPolicyInput {
  provider: string;
  providerEmailVerified: boolean;
  normalizedEmail: string | null;
  existingUser: {
    id: string;
    status: string;
    hasPasswordHash: boolean;
    hasLinkedProviderAccount: boolean;
  } | null;
}

export interface OAuthLinkingPolicyDecision {
  allowed: boolean;
  reason?:
    | "UNVERIFIED_OAUTH_EMAIL"
    | "ACCOUNT_SUSPENDED"
    | "EMAIL_COLLISION_REQUIRES_EXPLICIT_LINK";
  safeErrorCode?: string;
}

export function evaluateOAuthSignInPolicy(
  input: OAuthLinkingPolicyInput
): OAuthLinkingPolicyDecision {
  if (!input.normalizedEmail || !input.providerEmailVerified) {
    return {
      allowed: false,
      reason: "UNVERIFIED_OAUTH_EMAIL",
      safeErrorCode: "OAuthEmailNotVerified",
    };
  }

  if (!input.existingUser) {
    return { allowed: true };
  }

  if (input.existingUser.status === "SUSPENDED") {
    return {
      allowed: false,
      reason: "ACCOUNT_SUSPENDED",
      safeErrorCode: "AccountSuspended",
    };
  }

  // Already explicitly linked to this OAuth provider — safe to sign in.
  if (input.existingUser.hasLinkedProviderAccount) {
    return { allowed: true };
  }

  // An existing account already owns this email (e.g. credentials/password account or
  // a different provider) without an explicit link to this provider.
  // Reject implicit linking to prevent email-collision account takeover.
  return {
    allowed: false,
    reason: "EMAIL_COLLISION_REQUIRES_EXPLICIT_LINK",
    safeErrorCode: "OAuthAccountNotLinked",
  };
}
