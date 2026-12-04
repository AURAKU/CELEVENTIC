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

const REDACTED = "[REDACTED]";

/** Object keys whose VALUE is never exported, regardless of content. */
const SENSITIVE_KEY =
  /secret|token|passw(?:or)?d|authorization|credential|cookie|api[-_]?key|private[-_]?key|access[-_]?key|auth[-_]?key|signing|signature|hmac|pairing|session|bearer|x-celeyou-(?:workstation-secret|session-token)/i;

/** Sensitive VALUE shapes that can appear inside free-text strings (messages, logs, stack traces, headers). */
const VALUE_PATTERNS: Array<[RegExp, string]> = [
  [/-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g, "[REDACTED_PRIVATE_KEY]"],
  [/\b(Bearer|Basic|Digest|Token)\s+[A-Za-z0-9._~+/=-]{6,}/gi, "$1 [REDACTED]"],
  [/(authorization|proxy-authorization|x-celeyou-[a-z-]+|cookie|set-cookie)(\s*[:=]\s*)[^\r\n,;"']+/gi, "$1$2[REDACTED]"],
  [/\b(pairing[\s_-]?code|pairing|secret|token|password|passwd|signing[\s_-]?key|api[\s_-]?key)(\s*[:=]\s*)["']?[^\s"',;]+/gi, "$1$2[REDACTED]"],
  [/\bcy(?:ws|ss)_[A-Za-z0-9_-]+/g, "[REDACTED_TOKEN]"],
  [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, "[REDACTED_JWT]"],
  [/\b[a-f0-9]{48,}\b/gi, "[REDACTED_HEX]"], // HMAC signatures / raw keys (card UIDs and serials are far shorter)
  [/(\/Users\/|\/home\/|[A-Za-z]:\\Users\\)[^\/\\\s"']+/g, "$1[USER]"], // OS account names
];

const MAX_REDACTION_DEPTH = 16;

export function redactAgentDiagnosticPayload<T>(value: T, depth = 0): T {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") {
    let out: string = value;
    for (const [re, rep] of VALUE_PATTERNS) out = out.replace(re, rep);
    return out as unknown as T;
  }
  if (depth > MAX_REDACTION_DEPTH) return REDACTED as unknown as T;
  if (Array.isArray(value)) {
    return value.map((item) => redactAgentDiagnosticPayload(item, depth + 1)) as unknown as T;
  }
  if (value instanceof Error) {
    return {
      name: value.name,
      message: redactAgentDiagnosticPayload(value.message, depth + 1),
    } as unknown as T;
  }
  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      out[k] = SENSITIVE_KEY.test(k) ? REDACTED : redactAgentDiagnosticPayload(v, depth + 1);
    }
    return out as T;
  }
  return value;
}
