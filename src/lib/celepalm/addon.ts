/**
 * CelePalm as a CeleYou channel add-on.
 * Same destination as Smart QR and NFC: the owner's public CeleYou page.
 * Biometric matching stays separately gated — this module is product + entitlement only.
 */

export const CELEPALM_ADDON_KIND = "CELEPALM" as const;

export const CELEPALM_ADDON = {
  id: "celepalm-annual",
  label: "CelePalm",
  priceGhs: 180,
  currency: "GHS",
  termMonths: 12,
  /** Paystack metadata / Payment.metadata.kind */
  paymentKind: "celepalm_addon",
} as const;

export const CELEPALM_CHANNEL_BLURB =
  "Guests scan your palm at a Celeventic scanner. When recognition is live, they open your public CeleYou page — the same destination as your Smart QR and NFC tap.";

export const CELEPALM_HONEST_MATCHING_NOTE =
  "Palm capture and matching are not production-live yet. You can buy the add-on, bind a CeleYou card, and complete consent now. Enrollment templates stay refused until the matcher is configured.";

export type CelePalmChannelCompare = {
  id: "qr" | "nfc" | "palm";
  title: string;
  body: string;
  ready: boolean;
};

export const CELEPALM_CHANNEL_COMPARE: readonly CelePalmChannelCompare[] = [
  {
    id: "qr",
    title: "Smart QR",
    body: "Print or screen code. Guests scan → your public CeleYou.",
    ready: true,
  },
  {
    id: "nfc",
    title: "NFC tap",
    body: "Physical CeleYou card or tag. Guests tap → your public CeleYou.",
    ready: true,
  },
  {
    id: "palm",
    title: "CelePalm",
    body: "Premium add-on. Guests present a palm at a scanner → your public CeleYou when matching is live.",
    ready: false,
  },
] as const;

export function celePalmAddonExpiresAt(from = new Date(), months: number = CELEPALM_ADDON.termMonths): Date {
  const next = new Date(from);
  next.setMonth(next.getMonth() + months);
  return next;
}

export function isCelePalmAddonActive(expiresAt: Date | string | null | undefined, now = new Date()): boolean {
  if (!expiresAt) return false;
  const end = typeof expiresAt === "string" ? new Date(expiresAt) : expiresAt;
  return Number.isFinite(end.getTime()) && end.getTime() > now.getTime();
}
