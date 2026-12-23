import { rateLimitHighRisk, type RateLimitResult } from "@/lib/rate-limit";
import {
  classifyAuthIdentifier,
  credentialPhoneRateLimitKey,
  normalizeAuthEmail,
} from "@/lib/auth/phone-identity";

/** Same budget shape as forgot-password: per identifier, then per IP, one hour. */
export const CREDENTIALS_LOGIN_IDENTIFIER_LIMIT = 5;
export const CREDENTIALS_LOGIN_IP_LIMIT = 10;
export const CREDENTIALS_LOGIN_WINDOW_SECONDS = 60 * 60;

export const CREDENTIALS_LOGIN_LIMIT_MESSAGE = "Too many login attempts. Try again later.";
export const CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE =
  "Sign-in is temporarily unavailable. Please try again shortly.";

const IDENTIFIER_KEY_MAX = 200;

export type CredentialsLoginLimitDecision =
  | { ok: true }
  | { ok: false; failClosed: boolean; message: string };

type LoginLimiter = (
  key: string,
  limit: number,
  windowSeconds: number
) => Promise<Pick<RateLimitResult, "success" | "failClosed">>;

/**
 * Email matches verifyCredentials: trim + lowercase.
 * Phone uses the shared country-aware rate-limit key.
 */
export function normalizeLoginIdentifier(identifier: string | null | undefined): string {
  const trimmed = (identifier ?? "").trim();
  if (!trimmed) return "";
  const kind = classifyAuthIdentifier(trimmed);
  const normalized = kind === "email" ? normalizeAuthEmail(trimmed) : credentialPhoneRateLimitKey(trimmed);
  return normalized.slice(0, IDENTIFIER_KEY_MAX);
}

export function clientIpFromAuthHeaders(headers?: { [key: string]: unknown } | null): string {
  const forwarded = readHeader(headers, "x-forwarded-for").split(",")[0]?.trim() ?? "";
  if (forwarded) return forwarded.slice(0, IDENTIFIER_KEY_MAX);
  const realIp = readHeader(headers, "x-real-ip").trim();
  return (realIp || "anonymous").slice(0, IDENTIFIER_KEY_MAX);
}

function readHeader(
  headers: { [key: string]: unknown } | null | undefined,
  name: string
): string {
  if (!headers) return "";
  const raw = headers[name] ?? headers[name.toLowerCase()];
  if (Array.isArray(raw)) return typeof raw[0] === "string" ? raw[0] : "";
  return typeof raw === "string" ? raw : "";
}

export function decideCredentialsLoginLimit(
  results: Array<Pick<RateLimitResult, "success" | "failClosed">>
): CredentialsLoginLimitDecision {
  if (results.some((result) => result.success === false && result.failClosed)) {
    return { ok: false, failClosed: true, message: CREDENTIALS_LOGIN_UNAVAILABLE_MESSAGE };
  }
  if (results.some((result) => result.success === false)) {
    return { ok: false, failClosed: false, message: CREDENTIALS_LOGIN_LIMIT_MESSAGE };
  }
  return { ok: true };
}

/**
 * Counts the attempt before any password check. The limiter never receives the password.
 * High-risk: production without Redis fails closed inside rateLimitHighRisk.
 */
export async function enforceCredentialsLoginLimit(
  input: { ip: string; identifier: string | null | undefined },
  limit: LoginLimiter = rateLimitHighRisk
): Promise<CredentialsLoginLimitDecision> {
  const ip = input.ip.trim() || "anonymous";
  const normalized = normalizeLoginIdentifier(input.identifier);
  const checks: Array<Pick<RateLimitResult, "success" | "failClosed">> = [];

  if (normalized) {
    checks.push(
      await limit(
        `credentials-login:${normalized}`,
        CREDENTIALS_LOGIN_IDENTIFIER_LIMIT,
        CREDENTIALS_LOGIN_WINDOW_SECONDS
      )
    );
  }
  checks.push(
    await limit(
      `credentials-login-ip:${ip}`,
      CREDENTIALS_LOGIN_IP_LIMIT,
      CREDENTIALS_LOGIN_WINDOW_SECONDS
    )
  );

  return decideCredentialsLoginLimit(checks);
}
