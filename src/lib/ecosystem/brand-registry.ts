import type { CeleventicIconId } from "@/lib/icons/registry";
import type { EcosystemFeatureKey } from "./feature-flags";
import type { ServiceDomain } from "./identity-contracts";
import { CELEPOCKET_COPY, CELEPOCKET_PRODUCT_NAME } from "./celepocket-identity";

export type EcosystemProductId =
  | "celeventic"
  | "celeid"
  | "celeyou"
  | "celeme"
  | "celewallet"
  | "celepay"
  | "celefind"
  | "celeai"
  | "celeyou-connect"
  | "celebusiness"
  | "celerewards"
  | "celepass"
  | "studio"
  | "marketplace"
  | "memory-vault";

export type EcosystemIconId = CeleventicIconId;

export type ProductAvailabilityStage =
  | "ACTIVE"
  | "FOUNDATION"
  | "SANDBOX_GATED"
  | "HARDWARE_GATED"
  | "PLANNED";

export interface EcosystemProductDescriptor {
  id: EcosystemProductId;
  displayName: string;
  /** True when the display name is a configurable working name rather than finalized public branding. */
  isWorkingName?: boolean;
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
    primaryRoute: "/dashboard/workspace",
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
    description:
      "Digital cards, NFC, QR sharing, credentials, and platform identification. CeleYou is not a government identity credential. Palm enrollment is not available on every account yet. A standard CeleFind card does not track your location.",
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
    tagline: "Messages, groups, and calls.",
    description:
      "CeleMe is Celeventic’s messenger: private chats, groups, voice notes, and gated calls. CeleYou owns digital cards. CelePocket assists only with explicit authorization. End-to-end encryption is not claimed.",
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
    displayName: "CelePay wallet",
    tagline: "The CelePay account.",
    description:
      "Your CelePay balance and transfers. Practice mode does not use real money. Real deposits and withdrawals are not available yet.",
    internalNamespace: "wallet",
    serviceDomain: "financial",
    iconId: "wallet",
    primaryRoute: "/dashboard/celepay",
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
    description:
      "Pay, receive, add money, and hold your CelePay balance in one place. CeleWallet is the integrated ledger — not a second app. Practice payments do not move real money. Live collections are not available yet.",
    internalNamespace: "celepay",
    serviceDomain: "financial",
    iconId: "pay-qr",
    primaryRoute: "/dashboard/celepay",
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
    description: "CeleYou device and accessory management: registration, lost mode, and recovery. Passive cards are not live trackers. Tracking hardware stays unverified until certified.",
    internalNamespace: "celefind",
    serviceDomain: "location",
    iconId: "find-radar",
    primaryRoute: "/dashboard/celefind",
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
    displayName: "Business Workspace",
    tagline: "Merchant tools inside CeleMarket.",
    description: "CeleMarket Business Workspace on the existing vendor portal and merchant catalogue: profile, portfolio, bookings, and quotes. Payroll and merchant payment collection stay gated.",
    internalNamespace: "vendor-os",
    serviceDomain: "commerce",
    iconId: "storefront",
    primaryRoute: "/dashboard/celemarket",
    featureFlag: "celeBusinessPreview",
    availability: "FOUNDATION",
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
    isWorkingName: true,
    tagline: "Points, not cash.",
    description: "Non-cash points. Opening balance is zero. Redemption does not post to the CelePay wallet.",
    internalNamespace: "rewards",
    serviceDomain: "commerce",
    iconId: "reward-star",
    primaryRoute: "/dashboard/celerewards",
    featureFlag: "celeRewardsPreview",
    availability: "FOUNDATION",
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
    tagline: "Access credentials, not a second ticket.",
    description: "CelePass reads the admission already stored on an owned ticket. It does not create another ticket or QR.",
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
  {
    id: "celeid",
    displayName: "CeleID",
    tagline: "Platform identification inside CeleYou.",
    description:
      "Shared authentication, 2FA, session controls, and privacy records used by CeleYou. This is platform identification, not a government identity credential. Customer-facing identity lives in CeleYou.",
    internalNamespace: "auth",
    serviceDomain: "identity",
    iconId: "identity-shield",
    primaryRoute: "/dashboard/privacy-center",
    featureFlag: null,
    availability: "ACTIVE",
    requiredPermissions: ["identity:profile:read"],
    tokens: {
      accentHex: "#0B8A83",
      surfaceTintClass: "bg-teal-50 dark:bg-teal-950/40",
      badgeTextClass: "text-teal-700 dark:text-teal-300",
    },
  },
  {
    id: "celeai",
    displayName: CELEPOCKET_PRODUCT_NAME,
    isWorkingName: false,
    tagline: CELEPOCKET_COPY.slogan.en,
    description:
      "CelePocket is the only intelligence product and includes former CeleAI. It is a personal system for everyday life, work, and business, and it does not require an event. Memory, tasks, and the local calendar are available. Conversation, live voice, and external actions are not enabled.",
    internalNamespace: "celeai",
    serviceDomain: "identity",
    iconId: "ai-spark",
    primaryRoute: "/dashboard/celepocket",
    featureFlag: "celeaiPreview",
    availability: "FOUNDATION",
    requiredPermissions: ["identity:profile:read"],
    tokens: {
      accentHex: "#0D9488",
      surfaceTintClass: "bg-teal-50 dark:bg-teal-950/40",
      badgeTextClass: "text-teal-700 dark:text-teal-300",
    },
  },
  {
    id: "studio",
    displayName: "Celeventic Studio",
    tagline: "Creative tools and templates.",
    description: "Design Studio for custom invitations, flyers, event graphics and card themes.",
    internalNamespace: "design-studio",
    serviceDomain: "events",
    iconId: "studio-pen",
    primaryRoute: "/dashboard/design-studio",
    featureFlag: null,
    availability: "ACTIVE",
    requiredPermissions: ["events:read"],
    tokens: {
      accentHex: "#0F766E",
      surfaceTintClass: "bg-emerald-50 dark:bg-emerald-950/40",
      badgeTextClass: "text-emerald-700 dark:text-emerald-300",
    },
  },
  {
    id: "marketplace",
    displayName: "CeleMarket",
    tagline: "Shop, book, hire, and run a business.",
    description: "Unified commerce: retail, wholesale, services, venues, rentals, and the official CeleYou Store. Event vendor profiles and public links stay in place.",
    internalNamespace: "marketplace",
    serviceDomain: "commerce",
    iconId: "marketplace-bag",
    primaryRoute: "/celemarket",
    featureFlag: null,
    availability: "ACTIVE",
    requiredPermissions: ["commerce:merchant:read"],
    tokens: {
      accentHex: "#B45309",
      surfaceTintClass: "bg-amber-50 dark:bg-amber-950/40",
      badgeTextClass: "text-amber-700 dark:text-amber-300",
    },
  },
  {
    id: "memory-vault",
    displayName: "Memory Vault",
    tagline: "Digital memories preserved.",
    description: "Private and shared event galleries, tributes and milestone collections.",
    internalNamespace: "memory",
    serviceDomain: "events",
    iconId: "memory-vault",
    primaryRoute: "/dashboard/memory",
    featureFlag: null,
    availability: "ACTIVE",
    requiredPermissions: ["events:read"],
    tokens: {
      accentHex: "#334155",
      surfaceTintClass: "bg-slate-100 dark:bg-slate-800/60",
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
