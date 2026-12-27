/**
 * Placement rules for where a live gift campaign may appear.
 *
 * Invitation ceremony and Event Companion are separate surfaces:
 * - Invitation uses `showOnInvitation` so organisers can hide the in-invite card
 *   while still sharing a printed QR / companion CTA.
 * - Companion (post-admission TAKE PART) only needs an ACTIVE, open campaign.
 */

export type GiftPlacementSurface = "invitation" | "event-guide" | "companion";

export interface GiftCampaignPlacementInput {
  status: string;
  showOnInvitation: boolean;
  /** Defaults true for legacy campaigns that pre-date the column. */
  showOnCompanion?: boolean;
  opensAt?: Date | string | null;
  closesAt?: Date | string | null;
}

function asDate(value: Date | string | null | undefined): Date | null {
  if (!value) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

/** True when the campaign is open for guests on the given surface. */
export function isCampaignPlaceable(
  campaign: GiftCampaignPlacementInput,
  surface: GiftPlacementSurface,
  now: Date = new Date()
): boolean {
  if (campaign.status !== "ACTIVE") return false;
  if (surface === "invitation" && !campaign.showOnInvitation) return false;
  if (surface === "event-guide" && !campaign.showOnInvitation) return false;
  if (surface === "companion" && campaign.showOnCompanion === false) return false;

  const opensAt = asDate(campaign.opensAt);
  if (opensAt && opensAt.getTime() > now.getTime()) return false;

  const closesAt = asDate(campaign.closesAt);
  if (closesAt && closesAt.getTime() <= now.getTime()) return false;

  return true;
}

/**
 * Only allow returning into our own invite, companion, or local preview routes
 * after checkout. Blocks open redirects via absolute URLs or protocol-relative paths.
 */
export function sanitizeCompanionReturnUrl(raw: string | null | undefined): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 500) return null;
  if (trimmed.includes("..")) return null;
  const isInvite = trimmed.startsWith("/invite/");
  const isGuide = trimmed.startsWith("/event-guide/");
  const isDevPreview = trimmed.startsWith("/dev/");
  if (!isInvite && !isGuide && !isDevPreview) return null;
  if (trimmed.startsWith("//")) return null;
  if (/[\s\\]/.test(trimmed)) return null;
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return null;
  return trimmed;
}

/**
 * Paystack callback for an in-invite gift. Lands the guest back on the
 * invitation gift section with the payment reference so that surface can
 * confirm with our API. Falls back to the dedicated status page.
 */
export function buildInviteGiftCallbackUrl(
  baseUrl: string,
  statusUrl: string,
  companionReturnUrl: string | null | undefined,
  reference: string
): string {
  const safe = sanitizeCompanionReturnUrl(companionReturnUrl);
  const ref = reference.trim();
  if (!safe || !ref) return statusUrl;
  try {
    const url = new URL(safe, baseUrl);
    url.searchParams.set("gift", ref);
    if (!url.hash) url.hash = "aurelia-gifts";
    return url.toString();
  } catch {
    return statusUrl;
  }
}

/**
 * Build the guest gift URL for companion, preserving personalisation and a
 * safe return path back to Event Companion after a verified gift.
 */
export function buildCompanionGiftUrl(
  giftUrl: string,
  options: { guestQrToken?: string | null; companionReturnUrl?: string | null } = {}
): string {
  const url = new URL(giftUrl, "https://celeventic.local");
  const guest = options.guestQrToken?.trim();
  if (guest) url.searchParams.set("g", guest);

  const returnUrl = sanitizeCompanionReturnUrl(options.companionReturnUrl);
  if (returnUrl) url.searchParams.set("return", returnUrl);

  return `${url.pathname}${url.search}`;
}

/**
 * Compare pending gift vs Paystack verification before crediting.
 * Amount/currency/reference must all match, never trust the client.
 */
export function detectGiftVerificationMismatch(
  expected: { reference: string; amountMinor: number; currency: string },
  actual: { reference: string; amountMinor: number; currency: string },
  amountsEqual: (a: number, b: number) => boolean = (a, b) => a === b
): string | null {
  if (actual.reference !== expected.reference) {
    return `Reference mismatch: expected ${expected.reference}, provider reported ${actual.reference}`;
  }
  if (actual.currency.toUpperCase() !== expected.currency.toUpperCase()) {
    return `Currency mismatch: expected ${expected.currency}, provider reported ${actual.currency}`;
  }
  if (!amountsEqual(expected.amountMinor, actual.amountMinor)) {
    return `Amount mismatch: expected ${expected.amountMinor}, provider reported ${actual.amountMinor}`;
  }
  return null;
}

/** Guest is only personalised when they belong to the same event as the campaign. */
export function isGuestScopedToCampaignEvent(
  guest: { eventId: string } | null | undefined,
  campaignEventId: string
): boolean {
  return Boolean(guest && guest.eventId === campaignEventId);
}

/** Public gift token encoded in `/gift/{token}` placement URLs. */
export function publicTokenFromGiftUrl(url?: string | null): string | null {
  if (!url) return null;
  try {
    const parsed = new URL(url, "https://celeventic.local");
    const parts = parsed.pathname.split("/").filter(Boolean);
    const index = parts.indexOf("gift");
    const token = index >= 0 ? parts[index + 1] : null;
    return token && token.length >= 8 ? token : null;
  } catch {
    return null;
  }
}

/** Catalog /dev previews share a demo event instead of a published uniqueLink. */
export function isPreviewGiftLink(link?: string | null): boolean {
  if (!link) return false;
  const value = link.trim();
  return (
    value.startsWith("preview") ||
    value.includes("preview-") ||
    value.startsWith("demo-") ||
    value.startsWith("sample-") ||
    value.startsWith("catalog-") ||
    value.startsWith("thumb-")
  );
}

/** Couple title used when auto-opening the shared preview gift wallet. */
export function previewGiftEventTitle(linkOrSlug?: string | null): string {
  const value = (linkOrSlug || "").toLowerCase();
  if (value.includes("seraphine")) return "Kojo & Fafa";
  if (value.includes("aurelia")) return "Enock & Ruth";
  return "Celeventic Live Album";
}

export function allowPreviewGiftBootstrap(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_DEV_RUNTIME === "1";
}

/**
 * Invitation gift wallets stay DRAFT until a host opens Gift Wallet, which left
 * Aurelia's in-invite Paystack form looking ready while `giftUrl` was null.
 * Auto-open creates or activates a campaign; it never un-pauses or reopens one
 * the host already closed.
 */
export type InvitationGiftAutoOpenAction = "create" | "activate" | "keep";

export function invitationGiftAutoOpenAction(
  campaign: { status: string } | null | undefined
): InvitationGiftAutoOpenAction {
  if (!campaign) return "create";
  if (campaign.status === "DRAFT") return "activate";
  return "keep";
}
