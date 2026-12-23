import crypto from "crypto";
import type { UserRole, UserStatus } from "@prisma/client";

/**
 * Isolated service domains. Permissions across financial, messaging, location,
 * and admin domains MUST remain strictly independent so elevation in one
 * domain never silently grants access to another.
 */
export type ServiceDomain =
  | "identity"
  | "events"
  | "messaging"
  | "financial"
  | "location"
  | "commerce"
  | "production"
  | "admin";

export type VerifiedIdentityLevel =
  | "UNVERIFIED"
  | "EMAIL_OR_PHONE_VERIFIED"
  | "KYC_TIER_1"
  | "KYC_TIER_2"
  | "MERCHANT_VERIFIED";

export type MessagingPrivacyPolicy =
  | "EVERYONE"
  | "MESSAGE_REQUESTS"
  | "CONNECTIONS_ONLY"
  | "NOBODY";

export interface EcosystemActorContext {
  userId: string;
  role: UserRole;
  status: UserStatus;
  verifiedLevel: VerifiedIdentityLevel;
  twoFactorEnabled: boolean;
  /** Explicitly granted fine-grained scopes (never wildcards across private domains). */
  scopes: readonly string[];
}

export interface PrivacyConsentPreferences {
  messagingPolicy: MessagingPrivacyPolicy;
  allowPublicProfileMessage: boolean;
  allowPublicProfilePay: boolean;
  discoverableInSearch: boolean;
  /** When false (default), CeleMe never exposes online / last-seen to peers. */
  shareOnlinePresence: boolean;
  /** Minutes before browser local location cache auto-expires (0 = disabled). */
  locationCacheRetentionMinutes: number;
}

export const DEFAULT_PRIVACY_CONSENT_PREFERENCES: Readonly<PrivacyConsentPreferences> = {
  messagingPolicy: "MESSAGE_REQUESTS",
  allowPublicProfileMessage: true,
  allowPublicProfilePay: false,
  discoverableInSearch: true,
  shareOnlinePresence: false,
  locationCacheRetentionMinutes: 0,
};

export interface DomainAuthorizationDecision {
  allowed: boolean;
  reason?: string;
}

/**
 * Enforces strict separation between financial, messaging, location, and admin
 * permissions. Crucially, even SUPER_ADMIN / ADMIN roles do NOT receive
 * unrestricted access to private customer messages, balances, or location history.
 */
export function evaluateDomainAccess(input: {
  actor: EcosystemActorContext;
  domain: ServiceDomain;
  action: "read" | "write" | "admin_inspect";
  resourceOwnerUserId: string;
  hasExplicitShareGrant?: boolean;
  hasAuditedExceptionalApproval?: boolean;
}): DomainAuthorizationDecision {
  const { actor, domain, action, resourceOwnerUserId } = input;

  if (actor.status !== "ACTIVE") {
    return { allowed: false, reason: "Account is not active." };
  }

  const isOwner = actor.userId === resourceOwnerUserId;
  if (isOwner) {
    if (domain === "financial" && action === "write" && actor.verifiedLevel === "UNVERIFIED") {
      return { allowed: false, reason: "Identity verification is required for financial write actions." };
    }
    return { allowed: true };
  }

  if (domain === "location" && action === "read" && input.hasExplicitShareGrant) {
    return { allowed: true };
  }

  // Hard security boundary: administrators must NOT have unrestricted access to
  // private messages, customer wallet balances, or customer location histories.
  if (domain === "messaging" || domain === "location" || domain === "financial") {
    if (action === "admin_inspect") {
      if (input.hasAuditedExceptionalApproval && (actor.role === "SUPER_ADMIN" || actor.role === "ADMIN")) {
        return { allowed: true };
      }
      return {
        allowed: false,
        reason: `Unrestricted admin access to private ${domain} data is prohibited without an audited exceptional approval.`,
      };
    }
    return { allowed: false, reason: `Cross-account access to ${domain} is denied.` };
  }

  if (actor.role === "SUPER_ADMIN" || actor.role === "ADMIN") {
    return { allowed: true };
  }

  return { allowed: false, reason: "Insufficient permissions." };
}

/**
 * Validated, expiring HMAC-signed return-flow token for unauthenticated public
 * CeleYou profile visitors clicking "Message" (CeleMe) or "Connect", so intent
 * survives login safely without open-redirect or recipient-tampering risks.
 */
export interface PublicProfileReturnIntent {
  recipientUsername: string;
  action: "message" | "connect" | "request_info";
  issuedAtMs: number;
  expiresAtMs: number;
}

function returnFlowSecret(): string {
  return (
    process.env.NEXTAUTH_SECRET?.trim() ||
    process.env.ENCRYPTION_KEY?.trim() ||
    "celeventic-local-return-flow-secret"
  );
}

export function createPublicProfileReturnToken(
  input: { recipientUsername: string; action: PublicProfileReturnIntent["action"] },
  ttlSeconds = 600,
  nowMs = Date.now()
): string {
  const cleanUser = input.recipientUsername.trim().toLowerCase();
  if (!/^[a-z0-9._-]{2,64}$/.test(cleanUser)) {
    throw new Error("Invalid recipient username for return flow");
  }
  const payload: PublicProfileReturnIntent = {
    recipientUsername: cleanUser,
    action: input.action,
    issuedAtMs: nowMs,
    expiresAtMs: nowMs + Math.max(60, Math.min(1800, ttlSeconds)) * 1000,
  };
  const body = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto
    .createHmac("sha256", returnFlowSecret())
    .update(`celeme:return:${body}`)
    .digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPublicProfileReturnToken(
  token: string,
  nowMs = Date.now()
): { valid: true; intent: PublicProfileReturnIntent } | { valid: false; reason: string } {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "Malformed return token" };
  const [body, sig] = parts;
  const expected = crypto
    .createHmac("sha256", returnFlowSecret())
    .update(`celeme:return:${body}`)
    .digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Invalid return token signature" };
  }
  try {
    const intent = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PublicProfileReturnIntent;
    if (!intent.recipientUsername || !intent.expiresAtMs || intent.expiresAtMs <= nowMs) {
      return { valid: false, reason: "Return token has expired" };
    }
    return { valid: true, intent };
  } catch {
    return { valid: false, reason: "Corrupted return token payload" };
  }
}
