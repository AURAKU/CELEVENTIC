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
}

const HUMAN_AVAILABILITY: Record<
  ProductAvailabilityStage,
  { state: LauncherAvailabilityState; label: string }
> = {
  ACTIVE: { state: "available", label: "Available" },
  FOUNDATION: { state: "foundation", label: "Early access" },
  SANDBOX_GATED: { state: "sandbox", label: "Sandbox / restricted" },
  HARDWARE_GATED: { state: "hardware", label: "Hardware required" },
  PLANNED: { state: "coming_soon", label: "Coming soon" },
};

/** Extra EventOS surfaces required by UX-1C that are not standalone brand-registry products. */
const EVENTOS_LAUNCHER_EXTRAS: readonly Omit<AppLauncherItem, "availability" | "availabilityLabel" | "navigable">[] = [
  {
    id: "events",
    label: "Events",
    purpose: "Create and manage events, guests and admission",
    href: "/dashboard/events",
    iconId: "brand-logo",
    accentHex: "#0B8A83",
    category: "events",
  },
  {
    id: "invitations",
    label: "Invitations",
    purpose: "Design, send and track digital invitations",
    href: "/dashboard/invitations",
    iconId: "studio-pen",
    accentHex: "#0F766E",
    category: "events",
  },
  {
    id: "event-workspace",
    label: "Event workspace",
    purpose: "Professional EventOS organizer dashboard",
    href: "/dashboard/workspace",
    iconId: "brand-logo",
    accentHex: "#0B8A83",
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
      availabilityLabel = "Sandbox QR";
    } else {
      availability = "restricted";
      availabilityLabel = "Gated — open for status";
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
      availabilityLabel = "Preview gated";
    }
  }

  if (product.id === "celewallet") {
    // Always navigable to consumer wallet route — page itself must show infra/REG honesty
    navigable = true;
    if (!flags.sandboxWallet) {
      availability = "restricted";
      availabilityLabel = "Restricted";
    } else {
      availability = "sandbox";
      availabilityLabel = "Sandbox";
    }
  }

  if (product.id === "celerewards") {
    navigable = true;
    availability = "restricted";
    availabilityLabel = "No funded balance";
  }

  if (product.id === "celefind") {
    navigable = true;
    availability = flags.celefindPreview ? "foundation" : "restricted";
    availabilityLabel = flags.celefindPreview ? "Recovery preview" : "No live tracking";
  }

  if (product.id === "celebusiness") {
    navigable = true;
    if (flags.celeBusinessPreview) {
      availability = "foundation";
      availabilityLabel = "Vendor operations";
    } else {
      availability = "restricted";
      availabilityLabel = "Vendor tools";
    }
  }

  if (product.id === "celeme") {
    navigable = true;
    availability = "foundation";
    availabilityLabel = "Available";
  }

  const label =
    product.id === "celeai"
      ? CELEPOCKET_PRODUCT_NAME
      : product.displayName.replace(/^Celeventic /, "");

  return {
    id: product.id,
    label,
    purpose: product.id === "celeai" ? CELEPOCKET_COPY.slogan.en : product.tagline,
    href: product.primaryRoute,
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
    .map((p) => mapProduct(p, flags));

  const extras: AppLauncherItem[] = EVENTOS_LAUNCHER_EXTRAS.map((item) => ({
    ...item,
    availability: "available" as const,
    availabilityLabel: "Available",
    navigable: true,
  }));

  // Prefer a stable consumer-facing order: core apps then EventOS extras
  return [...products, ...extras];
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
      label: "Scan",
      href: "/dashboard/scan",
      enabled: true,
    },
    {
      id: "pay",
      label: "Pay",
      href: payOn ? "/dashboard/scan?mode=pay" : "/dashboard/celepay",
      enabled: payOn || walletOn,
      reason: payOn || walletOn ? undefined : "Payments open when the CelePay sandbox is enabled",
    },
    {
      id: "receive",
      label: "Receive",
      href: walletOn ? "/dashboard/celepay?action=receive" : "/dashboard/celepay",
      enabled: walletOn,
      reason: walletOn ? undefined : "Receive QR opens when the CelePay sandbox is enabled",
    },
    {
      id: "wallet",
      label: "Wallet",
      href: "/dashboard/celepay",
      enabled: true, // always open — page shows readiness/restricted states
    },
  ];
}
