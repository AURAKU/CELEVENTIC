/**
 * MemoryBook QR.
 *
 * The payload is only the public URL `/memorybook/{publicId}`.
 * It is not an invitation QR, not an admission credential, and it never
 * includes page text, passwords, or family codes.
 * publicId stays stable when a later revision is published; this module
 * does not read the snapshot.
 */

const PUBLIC_ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{5,79}$/;

export class MemoryBookQrError extends Error {
  readonly code = "INVALID_PUBLIC_ID";

  constructor(message: string) {
    super(message);
    this.name = "MemoryBookQrError";
  }
}

export function assertMemoryBookPublicId(publicId: string): string {
  const id = publicId.trim();
  if (!PUBLIC_ID_PATTERN.test(id)) {
    throw new MemoryBookQrError(
      "MemoryBook publicId must be 6 to 80 letters, numbers, underscores, or hyphens."
    );
  }
  return id;
}

export function memoryBookPublicPath(publicId: string): string {
  const id = assertMemoryBookPublicId(publicId);
  return `/memorybook/${id}`;
}

export function memoryBookPublicUrl(origin: string, publicId: string): string {
  const path = memoryBookPublicPath(publicId);
  let url: URL;
  try {
    url = new URL(origin.trim());
  } catch {
    throw new MemoryBookQrError("MemoryBook QR origin must be an absolute http(s) URL.");
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") {
    throw new MemoryBookQrError("MemoryBook QR origin must use http or https.");
  }
  if (url.username || url.password) {
    throw new MemoryBookQrError("MemoryBook QR origin must not include credentials.");
  }
  const payload = `${url.origin}${path}`;
  const check = new URL(payload);
  if (check.origin !== url.origin || check.pathname !== path || check.search || check.hash) {
    throw new MemoryBookQrError("MemoryBook QR payload must be the public book URL only.");
  }
  return payload;
}

/** QR payload. Callers cannot pass snapshot text; the payload is the URL alone. */
export function memoryBookQrPayload(origin: string, publicId: string): string {
  return memoryBookPublicUrl(origin, publicId);
}

function clampSize(size: number | undefined): number {
  if (!Number.isFinite(size)) return 512;
  return Math.min(1024, Math.max(128, Math.round(size ?? 512)));
}

export async function memoryBookQrPng(origin: string, publicId: string, size = 512): Promise<Buffer> {
  const payload = memoryBookQrPayload(origin, publicId);
  const QRCode = (await import("qrcode")).default;
  return QRCode.toBuffer(payload, {
    type: "png",
    margin: 1,
    width: clampSize(size),
    errorCorrectionLevel: "M",
  });
}

export async function memoryBookQrSvg(origin: string, publicId: string): Promise<string> {
  const payload = memoryBookQrPayload(origin, publicId);
  const QRCode = (await import("qrcode")).default;
  return QRCode.toString(payload, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#1c1917", light: "#ffffff" },
  });
}
