/**
 * Permission-aware ecosystem application launcher registry (UX-1C).
 * Truthful availability — never presents gated services as fully operational.
 */

import {
  ECOSYSTEM_PRODUCTS,
  type EcosystemIconId,
  type EcosystemProductId,
  type EcosystemProductDescriptor,
  type ProductAvailabilityStage,
} from "@/lib/ecosystem/brand-registry";
import {
  getEcosystemFeatureSnapshot,
  type EcosystemFeatureKey,
} from "@/lib/ecosystem/feature-flags";
import { CELEPOCKET_COPY, CELEPOCKET_PRODUCT_NAME } from "@/lib/ecosystem/celepocket-identity";
import { CELEPAY_CUSTOMER_PATH, isStandaloneLauncherExclusion } from "@/lib/ecosystem/product-boundaries";

export type LauncherAvailabilityState =
  | "available"
  | "foundation"
  | "sandbox"
  | "coming_soon"
  | "hardware"
  | "restricted";

export interface AppLauncherItem {
  id: string;
  label: string;
  purpose: string;
  href: string;
  iconId: EcosystemIconId;
  accentHex: string;
  availability: LauncherAvailabilityState;
  availabilityLabel: string;
  /** When false, tile is visible but navigation is blocked with explanation. */
  navigable: boolean;
  category: "identity" | "communication" | "financial" | "events" | "commerce" | "intelligence" | "accessories";
  /** Home grid leads with this tile. Still one existing route. */
  featured?: boolean;
}

const HUMAN_AVAILABILITY: Record<
  ProductAvailabilityStage,
  { state: LauncherAvailabilityState; label: string }
> = {
  ACTIVE: { state: "available", label: "Available" },
  FOUNDATION: { state: "foundation", label: "Early access" },
  SANDBOX_GATED: { state: "sandbox", label: "Practice mode" },
  HARDWARE_GATED: { state: "hardware", label: "Hardware required" },
  PLANNED: { state: "coming_soon", label: "Coming soon" },
};

/** Extra EventOS surfaces required by UX-1C that are not standalone brand-registry products. */
const EVENTOS_LAUNCHER_EXTRAS: readonly Omit<AppLauncherItem, "availability" | "availabilityLabel" | "navigable">[] = [
  {
    id: "ticketing",
    label: "Ticketing",
    purpose: "Ticket template catalogue first — then Studio, campaigns, and CelePass admissions",
    href: "/dashboard/tickets",
    iconId: "ticketing-ticket",
    accentHex: "#1E3A8A",
    category: "events",
    featured: true,
  },
  {
    id: "events",
    label: "Events",
    purpose: "Create and manage events, guests and admission",
    href: "/dashboard/events",
    iconId: "events-calendar",
    accentHex: "#BE123C",
    category: "events",
  },
  {
    id: "invitations",
    label: "Invitations",
    purpose: "Design, send and track digital invitations",
    href: "/dashboard/invitations",
    iconId: "invitation-envelope",
    accentHex: "#881337",
    category: "events",
  },
  {
    id: "event-workspace",
    label: "Event workspace",
    purpose: "Professional EventOS organizer dashboard",
    href: "/dashboard/workspace",
    iconId: "workspace-board",
    accentHex: "#334155",
    category: "events",
  },
  {
    id: "venues",
    label: "Venues",
    purpose: "Find spaces for your next event",
    href: "/dashboard/venues",
    iconId: "venues-building",
    accentHex: "#166534",
    category: "events",
  },
  {
    id: "vendors",
    label: "Vendors",
    purpose: "Suppliers and service bookings",
    href: "/dashboard/vendors",
    iconId: "vendors-badge",
    accentHex: "#92400E",
    category: "commerce",
  },
  {
    id: "seating",
    label: "Seating",
    purpose: "Theatre rows and table plans",
    href: "/dashboard/seating",
    iconId: "seating-rows",
    accentHex: "#1E1B4B",
    category: "events",
  },
  {
    id: "rsvp",
    label: "RSVP",
    purpose: "Guest lists and response tracking",
    href: "/dashboard/guests?focus=rsvp",
    iconId: "rsvp-reply",
    accentHex: "#15803D",
    category: "events",
  },
  {
    id: "analytics",
    label: "Analytics",
    purpose: "Invitation and event response trends",
    href: "/dashboard/invitation-analytics",
    iconId: "analytics-chart",
    accentHex: "#1E40AF",
    category: "events",
  },
  {
    id: "admission",
    label: "QR admission",
    purpose: "Door scanning and check-in",
    href: "/dashboard/qr-admission",
    iconId: "action-admission",
    accentHex: "#1E3A8A",
    category: "events",
  },
  {
    id: "inspiration",
    label: "Inspiration",
    purpose: "Ideas and creative direction",
    href: "/dashboard/inspiration",
    iconId: "action-inspiration",
    accentHex: "#A16207",
    category: "events",
  },
];

const LAUNCHER_PRODUCT_ORDER: readonly EcosystemProductId[] = [
  "celeyou",
  "celeme",
  "celepay",
  "celeai", // legacy id; public name is CelePocket, preview-gated
  "celefind",
  "celebusiness",
  "celerewards",
  "celepass",
  "studio",
  "marketplace",
  "memory-vault",
];

function mapProduct(
  product: EcosystemProductDescriptor,
  flags: Record<EcosystemFeatureKey, boolean>
): AppLauncherItem {
  const mapped = HUMAN_AVAILABILITY[product.availability];
  let availability = mapped.state;
  let availabilityLabel = mapped.label;
  let navigable = product.availability === "ACTIVE" || product.availability === "FOUNDATION";

  if (product.featureFlag && !flags[product.featureFlag]) {
    if (product.availability === "SANDBOX_GATED") {
      availability = "restricted";
      availabilityLabel = "Not enabled yet";
      navigable = true; // allow open → service shows gated/unavailable UX
    } else if (product.availability === "PLANNED") {
      availability = "coming_soon";
      availabilityLabel = "Coming soon";
      navigable = false;
    } else if (product.availability === "FOUNDATION" && product.featureFlag === "celeaiPreview") {
      availability = "coming_soon";
      availabilityLabel = "Coming soon";
      navigable = false;
    }
  }

  // CeleRewards: contracts only — never pretend operational
  if (product.id === "celerewards") {
    if (!product.featureFlag || !flags[product.featureFlag]) {
      availability = "coming_soon";
      availabilityLabel = "Coming soon";
      navigable = false;
    }
  }

  // CelePay: always open honest readiness route (never dead tile / fake merchant UI)
  if (product.id === "celepay") {
    navigable = true;
    if (flags.sandboxPaymentQr) {
      availability = "sandbox";
      availabilityLabel = "Practice payments";
    } else {
      availability = "restricted";
      availabilityLabel = "Not available yet";
    }
  }

  // CelePocket: always open the real route (shows gated onboarding or CP-1 profile UI)
  if (product.id === "celeai") {
    navigable = true;
    if (flags.celeaiPreview) {
      availability = "foundation";
      availabilityLabel = "Early access";
    } else {
      availability = "restricted";
      availabilityLabel = CELEPOCKET_COPY.availabilityGated.en;
    }
  }

  if (product.id === "celewallet") {
    navigable = true;
    if (!flags.sandboxWallet) {
      availability = "restricted";
      availabilityLabel = "Not available yet";
    } else {
      availability = "sandbox";
      availabilityLabel = "Practice wallet";
    }
  }

  if (product.id === "celefind") {
    navigable = true;
    availability = flags.celefindPreview ? "foundation" : "restricted";
    availabilityLabel = flags.celefindPreview ? "Recovery preview" : "No live tracking";
  }

  if (product.id === "celeme") {
    navigable = true;
    availability = "foundation";
    availabilityLabel = "Available";
  }

  if (product.id === "celebusiness" || product.id === "marketplace") {
    navigable = true;
    availability = "foundation";
    availabilityLabel = product.id === "marketplace" ? "Available" : "Early access";
  }

  if (product.id === "celerewards") {
    navigable = false;
    availability = "restricted";
    availabilityLabel = "No funded balance";
  }

  const label =
    product.id === "celeai"
      ? CELEPOCKET_PRODUCT_NAME
      : product.displayName.replace(/^Celeventic /, "");

  return {
    id: product.id,
    label,
    purpose: product.id === "celeai" ? CELEPOCKET_COPY.slogan.en : product.tagline,
    href: product.id === "celewallet" ? CELEPAY_CUSTOMER_PATH : product.primaryRoute,
    iconId: product.iconId,
    accentHex: product.tokens.accentHex,
    availability,
    availabilityLabel,
    navigable,
    category:
      product.serviceDomain === "messaging"
        ? "communication"
        : product.serviceDomain === "financial"
          ? "financial"
          : product.serviceDomain === "location"
            ? "accessories"
            : product.serviceDomain === "commerce"
              ? "commerce"
              : product.serviceDomain === "identity"
                ? product.id === "celeai"
                  ? "intelligence"
                  : "identity"
                : "events",
  };
}

export function buildAppLauncherItems(
  env: Record<string, string | undefined> = process.env
): AppLauncherItem[] {
  const flags = getEcosystemFeatureSnapshot(env);
  const byId = new Map(ECOSYSTEM_PRODUCTS.map((p) => [p.id, p]));

  const products = LAUNCHER_PRODUCT_ORDER.map((id) => byId.get(id))
    .filter((p): p is EcosystemProductDescriptor => Boolean(p))
    .filter((p) => !isStandaloneLauncherExclusion(p.id))
    .map((p) => mapProduct(p, flags));

  const extras: AppLauncherItem[] = EVENTOS_LAUNCHER_EXTRAS.map((item) => ({
    ...item,
    availability: "available" as const,
    availabilityLabel: "Available",
    navigable: true,
  }));

  const celepalm: AppLauncherItem = {
    id: "celepalm",
    label: "CelePalm",
    purpose:
      "CeleYou premium channel. Guests scan a palm to open your public page — same destination as Smart QR and NFC. Matching stays gated until the scanner is configured.",
    href: "/dashboard/celeid/celepalm",
    iconId: "celepalm",
    accentHex: "#0F766E",
    category: "identity",
    navigable: true,
    // Product hub is always open (pay / bind / consent). Enrollment camera remains flag-gated inside the page.
    availability: "foundation",
    availabilityLabel: flags.celepalmEnrollmentUi ? "Add-on · enroll preview" : "Premium add-on",
  };

  const productsWithoutDuplicateTickets = products.filter((item) => item.href !== "/dashboard/tickets");

  return [...productsWithoutDuplicateTickets, celepalm, ...extras];
}

export function financialQuickActions(flags: Record<EcosystemFeatureKey, boolean>): Array<{
  id: string;
  label: string;
  href: string;
  enabled: boolean;
  reason?: string;
}> {
  const walletOn = flags.sandboxWallet;
  const payOn = flags.sandboxPaymentQr;
  return [
    {
      id: "scan",
      label: "Scan & Pay",
      href: payOn ? "/dashboard/scan?mode=pay" : "/dashboard/celepay",
      enabled: true,
    },
    {
      id: "pay",
      label: "Send",
      href: payOn || walletOn ? "/dashboard/celepay?action=send" : "/dashboard/celepay",
      enabled: payOn || walletOn,
      reason: payOn || walletOn ? undefined : "Payments aren’t available on your account yet",
    },
    {
      id: "receive",
      label: "Receive",
      href: walletOn ? "/dashboard/celepay?action=receive" : "/dashboard/celepay",
      enabled: walletOn,
      reason: walletOn ? undefined : "Receiving money isn’t available yet",
    },
    {
      id: "wallet",
      label: "Add money",
      href: "/dashboard/celepay?action=add",
      enabled: true, // always open — page shows readiness/restricted states
    },
  ];
}
