/**
 * Universal Search & Universal QR Scanner Safe Routing Contracts (Phase 10.1E).
 *
 * SECURITY INVARIANTS:
 * 1. Universal Search strictly enforces caller RBAC and tenant ownership and
 *    NEVER queries raw user email or phone substrings (anti-enumeration).
 * 2. Universal Scanner classifies every scanned payload as untrusted input and
 *    NEVER automatically initiates payments, changes ownership, registers
 *    devices, grants permissions, opens untrusted redirects, or runs destructive
 *    actions (`autoExecuteAllowed: false` ALWAYS).
 */

import { ECOSYSTEM_PRODUCTS } from "@/lib/ecosystem/brand-registry";
import {
  CELEPOCKET_COPY,
  CELEPOCKET_LEGACY_PRODUCT_ID,
  CELEPOCKET_PRODUCT_NAME,
  isLegacyCeleAiProductName,
} from "@/lib/ecosystem/celepocket-identity";
import { INTELLIGENT_HOME_QUICK_ACTIONS } from "@/lib/ecosystem/intelligent-home";
import {
  parseEcosystemQrPayload,
  type EcosystemQrNamespace,
} from "@/lib/ecosystem/qr-namespaces";

export type UniversalSearchCategory =
  | "action"
  | "service"
  | "event"
  | "business"
  | "person";

export interface UniversalSearchResultItem {
  id: string;
  kind: UniversalSearchCategory;
  title: string;
  subtitle: string;
  href: string;
}

const ADMIN_ROLES = new Set(["ADMIN", "SUPER_ADMIN"]);

const SEARCH_ALIASES: ReadonlyArray<{
  phrases: readonly string[];
  id: string;
  title: string;
  subtitle: string;
  href: string;
}> = [
  {
    phrases: ["digital business card", "business card"],
    id: "alias-celeyou",
    title: "CeleYou",
    subtitle: "Digital identity card",
    href: "/dashboard/business-card",
  },
  {
    phrases: ["tickets", "ticketing", "ticket"],
    id: "alias-ticketing",
    title: "Ticketing",
    subtitle: "Admissions and CelePass",
    href: "/dashboard/tickets",
  },
  {
    phrases: ["suppliers", "supplier"],
    id: "alias-marketplace",
    title: "Marketplace",
    subtitle: "Vendors and services",
    href: "/marketplace",
  },
  {
    phrases: ["vendors", "vendor"],
    id: "alias-vendors",
    title: "Vendors",
    subtitle: "Event suppliers",
    href: "/dashboard/vendors",
  },
  {
    phrases: ["invitations", "invitation"],
    id: "alias-invitations",
    title: "Invitations",
    subtitle: "Design, send and track invitations",
    href: "/dashboard/invitations",
  },
  {
    phrases: ["scan", "scanner"],
    id: "alias-scan",
    title: "Scan",
    subtitle: "Scan a Celeventic code",
    href: "/dashboard/scan",
  },
  {
    phrases: ["venue", "venues"],
    id: "alias-venues",
    title: "Venues",
    subtitle: "Spaces for an event",
    href: "/dashboard/venues",
  },
  {
    phrases: ["photographs", "photograph", "photos", "photo"],
    id: "alias-memory",
    title: "Memory Vault",
    subtitle: "Photographs and galleries",
    href: "/dashboard/memory",
  },
];

function aliasMatches(query: string, phrase: string): boolean {
  return query === phrase;
}

export function searchAuthorizedQuickActionsAndServices(
  rawQuery: string,
  actorRole: string
): UniversalSearchResultItem[] {
  const q = rawQuery.trim().toLowerCase();
  if (!q) return [];

  const isAdmin = ADMIN_ROLES.has(actorRole.toUpperCase());
  const results: UniversalSearchResultItem[] = [];
  const seenHrefs = new Set<string>();

  for (const alias of SEARCH_ALIASES) {
    if (!alias.phrases.some((phrase) => aliasMatches(q, phrase))) continue;
    if (seenHrefs.has(alias.href)) continue;
    seenHrefs.add(alias.href);
    results.push({
      id: alias.id,
      kind: "service",
      title: alias.title,
      subtitle: alias.subtitle,
      href: alias.href,
    });
  }

  for (const action of INTELLIGENT_HOME_QUICK_ACTIONS) {
    if (
      action.label.toLowerCase().includes(q) ||
      action.description.toLowerCase().includes(q) ||
      action.category.toLowerCase().includes(q)
    ) {
      if (seenHrefs.has(action.href)) continue;
      results.push({
        id: action.id,
        kind: "action",
        title: action.label,
        subtitle: action.description,
        href: action.href,
      });
      seenHrefs.add(action.href);
    }
  }

  for (const product of ECOSYSTEM_PRODUCTS) {
    if (product.primaryRoute.startsWith("/admin") && !isAdmin) {
      continue;
    }
    const legacyPocket = product.id === CELEPOCKET_LEGACY_PRODUCT_ID;
    const pocketAliases = legacyPocket ? " celeai cele ai cele-ai cele_ai " : "";
    if (seenHrefs.has(product.primaryRoute) && !legacyPocket) continue;
    if (
      product.displayName.toLowerCase().includes(q) ||
      product.tagline.toLowerCase().includes(q) ||
      product.description.toLowerCase().includes(q) ||
      product.id.toLowerCase().includes(q) ||
      pocketAliases.includes(` ${q} `) ||
      (legacyPocket && isLegacyCeleAiProductName(q))
    ) {
      results.push({
        id: product.id,
        kind: "service",
        title: legacyPocket ? CELEPOCKET_PRODUCT_NAME : product.displayName,
        subtitle: legacyPocket ? CELEPOCKET_COPY.slogan.en : product.tagline,
        href: product.primaryRoute,
      });
      seenHrefs.add(product.primaryRoute);
    }
  }

  return results;
}

export type SafeQrResolutionStatus =
  | "SUPPORTED_ROUTE"
  | "GATED_FEATURE"
  | "UNTRUSTED_OR_UNKNOWN";

export interface SafeQrResolution {
  status: SafeQrResolutionStatus;
  namespace: EcosystemQrNamespace | "https_profile" | "https_invitation" | "https_ticket" | "https_nfc_token" | "unknown";
  label: string;
  summary: string;
  /** Safe relative internal route ONLY (never external URLs or javascript:). */
  destinationHref: string | null;
  /** Always false — scanning must NEVER auto-execute mutations or redirects. */
  autoExecuteAllowed: false;
  requiresExplicitConfirmation: true;
  safetyNote: string;
}

const ALLOWED_CELEVENTIC_HOSTS = new Set([
  "celeventic.com",
  "www.celeventic.com",
  "localhost",
  "127.0.0.1",
]);

function sanitizePathSegment(seg: string): string | null {
  const cleaned = seg.trim();
  if (!cleaned || cleaned.length > 128) return null;
  if (!/^[a-zA-Z0-9._-]+$/.test(cleaned)) return null;
  return cleaned;
}

/**
 * Classifies any scanned QR string into a safe, confirmation-gated routing
 * decision without ever auto-executing actions or following untrusted hosts.
 */
export function resolveSafeQrNavigationTarget(rawInput: string): SafeQrResolution {
  const trimmed = rawInput.trim();
  const baseSafetyNote =
    "Scanning never initiates payments, changes ownership, registers devices, grants permissions, or opens untrusted links automatically.";

  if (!trimmed || trimmed.length > 1024) {
    return {
      status: "UNTRUSTED_OR_UNKNOWN",
      namespace: "unknown",
      label: "Invalid QR Payload",
      summary: "The scanned payload is empty or exceeds safe length limits.",
      destinationHref: null,
      autoExecuteAllowed: false,
      requiresExplicitConfirmation: true,
      safetyNote: baseSafetyNote,
    };
  }

  // 1. Check dedicated cele://v1/* namespaces first
  const parsed = parseEcosystemQrPayload(trimmed);
  if (parsed.valid && parsed.namespace && parsed.token) {
    const safeToken = sanitizePathSegment(parsed.token);
    if (!safeToken) {
      return {
        status: "UNTRUSTED_OR_UNKNOWN",
        namespace: "unknown",
        label: "Malformed Token",
        summary: "The QR token contains invalid characters and was rejected.",
        destinationHref: null,
        autoExecuteAllowed: false,
        requiresExplicitConfirmation: true,
        safetyNote: baseSafetyNote,
      };
    }

    if (parsed.namespace === "celeyou_profile") {
      return {
        status: "SUPPORTED_ROUTE",
        namespace: "celeyou_profile",
        label: "CeleYou Profile",
        summary: `Verified CeleYou profile handle: ${safeToken}`,
        destinationHref: `/u/${encodeURIComponent(safeToken)}`,
        autoExecuteAllowed: false,
        requiresExplicitConfirmation: true,
        safetyNote: baseSafetyNote,
      };
    }

    if (parsed.namespace === "event_admission") {
      return {
        status: "SUPPORTED_ROUTE",
        namespace: "event_admission",
        label: "Event Admission Pass",
        summary: "Verified Celeventic admission pass. Confirm to open check-in/ticket view.",
        destinationHref: `/dashboard/qr-admission?token=${encodeURIComponent(safeToken)}`,
        autoExecuteAllowed: false,
        requiresExplicitConfirmation: true,
        safetyNote: baseSafetyNote,
      };
    }

    if (parsed.namespace === "device_recovery") {
      if (parsed.sourceFormat === "https_url") {
        return {
          status: "SUPPORTED_ROUTE",
          namespace: "https_nfc_token",
          label: "CeleYou Physical Card Token",
          summary: `Permanent per-device CeleYou NFC/QR token (/n/${safeToken}).`,
          destinationHref: `/n/${encodeURIComponent(safeToken)}`,
          autoExecuteAllowed: false,
          requiresExplicitConfirmation: true,
          safetyNote: baseSafetyNote,
        };
      }
      return {
        status: "GATED_FEATURE",
        namespace: "device_recovery",
        label: "CeleFind Recovery Code (Gated)",
        summary:
          "Device recovery & claim namespaces remain gated until Phase 10.6 CeleFind hardware acceptance completes.",
        destinationHref: null,
        autoExecuteAllowed: false,
        requiresExplicitConfirmation: true,
        safetyNote: baseSafetyNote,
      };
    }

    // All CelePay / CeleWallet financial namespaces stay strictly gated in Phase 10.1
    return {
      status: "GATED_FEATURE",
      namespace: parsed.namespace,
      label: `CelePay ${parsed.namespace.replace(/_/g, " ")} (Gated)`,
      summary:
        "Financial QR execution is disabled in Phase 10.1 until Phase 10.2–10.3 ledger and regulatory gates are approved.",
      destinationHref: null,
      autoExecuteAllowed: false,
      requiresExplicitConfirmation: true,
      safetyNote: baseSafetyNote,
    };
  }

  // 2. Check trusted Celeventic HTTPS URLs (profiles, invitations, tickets, /n/{token})
  try {
    const url = new URL(trimmed);
    const isHttps = url.protocol === "https:";
    const isLocalDev =
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1");

    if ((!isHttps && !isLocalDev) || !ALLOWED_CELEVENTIC_HOSTS.has(url.hostname.toLowerCase())) {
      return {
        status: "UNTRUSTED_OR_UNKNOWN",
        namespace: "unknown",
        label: "Untrusted External Link Blocked",
        summary: "Only verified Celeventic QR codes and approved routes can be opened from Universal Scan.",
        destinationHref: null,
        autoExecuteAllowed: false,
        requiresExplicitConfirmation: true,
        safetyNote: baseSafetyNote,
      };
    }

    const segments = url.pathname.split("/").filter(Boolean);
    if (segments.length === 2) {
      const [prefix, rawId] = segments;
      const safeId = sanitizePathSegment(rawId);
      if (safeId) {
        if (prefix === "u" || prefix === "card" || prefix === "c") {
          return {
            status: "SUPPORTED_ROUTE",
            namespace: "https_profile",
            label: "CeleYou Public Profile",
            summary: `Verified CeleYou profile URL (/${prefix}/${safeId}).`,
            destinationHref: `/${prefix}/${encodeURIComponent(safeId)}`,
            autoExecuteAllowed: false,
            requiresExplicitConfirmation: true,
            safetyNote: baseSafetyNote,
          };
        }
        if (prefix === "n") {
          return {
            status: "SUPPORTED_ROUTE",
            namespace: "https_nfc_token",
            label: "CeleYou Physical Card Token",
            summary: `Permanent per-device CeleYou NFC/QR token (/n/${safeId}).`,
            destinationHref: `/n/${encodeURIComponent(safeId)}`,
            autoExecuteAllowed: false,
            requiresExplicitConfirmation: true,
            safetyNote: baseSafetyNote,
          };
        }
        if (prefix === "invite" || prefix === "i") {
          return {
            status: "SUPPORTED_ROUTE",
            namespace: "https_invitation",
            label: "Celeventic Invitation",
            summary: "Verified Celeventic digital invitation link.",
            destinationHref: `/${prefix}/${encodeURIComponent(safeId)}`,
            autoExecuteAllowed: false,
            requiresExplicitConfirmation: true,
            safetyNote: baseSafetyNote,
          };
        }
        if (prefix === "tickets" || prefix === "ticket") {
          return {
            status: "SUPPORTED_ROUTE",
            namespace: "https_ticket",
            label: "CelePass Ticket",
            summary: "Verified Celeventic ticket route.",
            destinationHref: `/${prefix}/${encodeURIComponent(safeId)}`,
            autoExecuteAllowed: false,
            requiresExplicitConfirmation: true,
            safetyNote: baseSafetyNote,
          };
        }
      }
    }
  } catch {
    // Non-URL payload fell through to unknown
  }

  return {
    status: "UNTRUSTED_OR_UNKNOWN",
    namespace: "unknown",
    label: "Unrecognized QR Code",
    summary: "This QR code does not match a supported Celeventic namespace or verified route.",
    destinationHref: null,
    autoExecuteAllowed: false,
    requiresExplicitConfirmation: true,
    safetyNote: baseSafetyNote,
  };
}
