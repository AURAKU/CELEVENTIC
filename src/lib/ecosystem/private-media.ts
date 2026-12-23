import crypto from "crypto";

export type MediaScanStatus = "PENDING_SCAN" | "CLEAN" | "QUARANTINED" | "BLOCKED";

export const PRIVATE_MEDIA_MAX_BYTES: Readonly<Record<string, number>> = {
  "image/jpeg": 15 * 1024 * 1024,
  "image/png": 15 * 1024 * 1024,
  "image/webp": 15 * 1024 * 1024,
  "application/pdf": 25 * 1024 * 1024,
  "audio/ogg": 10 * 1024 * 1024,
  "audio/mpeg": 10 * 1024 * 1024,
  "audio/mp4": 10 * 1024 * 1024,
  "audio/webm": 10 * 1024 * 1024,
  "video/mp4": 50 * 1024 * 1024,
  "video/webm": 50 * 1024 * 1024,
};

/**
 * Detects true file type from leading magic bytes so spoofed Content-Type
 * headers or renamed executables cannot enter private attachment storage.
 */
export function detectFileSignature(buf: Uint8Array): string | null {
  if (buf.length < 4) return null;

  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf[0] === 0x52 &&
    buf[1] === 0x49 &&
    buf[2] === 0x46 &&
    buf[3] === 0x46 &&
    buf[8] === 0x57 &&
    buf[9] === 0x45 &&
    buf[10] === 0x42 &&
    buf[11] === 0x50
  ) {
    return "image/webp";
  }
  // PDF: %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return "application/pdf";
  }
  // Ogg / Opus: OggS
  if (buf[0] === 0x4f && buf[1] === 0x67 && buf[2] === 0x67 && buf[3] === 0x53) {
    return "audio/ogg";
  }
  // WebM / Matroska: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return "video/webm";
  }
  // MP4 / M4A: ....ftyp
  if (
    buf.length >= 8 &&
    buf[4] === 0x66 &&
    buf[5] === 0x74 &&
    buf[6] === 0x79 &&
    buf[7] === 0x70
  ) {
    return "video/mp4";
  }
  // MP3: ID3 or frame sync FF FB / FF F3 / FF F2
  if (
    (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) ||
    (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0)
  ) {
    return "audio/mpeg";
  }

  return null;
}

export function validatePrivateMediaUpload(input: {
  declaredMime: string;
  bytes: Uint8Array;
}): { ok: true; canonicalMime: string; sha256: string } | { ok: false; reason: string } {
  const declared = input.declaredMime.trim().toLowerCase();
  const maxBytes = PRIVATE_MEDIA_MAX_BYTES[declared];
  if (!maxBytes) {
    return { ok: false, reason: `Unsupported private media type: ${declared}` };
  }
  if (input.bytes.byteLength === 0) {
    return { ok: false, reason: "Empty file rejected." };
  }
  if (input.bytes.byteLength > maxBytes) {
    return { ok: false, reason: `File exceeds maximum allowed size (${maxBytes} bytes).` };
  }
  const detected = detectFileSignature(input.bytes);
  if (!detected) {
    return { ok: false, reason: "Unrecognized or unsafe binary file signature." };
  }
  // Allow audio/mp4 <-> video/mp4 (shared ISO BMFF ftyp container) and audio/webm <-> video/webm
  const compatible =
    detected === declared ||
    (detected === "video/mp4" && declared === "audio/mp4") ||
    (detected === "video/webm" && declared === "audio/webm");
  if (!compatible) {
    return {
      ok: false,
      reason: `File signature (${detected}) does not match declared MIME type (${declared}).`,
    };
  }
  const sha256 = crypto.createHash("sha256").update(input.bytes).digest("hex");
  return { ok: true, canonicalMime: declared, sha256 };
}

export function isMediaScanDeliverable(status: string): boolean {
  return status === "CLEAN";
}

export interface PrivateMediaAccessClaims {
  assetId: string;
  userId: string;
  expiresAtMs: number;
}

function mediaSigningKey(): Buffer {
  const master =
    process.env.ENCRYPTION_KEY?.trim() ||
    process.env.NEXTAUTH_SECRET?.trim() ||
    "celeventic-local-private-media-secret";
  return Buffer.from(
    crypto.hkdfSync("sha256", Buffer.from(master, "utf8"), Buffer.from("celeventic:media:v1"), Buffer.from("signed-access"), 32)
  );
}

/**
 * Mints a short-lived (max 5 minutes), user-bound, asset-bound HMAC token for
 * authenticated private media delivery.
 */
export function mintPrivateMediaToken(
  input: { assetId: string; userId: string; ttlSeconds?: number },
  nowMs = Date.now()
): string {
  const ttl = Math.max(15, Math.min(300, input.ttlSeconds ?? 120));
  const claims: PrivateMediaAccessClaims = {
    assetId: input.assetId,
    userId: input.userId,
    expiresAtMs: nowMs + ttl * 1000,
  };
  const body = Buffer.from(JSON.stringify(claims), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", mediaSigningKey()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

export function verifyPrivateMediaToken(
  token: string,
  expected: { assetId: string; userId?: string },
  nowMs = Date.now()
): { valid: true; claims: PrivateMediaAccessClaims } | { valid: false; reason: string } {
  const parts = token.split(".");
  if (parts.length !== 2) return { valid: false, reason: "Malformed media access token." };
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac("sha256", mediaSigningKey()).update(body).digest("base64url");
  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { valid: false, reason: "Invalid media access signature." };
  }
  try {
    const claims = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as PrivateMediaAccessClaims;
    if (claims.assetId !== expected.assetId) {
      return { valid: false, reason: "Token does not match requested asset." };
    }
    if (expected.userId && claims.userId !== expected.userId) {
      return { valid: false, reason: "Token is bound to a different account." };
    }
    if (!claims.expiresAtMs || claims.expiresAtMs <= nowMs) {
      return { valid: false, reason: "Media access token expired." };
    }
    return { valid: true, claims };
  } catch {
    return { valid: false, reason: "Corrupted media access claims." };
  }
}

export function privateMediaResponseHeaders(
  mimeType: string,
  contentLength: number,
  download = false
): Record<string, string> {
  return {
    "Content-Type": mimeType,
    "Content-Length": String(contentLength),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store, no-cache, must-revalidate, max-age=0",
    Pragma: "no-cache",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": download ? "attachment" : "inline",
    "Content-Encoding": "identity",
  };
}
