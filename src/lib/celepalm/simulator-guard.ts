/**
 * CelePalm hardware simulator is isolated to development and tests.
 * Production always uses the unconfigured adapter. Matching never authorizes a payment.
 */

export function isCelePalmSimulatorAllowed(
  env: { NODE_ENV?: string; CELEPALM_SIMULATOR?: string } = process.env
): boolean {
  if (env.NODE_ENV === "production") return false;
  if (env.CELEPALM_SIMULATOR === "0") return false;
  return env.NODE_ENV === "test" || env.NODE_ENV === "development" || env.CELEPALM_SIMULATOR === "1";
}

export const CELEPALM_SIMULATOR_PRODUCTION_REFUSAL =
  "The CelePalm research simulator is not available in production. Matching stays unconfigured and does not authorize a payment.";
