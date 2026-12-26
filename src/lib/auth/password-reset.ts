import { randomBytes } from "node:crypto";
import {
  CANONICAL_PUBLIC_ORIGIN,
  isDevLoopbackOrigin,
  isCanonicalPublicOrigin,
  isProductionPublicClass,
  previewOriginMatchesConfigured,
} from "@/lib/app-url";
import { sha256Hex } from "@/lib/crypto/sha256-hex";
import { normalizeAuthEmail } from "@/lib/auth/phone-identity";

export const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;
export const PASSWORD_RESET_MIN_LENGTH = 8;
export const PASSWORD_RESET_PUBLIC_MESSAGE =
  "If an account exists for that email, a reset link is on the way.";
export const PASSWORD_RESET_UNAVAILABLE_MESSAGE =
  "Password recovery is temporarily unavailable. Please retry shortly.";
export const PASSWORD_RESET_RATE_LIMIT_MESSAGE = "Too many reset attempts. Try again later.";

const IDENTIFIER_PREFIX = "pwdreset:";

export function normalizeResetEmail(value?: string | null): string {
  return normalizeAuthEmail(value);
}

export function passwordResetIdentifier(email: string): string {
  return `${IDENTIFIER_PREFIX}${normalizeResetEmail(email)}`;
}

export function isPasswordResetIdentifier(identifier: string): boolean {
  return identifier.startsWith(IDENTIFIER_PREFIX);
}

export function emailFromPasswordResetIdentifier(identifier: string): string {
  return identifier.slice(IDENTIFIER_PREFIX.length);
}

export function hashPasswordResetToken(token: string): string {
  return sha256Hex(token.trim());
}

export function newPasswordResetToken(): { token: string; tokenHash: string; expiresAt: Date } {
  const token = randomBytes(32).toString("base64url");
  return {
    token,
    tokenHash: hashPasswordResetToken(token),
    expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
  };
}

export function passwordResetTokenIsUsable(
  row: { expires: Date } | null | undefined,
  now = new Date()
): boolean {
  if (!row) return false;
  return row.expires.getTime() > now.getTime();
}

export function passwordMeetsResetPolicy(password: string): boolean {
  return password.trim().length >= PASSWORD_RESET_MIN_LENGTH;
}

/**
 * Origin placed in a password-reset email.
 * Production always uses the canonical site. A forged host is not emitted.
 * Development accepts only loopback with a port, or the canonical origin.
 */
export function approvedPasswordResetOrigin(origin: string, nodeEnv?: string): string {
  if (isProductionPublicClass(nodeEnv)) return CANONICAL_PUBLIC_ORIGIN;
  const trimmed = origin.trim().replace(/\/$/, "");
  if (
    isCanonicalPublicOrigin(trimmed) ||
    isDevLoopbackOrigin(trimmed) ||
    previewOriginMatchesConfigured(trimmed)
  ) {
    return trimmed;
  }
  throw new Error("Refusing to email a password reset link on an unapproved host.");
}

export function buildPasswordResetUrl(origin: string, token: string, nodeEnv?: string): string {
  const base = approvedPasswordResetOrigin(origin, nodeEnv);
  const url = `${base}/auth/reset-password?token=${encodeURIComponent(token)}`;
  if (isProductionPublicClass(nodeEnv) && !url.startsWith(`${CANONICAL_PUBLIC_ORIGIN}/`)) {
    throw new Error("Refusing to email a non-canonical password reset link.");
  }
  return url;
}
