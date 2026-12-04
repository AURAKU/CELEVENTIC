import type { EcosystemFeatureKey } from "./feature-flags";
import type { ServiceDomain } from "./identity-contracts";

export type EcosystemProductId =
  | "celeventic"
  | "celeyou"
  | "celeme"
  | "celewallet"
  | "celepay"
  | "celefind"
  | "celeyou-connect"
  | "celebusiness"
  | "celerewards"
  | "celepass";

export type EcosystemIconId =
  | "brand-logo"
  | "contact-card"
  | "celeme-bubble"
  | "wallet"
  | "pay-qr"
  | "find-radar"
  | "nfc-usb"
  | "storefront"
  | "reward-star"
  | "digital-ticket";

export type ProductAvailabilityStage =
  | "ACTIVE"
  | "FOUNDATION"
  | "SANDBOX_GATED"
  | "HARDWARE_GATED"
  | "PLANNED";

export interface EcosystemProductDescriptor {
  id: EcosystemProductId;
  displayName: string;
  tagline: string;
  description: string;
  /** Internal code/DB namespace preserved for backward compatibility. */
  internalNamespace: string;
  serviceDomain: ServiceDomain;
  iconId: EcosystemIconId;
  primaryRoute: string;
  featureFlag: EcosystemFeatureKey | null;
  availability: ProductAvailabilityStage;
  requiredPermissions: readonly string[];
  tokens: {
    accentHex: string;
    surfaceTintClass: string;
    badgeTextClass: string;
  };
}

/**
 * Centralized Celeventic Ecosystem Product-Brand Registry.
 * Display names are configurable here without renaming internal routes or tables.
 * Notably, customer-facing `CeleMe` preserves the internal `celeconnect` namespace.
 */
export const ECOSYSTEM_PRODUCTS: readonly EcosystemProductDescriptor[] = [
  {
    id: "celeventic",
    displayName: "Celeventic",
    tagline: "One ecosystem. Endless possibilities.",
    description: "Parent ecosystem and EventOS — invitations, events, seating, memories and ticketing.",
    internalNamespace: "events",
    serviceDomain: "events",
    iconId: "brand-logo",
    primaryRoute: "/dashboard",
    featureFlag: null,
    availability: "ACTIVE",
    requiredPermissions: ["events:read"],
    tokens: {
      accentHex: "#0B8A83",
      surfaceTintClass: "bg-teal-50 dark:bg-teal-950/40",
      badgeTextClass: "text-teal-700 dark:text-teal-300",
    },
  },
  {
    id: "celeyou",
    displayName: "CeleYou",
    tagline: "Your digital identity.",
    description: "Digital identity, smart NFC physical cards, QR profiles and professional networking.",
    internalNamespace: "digital-business-card",
    serviceDomain: "identity",
    iconId: "contact-card",
    primaryRoute: "/dashboard/business-card",
    featureFlag: null,
    availability: "ACTIVE",
    requiredPermissions: ["identity:profile:read"],
    tokens: {
      accentHex: "#0F766E",
      surfaceTintClass: "bg-emerald-50 dark:bg-emerald-950/40",
      badgeTextClass: "text-emerald-700 dark:text-emerald-300",
    },
  },
  {
    id: "celeme",
    displayName: "CeleMe",
    tagline: "Stay connected.",
    description: "Unified messaging, contacts, voice/video communication and in-chat payment cards.",
    internalNamespace: "celeconnect",
    serviceDomain: "messaging",
    iconId: "celeme-bubble",
    primaryRoute: "/dashboard/messages",
    featureFlag: "celemeBranding",
    availability: "FOUNDATION",
    requiredPermissions: ["messaging:read", "messaging:write"],
    tokens: {
      accentHex: "#0EA5A4",
      surfaceTintClass: "bg-cyan-50 dark:bg-cyan-950/40",
      badgeTextClass: "text-cyan-700 dark:text-cyan-300",
    },
  },
  {
    id: "celewallet",
    displayName: "CeleWallet",
    tagline: "Authoritative balance management.",
    description: "Double-entry financial ledger, balances, statements, deposits, withdrawals and internal transfers.",
    internalNamespace: "wallet",
    serviceDomain: "financial",
    iconId: "wallet",
    primaryRoute: "/dashboard/wallet",
    featureFlag: "sandboxWallet",
    availability: "SANDBOX_GATED",
    requiredPermissions: ["financial:wallet:read"],
    tokens: {
      accentHex: "#0F172A",
      surfaceTintClass: "bg-slate-100 dark:bg-slate-900/60",
      badgeTextClass: "text-slate-800 dark:text-slate-200",
    },
  },
  {
    id: "celepay",
    displayName: "CelePay",
    tagline: "Pay your way.",
    description: "Namespaced payment QRs, dynamic Pay Vendor codes, payment requests and merchant collections.",
    internalNamespace: "celepay",
    serviceDomain: "financial",
    iconId: "pay-qr",
    primaryRoute: "/dashboard/ecosystem#celepay",
    featureFlag: "sandboxPaymentQr",
    availability: "SANDBOX_GATED",
    requiredPermissions: ["financial:pay:initiate"],
    tokens: {
      accentHex: "#0B8A83",
      surfaceTintClass: "bg-teal-50 dark:bg-teal-950/40",
      badgeTextClass: "text-teal-700 dark:text-teal-300",
    },
  },
  {
    id: "celefind",
    displayName: "CeleFind",
    tagline: "Find what matters.",
    description: "Capability-aware physical card and smart accessory management, Lost Mode and privacy-safe recovery.",
    internalNamespace: "celefind",
    serviceDomain: "location",
    iconId: "find-radar",
    primaryRoute: "/dashboard/ecosystem#celefind",
    featureFlag: "celefindPreview",
    availability: "FOUNDATION",
    requiredPermissions: ["location:device:read"],
    tokens: {
      accentHex: "#0369A1",
      surfaceTintClass: "bg-sky-50 dark:bg-sky-950/40",
      badgeTextClass: "text-sky-700 dark:text-sky-300",
    },
  },
  {
    id: "celeyou-connect",
    displayName: "CeleYou Connect",
    tagline: "Desktop NFC production bridge.",
    description: "Desktop macOS/Windows USB hardware bridge for CeleYou Production Hub NFC card encoding and readback.",
    internalNamespace: "celeyou-production",
    serviceDomain: "production",
    iconId: "nfc-usb",
    primaryRoute: "/admin/celeyou/production",
    featureFlag: null,
    availability: "HARDWARE_GATED",
    requiredPermissions: ["production:workstation:operate"],
    tokens: {
      accentHex: "#334155",
      surfaceTintClass: "bg-slate-100 dark:bg-slate-800/60",
      badgeTextClass: "text-slate-700 dark:text-slate-300",
    },
  },
  {
    id: "celebusiness",
    displayName: "CeleBusiness",
    tagline: "Merchant tools built to scale.",
    description: "Business accounts, merchant QRs, digital invoices, branch staff permissions and reconciliation.",
    internalNamespace: "vendor-os",
    serviceDomain: "commerce",
    iconId: "storefront",
    primaryRoute: "/dashboard/vendor-portal",
    featureFlag: "celeBusinessPreview",
    availability: "PLANNED",
    requiredPermissions: ["commerce:merchant:read"],
    tokens: {
      accentHex: "#B45309",
      surfaceTintClass: "bg-amber-50 dark:bg-amber-950/40",
      badgeTextClass: "text-amber-700 dark:text-amber-300",
    },
  },
  {
    id: "celerewards",
    displayName: "CeleRewards",
    tagline: "Value for everyday utility.",
    description: "Loyalty programmes, rewards and transparent ecosystem incentives.",
    internalNamespace: "rewards",
    serviceDomain: "commerce",
    iconId: "reward-star",
    primaryRoute: "/dashboard/ecosystem#celerewards",
    featureFlag: "celeRewardsPreview",
    availability: "PLANNED",
    requiredPermissions: ["commerce:rewards:read"],
    tokens: {
      accentHex: "#9A3412",
      surfaceTintClass: "bg-orange-50 dark:bg-orange-950/40",
      badgeTextClass: "text-orange-700 dark:text-orange-300",
    },
  },
  {
    id: "celepass",
    displayName: "CelePass",
    tagline: "Tickets, passes and memberships.",
    description: "Digital admission passes, event tickets and policy-controlled memberships.",
    internalNamespace: "tickets",
    serviceDomain: "events",
    iconId: "digital-ticket",
    primaryRoute: "/dashboard/tickets",
    featureFlag: "celePassPreview",
    availability: "ACTIVE",
    requiredPermissions: ["events:tickets:read"],
    tokens: {
      accentHex: "#1E293B",
      surfaceTintClass: "bg-slate-100 dark:bg-slate-900/60",
      badgeTextClass: "text-slate-700 dark:text-slate-300",
    },
  },
] as const;

export const ECOSYSTEM_PRODUCT_MAP: Readonly<Record<EcosystemProductId, EcosystemProductDescriptor>> =
  Object.fromEntries(ECOSYSTEM_PRODUCTS.map((p) => [p.id, p])) as Record<
    EcosystemProductId,
    EcosystemProductDescriptor
  >;

export function getEcosystemProduct(id: EcosystemProductId): EcosystemProductDescriptor {
  return ECOSYSTEM_PRODUCT_MAP[id];
}
