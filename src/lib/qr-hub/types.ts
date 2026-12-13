/**
 * Safe destination validation for custom Event QR Hub links.
 * Celeventic-owned app hosts are pinned to https://www.celeventic.com.
 * Venue LAN addresses stay, because Event Guide offline QR is only reachable on event Wi-Fi.
 * The media CDN and third-party hosts are not rewritten.
 */

import { isLocalHost, isPreviewHost, pinOwnedCustomerUrl } from "@/lib/app-url";

const BLOCKED_SCHEMES = /^(javascript|data|vbscript|file|about):/i;
const ADMIN_PATHS = [
  "/admin",
  "/dashboard",
  "/api/",
  "/login",
  "/register",
];

export function validateCustomQrDestination(
  raw: string
): { ok: true; url: string } | { ok: false; error: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { ok: false, error: "Destination URL is required" };
  if (BLOCKED_SCHEMES.test(trimmed)) {
    return { ok: false, error: "This URL scheme is not allowed" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: "Enter a valid absolute URL (https://…)" };
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    return { ok: false, error: "Only http and https destinations are allowed" };
  }
  if (parsed.username || parsed.password) {
    return { ok: false, error: "Destination URL must not include credentials" };
  }
  if (isLocalHost(parsed.hostname)) {
    return { ok: false, error: "Localhost destinations cannot be encoded into a guest QR" };
  }
  if (isPreviewHost(parsed.hostname)) {
    return { ok: false, error: "Preview hosts cannot be encoded into a guest QR" };
  }

  const path = parsed.pathname.toLowerCase();
  if (ADMIN_PATHS.some((p) => path === p || path.startsWith(`${p}/`))) {
    return { ok: false, error: "Admin and dashboard destinations cannot be used in public QRs" };
  }

  const pinned = pinOwnedCustomerUrl(parsed.toString());
  return { ok: true, url: pinned ?? parsed.toString() };
}

export const VENDOR_PRINT_ROLES: Array<{ key: string; heading: string }> = [
  { key: "dj", heading: "DJ" },
  { key: "mc", heading: "MC" },
  { key: "event_organiser", heading: "Event Organiser" },
  { key: "caterer", heading: "Caterer" },
  { key: "chef", heading: "Chef" },
  { key: "ushers", heading: "Ushers" },
  { key: "waiters", heading: "Waiters" },
  { key: "security", heading: "Security" },
  { key: "celeventic_team", heading: "Celeventic Team" },
  { key: "decorator", heading: "Decorator" },
  { key: "photographer", heading: "Photographer" },
  { key: "videographer", heading: "Videographer" },
  { key: "band", heading: "Band / Performer" },
  { key: "venue_staff", heading: "Venue Staff" },
  { key: "technical", heading: "Technical Team" },
  { key: "protocol", heading: "Protocol" },
  { key: "custom", heading: "Custom Role" },
];

export type QrHubAssetKind =
  | "GIFT"
  | "MENU"
  | "SEATING"
  | "VENDOR"
  | "MEMORY_UPLOAD"
  | "MEMORY_ALBUM"
  | "COMPANION"
  | "PROGRAMME"
  | "VENUE"
  | "HELP"
  | "EVENT_GUIDE"
  /** Venue-local Event Guide. Points at the event Wi-Fi, not at us. */
  | "EVENT_GUIDE_OFFLINE"
  | "CUSTOM";

export interface QrHubAssetCard {
  kind: QrHubAssetKind;
  title: string;
  purpose: string;
  enabled: boolean;
  statusLabel: string;
  url: string | null;
  qrPreviewUrl: string | null;
  openStudioHref?: string | null;
  printHeading?: string | null;
  printSupporting?: string | null;
  printFooter?: string | null;
  lastUpdated?: string | null;
  meta?: Record<string, unknown>;
}
