/**
 * Shared vocabulary for the Celeventic Infrastructure Guardian.
 *
 * Engineering status and scheduling disposition are deliberately separate:
 * DEFERRED records when work is scheduled, never how far it has progressed.
 */

export const GUARDIAN_ENGINE_NAME = "celeventic-infrastructure-guardian";
export const GUARDIAN_ENGINE_VERSION = "1.0.0";

/**
 * VERIFIED     — implemented and proven by automated tests that ran on this branch.
 *                Engineering verification only; never production acceptance.
 * IMPLEMENTED  — code exists, verification incomplete.
 * DESIGNED     — architecture, contract, or procedure documented; nothing executable proven.
 * PARTIAL      — a separable part is implemented or verified, the rest is not.
 * BLOCKED      — cannot progress until a named prerequisite exists.
 * NOT_STARTED  — no engineering work exists.
 */
export const ENGINEERING_STATUSES = [
  "VERIFIED",
  "IMPLEMENTED",
  "DESIGNED",
  "PARTIAL",
  "BLOCKED",
  "NOT_STARTED",
] as const;

export type EngineeringStatus = (typeof ENGINEERING_STATUSES)[number];

export const SCHEDULING_DISPOSITIONS = ["ACTIVE", "DEFERRED"] as const;

export type SchedulingDisposition = (typeof SCHEDULING_DISPOSITIONS)[number];

/** Who is asking the guardian to act. Only "local-rehearsal" can ever authorize a restore. */
export type GuardianCallerContext = "local-rehearsal" | "production" | "unspecified";

export function parseCallerContext(raw: string | null | undefined): GuardianCallerContext {
  if (raw === "local-rehearsal") return "local-rehearsal";
  if (raw === "production") return "production";
  return "unspecified";
}

export function isEngineeringStatus(value: unknown): value is EngineeringStatus {
  return typeof value === "string" && (ENGINEERING_STATUSES as readonly string[]).includes(value);
}
