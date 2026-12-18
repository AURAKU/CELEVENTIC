/**
 * WebAuthn relying-party configuration.
 * Production enrollment stays off until the founder confirms the RP ID.
 * Localhost origins are never accepted for public production.
 */

import { CANONICAL_PUBLIC_HOST, CANONICAL_PUBLIC_ORIGIN, isLocalHost } from "@/lib/app-url";

export type WebAuthnRelyingParty = {
  rpName: string;
  rpID: string;
  origins: string[];
  enrollmentEnabled: boolean;
  publicProduction: boolean;
};

function originFromUrl(value: string | undefined): string | null {
  if (!value?.trim()) return null;
  try {
    return new URL(value).origin;
  } catch {
    return null;
  }
}

export function isPublicProductionAuth(env: NodeJS.ProcessEnv = process.env): boolean {
  const origin = originFromUrl(env.NEXTAUTH_URL) ?? originFromUrl(env.NEXT_PUBLIC_APP_URL);
  return env.NODE_ENV === "production" && origin === CANONICAL_PUBLIC_ORIGIN;
}

export function getWebAuthnRelyingParty(env: NodeJS.ProcessEnv = process.env): WebAuthnRelyingParty {
  const publicProduction = isPublicProductionAuth(env);
  if (publicProduction) {
    const rpID = (env.CELE_WEBAUTHN_RP_ID ?? CANONICAL_PUBLIC_HOST).trim().toLowerCase();
    if (!rpID || isLocalHost(rpID) || rpID.includes("localhost")) {
      throw new Error("Production WebAuthn relying party ID cannot be localhost.");
    }
    return {
      rpName: "Celeventic",
      rpID,
      origins: [CANONICAL_PUBLIC_ORIGIN],
      enrollmentEnabled: env.CELE_WEBAUTHN_ENROLLMENT_ENABLED === "true",
      publicProduction: true,
    };
  }

  const configured = originFromUrl(env.NEXTAUTH_URL) ?? "http://localhost:3000";
  const origins = new Set<string>([
    configured,
    "http://localhost:3000",
    "http://127.0.0.1:3000",
  ]);
  const rpID = isLocalHost(new URL(configured).hostname) ? "localhost" : new URL(configured).hostname;
  return {
    rpName: "Celeventic",
    rpID,
    origins: [...origins],
    enrollmentEnabled: env.CELE_WEBAUTHN_ENROLLMENT_ENABLED !== "false",
    publicProduction: false,
  };
}

export function assertExpectedOrigin(origin: string, rp: WebAuthnRelyingParty): void {
  const normalized = origin.trim().replace(/\/$/, "");
  if (rp.publicProduction && /localhost|127\.0\.0\.1|\[::1\]/i.test(normalized)) {
    throw new Error("Localhost origins are not permitted for production WebAuthn.");
  }
  if (!rp.origins.includes(normalized)) {
    throw new Error("Unexpected WebAuthn origin.");
  }
}
