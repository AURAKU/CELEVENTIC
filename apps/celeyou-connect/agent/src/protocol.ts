import { createHmac, timingSafeEqual } from "node:crypto";

export const APPROVED_NFC_HOSTS = new Set([
  "celeventic.com",
  "www.celeventic.com",
  "celeventic.org",
  "www.celeventic.org",
  "celeventic.online",
  "www.celeventic.online",
]);

export type SignedCommandEnvelope = {
  commandId: string;
  workstationId: string;
  jobId?: string | null;
  physicalCardId?: string | null;
  operation: string;
  expectedUrl?: string | null;
  nonce: string;
  expiresAtIso: string;
  signature: string;
};

export function assertApprovedCommandNfcDestination(url: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    throw new Error("DESTINATION_INVALID: Malformed NFC destination URL.");
  }
  if (parsed.protocol !== "https:" || !APPROVED_NFC_HOSTS.has(parsed.hostname.toLowerCase())) {
    throw new Error("DESTINATION_INVALID: Untrusted host or non-HTTPS scheme.");
  }
  const parts = parsed.pathname.split("/").filter(Boolean);
  if (parsed.search || parsed.hash || parts[0] !== "n" || parts.length !== 2) {
    throw new Error("DESTINATION_INVALID: Physical cards require clean /n/{token} path.");
  }
  return parsed.toString();
}

export function verifySignedCommand(
  envelope: SignedCommandEnvelope,
  commandSigningKey: string,
  seenNonces: Set<string>,
  now = new Date()
): { ok: true } | { ok: false; reason: "EXPIRED" | "REPLAYED" | "INVALID_SIGNATURE" } {
  if (seenNonces.has(envelope.nonce)) {
    return { ok: false, reason: "REPLAYED" };
  }
  const expiresMs = Date.parse(envelope.expiresAtIso);
  if (!Number.isFinite(expiresMs) || expiresMs <= now.getTime()) {
    return { ok: false, reason: "EXPIRED" };
  }

  const canonical = JSON.stringify([
    envelope.commandId,
    envelope.workstationId,
    envelope.jobId ?? "",
    envelope.physicalCardId ?? "",
    envelope.operation,
    envelope.expectedUrl ?? "",
    envelope.nonce,
    envelope.expiresAtIso,
  ]);

  const expectedHex = createHmac("sha256", commandSigningKey).update(canonical).digest("hex");
  const expectedBuf = Buffer.from(expectedHex, "hex");
  const actualBuf = Buffer.from(envelope.signature, "hex");
  if (expectedBuf.length !== actualBuf.length || !timingSafeEqual(expectedBuf, actualBuf)) {
    return { ok: false, reason: "INVALID_SIGNATURE" };
  }

  seenNonces.add(envelope.nonce);
  if (seenNonces.size > 2000) {
    const first = seenNonces.values().next().value;
    if (first) seenNonces.delete(first);
  }
  return { ok: true };
}

export function redactAgentDiagnosticPayload<T>(value: T): T {
  const SECRET_KEYS = /secret|token|password|authorization|credential|cookie|apikey|api_key|signingkey/i;
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    return value
      .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, "Bearer [REDACTED]")
      .replace(/cyws_[A-Za-z0-9_-]+/g, "cyws_[REDACTED]")
      .replace(/cyss_[A-Za-z0-9_-]+/g, "cyss_[REDACTED]") as unknown as T;
  }
  if (Array.isArray(value)) {
    return value.map((item) => redactAgentDiagnosticPayload(item)) as unknown as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SECRET_KEYS.test(k) ? "[REDACTED]" : redactAgentDiagnosticPayload(v);
    }
    return out as T;
  }
  return value;
}
