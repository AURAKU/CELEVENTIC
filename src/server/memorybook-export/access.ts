import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { MemoryBookExportError } from "./errors";
import type { AccessDecision, AccessPresentation, MemoryBookAccessMode, MemoryBookAccessPolicy } from "./types";

const SCRYPT_KEYLEN = 32;
const MAX_SECRET_LENGTH = 200;

export function hashAccessSecret(secret: string): string {
  if (secret.length < 1 || secret.length > MAX_SECRET_LENGTH) {
    throw new MemoryBookExportError("INVALID_INPUT", "Access secret length is not allowed.", 400);
  }
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(secret, salt, SCRYPT_KEYLEN).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyAccessSecret(secret: string | null | undefined, encoded: string | undefined): boolean {
  if (!secret || secret.length > MAX_SECRET_LENGTH || !encoded) return false;
  const parts = encoded.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const salt = parts[1];
  const hash = parts[2];
  if (!salt || !hash || !/^[0-9a-f]+$/i.test(hash)) return false;
  let actual: Buffer;
  try {
    actual = scryptSync(secret, salt, SCRYPT_KEYLEN);
  } catch {
    return false;
  }
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected);
}

export function createDownloadToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashDownloadToken(token) };
}

export function hashDownloadToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function downloadTokenMatches(token: string | null | undefined, hash: string | null | undefined): boolean {
  if (!token || !hash || !/^[0-9a-f]{64}$/i.test(hash)) return false;
  const actual = createHash("sha256").update(token).digest();
  const expected = Buffer.from(hash, "hex");
  if (expected.length !== actual.length) return false;
  return timingSafeEqual(actual, expected);
}

export function parseAccessPolicy(value: unknown): MemoryBookAccessPolicy {
  const record = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const mode = record.mode;
  if (mode !== "PUBLIC" && mode !== "FAMILY" && mode !== "PASSWORD" && mode !== "ADMISSION") {
    return { mode: "PASSWORD" };
  }
  // Document policy stores scrypt as passwordHash; the export mirror uses secretHash.
  // Accept either so a reader who unlocked with the publication password can download.
  const secretHash =
    typeof record.secretHash === "string"
      ? record.secretHash
      : typeof record.passwordHash === "string"
        ? record.passwordHash
        : undefined;
  const admissionSecretHashes = Array.isArray(record.admissionSecretHashes)
    ? record.admissionSecretHashes.filter((item): item is string => typeof item === "string" && item.length > 0)
    : undefined;
  return {
    mode,
    ...(secretHash ? { secretHash } : {}),
    ...(admissionSecretHashes && admissionSecretHashes.length > 0 ? { admissionSecretHashes } : {}),
  };
}

/**
 * Guest gate for the book, its media, and the PDF download.
 * PUBLIC never requires registration, a family code, a password, or admission.
 * FAMILY, PASSWORD, and ADMISSION fail closed when the verifier is missing or wrong.
 * An organizer session is a separate flag the route sets after checking the session;
 * it does not weaken PUBLIC and it does not replace the download token.
 */
export function decideMemoryBookAccess(
  policyInput: unknown,
  presented: AccessPresentation = {},
  options?: { organizerAuthorized?: boolean }
): AccessDecision {
  const policy = parseAccessPolicy(policyInput);
  if (policy.mode === "PUBLIC") {
    return { allowed: true, mode: "PUBLIC", reason: "PUBLIC" };
  }
  if (options?.organizerAuthorized) {
    return { allowed: true, mode: policy.mode, reason: "ORGANIZER" };
  }
  if (policy.mode === "FAMILY") {
    if (!presented.familyCode) return { allowed: false, mode: "FAMILY", reason: "MISSING_CREDENTIAL" };
    if (!verifyAccessSecret(presented.familyCode, policy.secretHash)) {
      return { allowed: false, mode: "FAMILY", reason: "INVALID_CREDENTIAL" };
    }
    return { allowed: true, mode: "FAMILY", reason: "FAMILY_OK" };
  }
  if (policy.mode === "PASSWORD") {
    if (!presented.password) return { allowed: false, mode: "PASSWORD", reason: "MISSING_CREDENTIAL" };
    if (!verifyAccessSecret(presented.password, policy.secretHash)) {
      return { allowed: false, mode: "PASSWORD", reason: "INVALID_CREDENTIAL" };
    }
    return { allowed: true, mode: "PASSWORD", reason: "PASSWORD_OK" };
  }
  return decideAdmission(policy.mode, policy, presented.admissionCredential);
}

function decideAdmission(
  mode: MemoryBookAccessMode,
  policy: MemoryBookAccessPolicy,
  credential: string | null | undefined
): AccessDecision {
  const hashes = policy.admissionSecretHashes ?? [];
  if (hashes.length === 0) {
    return { allowed: false, mode, reason: "ADMISSION_NOT_CONFIGURED" };
  }
  if (!credential) return { allowed: false, mode, reason: "MISSING_CREDENTIAL" };
  const matched = hashes.some((hash) => verifyAccessSecret(credential, hash));
  if (!matched) return { allowed: false, mode, reason: "INVALID_CREDENTIAL" };
  return { allowed: true, mode, reason: "ADMISSION_OK" };
}

export function assertMemoryBookAccess(
  policy: unknown,
  presented: AccessPresentation = {},
  options?: { organizerAuthorized?: boolean }
): AccessDecision {
  const decision = decideMemoryBookAccess(policy, presented, options);
  if (!decision.allowed) {
    throw new MemoryBookExportError(
      "ACCESS_DENIED",
      "This MemoryBook does not allow that credential.",
      403
    );
  }
  return decision;
}
