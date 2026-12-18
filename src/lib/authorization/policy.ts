/**
 * Configurable authorization policy.
 * Commercial amount thresholds are not invented here; existing CeleWallet
 * risk limits remain the financial policy source.
 */

export type AuthorizationPolicy = {
  requireUserVerification: boolean;
  paymentStepUp: "pin_or_passkey";
  newDeviceRequiresStepUp: boolean;
  recoveryRequiresExistingFactor: boolean;
};

export const DEFAULT_AUTHORIZATION_POLICY: AuthorizationPolicy = {
  requireUserVerification: true,
  paymentStepUp: "pin_or_passkey",
  newDeviceRequiresStepUp: true,
  recoveryRequiresExistingFactor: true,
};

export async function loadAuthorizationPolicy(): Promise<AuthorizationPolicy> {
  const { prisma } = await import("@/lib/prisma");
  const row = await prisma.authorizationPolicyRecord.findUnique({ where: { key: "default" } });
  if (!row) return DEFAULT_AUTHORIZATION_POLICY;
  try {
    return parseAuthorizationPolicy(JSON.parse(row.valueJson));
  } catch {
    return DEFAULT_AUTHORIZATION_POLICY;
  }
}

export function parseAuthorizationPolicy(raw: unknown): AuthorizationPolicy {
  if (!raw || typeof raw !== "object") return DEFAULT_AUTHORIZATION_POLICY;
  const value = raw as Partial<AuthorizationPolicy>;
  return {
    requireUserVerification: value.requireUserVerification !== false,
    paymentStepUp: "pin_or_passkey",
    newDeviceRequiresStepUp: value.newDeviceRequiresStepUp !== false,
    recoveryRequiresExistingFactor: value.recoveryRequiresExistingFactor !== false,
  };
}
