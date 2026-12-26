/** ISO/IEC 7810 ID-1 production artwork. Matches the Production Hub print profile. */
export const ID1_ARTWORK = {
  widthMm: 85.6,
  heightMm: 53.98,
  bleedMm: 2,
  safeMarginMm: 3,
  dpi: 300,
} as const;

export function artworkPixelSize() {
  const widthPx = Math.round(((ID1_ARTWORK.widthMm + ID1_ARTWORK.bleedMm * 2) / 25.4) * ID1_ARTWORK.dpi);
  const heightPx = Math.round(((ID1_ARTWORK.heightMm + ID1_ARTWORK.bleedMm * 2) / 25.4) * ID1_ARTWORK.dpi);
  return { widthPx, heightPx };
}

export function isApprovedPublicProfileUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost" && parsed.hostname !== "127.0.0.1") {
      return false;
    }
    if (parsed.search || parsed.hash) return false;
    const parts = parsed.pathname.split("/").filter(Boolean);
    return (
      (parts[0] === "c" || parts[0] === "u" || parts[0] === "n") &&
      parts.length === 2 &&
      Boolean(parts[1])
    );
  } catch {
    return false;
  }
}

export function nfcUrlContainsSecret(url: string): boolean {
  const lower = url.toLowerCase();
  return (
    lower.includes("activation") ||
    lower.includes("secret") ||
    lower.includes("password") ||
    lower.includes("token=") ||
    lower.includes("pin=")
  );
}

export function validateArtworkMapping(input: {
  qrDestination: string | null;
  nfcDestination: string | null;
}): { qrReadable: boolean; nfcSafe: boolean; reasons: string[] } {
  const reasons: string[] = [];
  const qrReadable = Boolean(input.qrDestination && isApprovedPublicProfileUrl(input.qrDestination));
  if (input.qrDestination && !qrReadable) reasons.push("QR destination must be a clean public CeleYou URL.");
  const nfcSafe = Boolean(
    input.nfcDestination &&
      isApprovedPublicProfileUrl(input.nfcDestination) &&
      !nfcUrlContainsSecret(input.nfcDestination) &&
      new URL(input.nfcDestination).pathname.startsWith("/n/")
  );
  if (input.nfcDestination && !nfcSafe) {
    reasons.push("NFC destination must be a public /n/{token} URL with no private secrets.");
  }
  return { qrReadable, nfcSafe, reasons };
}
