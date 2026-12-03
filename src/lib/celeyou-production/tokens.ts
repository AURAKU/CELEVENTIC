import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import {
  celeYouNfcScanUrl,
  isCeleYouProductionGuestUrl,
  isReservedCeleYouShareToken,
} from "@/lib/digital-business-card/share-identity";
import { ProductionHubError } from "./errors";

/**
 * Generates an unguessable 128-bit+ public token for physical cards (/n/{token}).
 * Never derived from hardware UID, email, username, or sequential IDs.
 */
export function generatePhysicalCardPublicToken(): string {
  for (let i = 0; i < 8; i += 1) {
    const token = randomBytes(16).toString("base64url");
    if (!isReservedCeleYouShareToken(token) && token.length >= 20) {
      return token;
    }
  }
  throw new Error("Could not generate non-reserved physical card public token");
}

export function generateProductionSerialNumber(now = new Date()): string {
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, "0");
  const d = String(now.getUTCDate()).padStart(2, "0");
  const suffix = randomBytes(4).toString("hex").toUpperCase();
  return `CY-PRD-${y}${m}${d}-${suffix}`;
}

export function generateWorkstationPairingCode(): string {
  // 12 uppercase alphanumeric chars, easy to type, 60+ bits entropy with randomBytes
  const raw = randomBytes(9).toString("base64url").replace(/[^A-Za-z0-9]/g, "").toUpperCase();
  return raw.slice(0, 12).padEnd(12, "X");
}

export function generateWorkstationSecret(): string {
  return `cyws_${randomBytes(32).toString("base64url")}`;
}

export function generateCommandNonce(): string {
  return randomBytes(16).toString("hex");
}

export function buildApprovedPhysicalNfcUrl(publicToken: string, origin?: string): string {
  const clean = publicToken.trim();
  if (!clean || isReservedCeleYouShareToken(clean)) {
    throw new ProductionHubError("DESTINATION_INVALID", "Reserved or empty physical card token.");
  }
  const url = celeYouNfcScanUrl(clean, origin);
  assertApprovedProductionNfcUrl(url);
  return url;
}

export function assertApprovedProductionNfcUrl(url: string): string {
  const trimmed = url.trim();
  if (!isCeleYouProductionGuestUrl(trimmed)) {
    throw new ProductionHubError(
      "DESTINATION_INVALID",
      "NFC destination must be an approved HTTPS Celeventic guest URL."
    );
  }
  try {
    const parsed = new URL(trimmed);
    const parts = parsed.pathname.split("/").filter(Boolean);
    if (
      parsed.search ||
      parsed.hash ||
      parts[0] !== "n" ||
      parts.length !== 2 ||
      isReservedCeleYouShareToken(parts[1])
    ) {
      throw new ProductionHubError(
        "DESTINATION_INVALID",
        "Physical smart cards must encode a clean permanent /n/{publicToken} destination without query parameters."
      );
    }
    return parsed.toString();
  } catch (err) {
    if (err instanceof ProductionHubError) throw err;
    throw new ProductionHubError("DESTINATION_INVALID");
  }
}

export type SignedCommandEnvelopeInput = {
  commandId: string;
  workstationId: string;
  jobId?: string | null;
  physicalCardId?: string | null;
  operation: string;
  expectedUrl?: string | null;
  nonce: string;
  expiresAtIso: string;
};

function commandSigningSecret(): string {
  const explicit = process.env.CELEYOU_COMMAND_SIGNING_SECRET?.trim();
  if (explicit) return explicit;
  const nextAuth = process.env.NEXTAUTH_SECRET?.trim();
  if (nextAuth) {
    return createHmac("sha256", nextAuth).update("celeyou-connect-command-signing-v1").digest("hex");
  }
  if (process.env.NODE_ENV === "production") {
    throw new Error("CELEYOU_COMMAND_SIGNING_SECRET or NEXTAUTH_SECRET must be set in production");
  }
  return "celeyou-dev-command-signing-secret-do-not-use-in-prod";
}

/**
 * Derives a workstation-scoped HMAC command verification key without persisting
 * plaintext signing secrets in the database. Returned once at pairing over TLS.
 */
export function deriveWorkstationCommandKey(credentialHash: string): string {
  return createHmac("sha256", commandSigningSecret())
    .update(`ws-cmd-key-v1:${credentialHash}`)
    .digest("hex");
}

function canonicalCommandString(input: SignedCommandEnvelopeInput): string {
  return JSON.stringify([
    input.commandId,
    input.workstationId,
    input.jobId ?? "",
    input.physicalCardId ?? "",
    input.operation,
    input.expectedUrl ?? "",
    input.nonce,
    input.expiresAtIso,
  ]);
}

export function signCommandEnvelope(
  input: SignedCommandEnvelopeInput,
  secretOverride?: string
): string {
  const key = secretOverride ?? commandSigningSecret();
  return createHmac("sha256", key).update(canonicalCommandString(input)).digest("hex");
}

export function verifyCommandEnvelope(
  input: SignedCommandEnvelopeInput,
  signature: string,
  options?: { now?: Date; secretOverride?: string }
): { ok: true } | { ok: false; reason: "EXPIRED" | "INVALID_SIGNATURE" } {
  const now = options?.now ?? new Date();
  const expiresMs = Date.parse(input.expiresAtIso);
  if (!Number.isFinite(expiresMs) || expiresMs <= now.getTime()) {
    return { ok: false, reason: "EXPIRED" };
  }
  const expected = signCommandEnvelope(input, options?.secretOverride);
  const a = Buffer.from(expected, "hex");
  const b = Buffer.from(signature, "hex");
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }
  return { ok: true };
}
