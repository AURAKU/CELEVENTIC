import {
  Archive,
  Armchair,
  BookMarked,
  BookOpen,
  Briefcase,
  Building2,
  CalendarDays,
  Compass,
  LayoutDashboard,
  LayoutTemplate,
  Mail,
  MapPin,
  Palette,
  QrCode,
  Radar,
  ShoppingBag,
  Star,
  Ticket,
  Users,
  Wallet,
} from "lucide-react";
import type { ComponentType } from "react";
import { CeleYouMarkIcon } from "@/components/digital-business-card/celeyou-brand-mark";
import { CeleMeMarkIcon } from "@/components/landing/celeme-mark-icon";
import { CelePocketMarkIcon } from "@/components/landing/celepocket-mark-icon";
import { MarketplaceIcon } from "@/components/icons/shell-icon";

export type ServiceIntent = "host" | "guest" | "vendor" | "smartcard";
export type ServiceGroup = "events" | "identity" | "discovery" | "creative" | "payments" | "later";
export type ServiceAvailability = "public" | "account" | "soon";

export type LandingService = {
  id: string;
  group: ServiceGroup;
  nameKey: string;
  availability: ServiceAvailability;
  exploreHref?: string;
  appHref?: string;
  intent?: ServiceIntent;
  icon: ComponentType<{ className?: string }>;
  iconClassName?: string;
  /** Short hierarchy note. Not a second product. */
  detailKey?: string;
  /**
   * Homepage door. False keeps the route in the directory without a card.
   * Those entries are opened from the service they belong to.
   */
  home?: boolean;
};

export const SERVICE_GROUPS: ReadonlyArray<{ id: ServiceGroup; titleKey: string }> = [
  { id: "events", titleKey: "landing.eco_group_events" },
  { id: "identity", titleKey: "landing.eco_group_identity" },
  { id: "discovery", titleKey: "landing.eco_group_discovery" },
  { id: "creative", titleKey: "landing.eco_group_creative" },
  { id: "payments", titleKey: "landing.eco_group_payments" },
  { id: "later", titleKey: "landing.eco_group_soon" },
];

/**
 * Public directory. `public` opens without an account. `account` opens the
 * tool when signed in and the register gate otherwise. `soon` is visible and
 * not a live payment, wallet, or biometric flow.
 * CelePalm and CeleWallet stay off this directory.
 */
export const LANDING_DIRECTORY: LandingService[] = [
  { id: "invitations", group: "events", nameKey: "landing.pill_invitations", availability: "public", exploreHref: "/invitations", appHref: "/dashboard/invitations", intent: "host", icon: Mail },
  { id: "events", group: "events", nameKey: "dashboard.nav_events", availability: "public", exploreHref: "/discover", appHref: "/dashboard/events", intent: "host", icon: CalendarDays },
  {
    id: "tickets",
    group: "events",
    nameKey: "landing.pill_tickets",
    availability: "public",
    exploreHref: "/tickets/catalogue",
    appHref: "/dashboard/tickets",
    intent: "host",
    icon: Ticket,
  },
  { id: "invitation-templates", group: "events", nameKey: "landing.eco_invitation_templates", availability: "public", exploreHref: "/invitations/catalogue", appHref: "/invitations/catalogue", intent: "host", icon: LayoutTemplate, home: false },
  { id: "rsvp", group: "events", nameKey: "dashboard.nav_rsvp", availability: "account", appHref: "/dashboard/guests?focus=rsvp", intent: "host", icon: Users, home: false },
  { id: "seating", group: "events", nameKey: "dashboard.nav_seating", availability: "account", appHref: "/dashboard/seating", intent: "host", icon: Armchair, home: false },
  { id: "admission", group: "events", nameKey: "dashboard.nav_qr", availability: "account", appHref: "/dashboard/qr-admission", intent: "host", icon: QrCode },
  { id: "discover", group: "events", nameKey: "landing.pill_discover", availability: "public", exploreHref: "/discover", appHref: "/dashboard/discover", intent: "guest", icon: Compass, home: false },
  { id: "celeyou", group: "identity", nameKey: "landing.pill_cards", availability: "public", exploreHref: "/digital-cards", appHref: "/dashboard/business-card", intent: "smartcard", icon: CeleYouMarkIcon, iconClassName: "h-6 w-6" },
  { id: "celeme", group: "identity", nameKey: "landing.eco_celeme", availability: "account", appHref: "/dashboard/messages", intent: "guest", icon: CeleMeMarkIcon, iconClassName: "h-6 w-6" },
  { id: "marketplace", group: "discovery", nameKey: "landing.pill_marketplace", availability: "public", exploreHref: "/marketplace", appHref: "/marketplace", intent: "guest", icon: MarketplaceIcon, iconClassName: "h-6 w-6" },
  { id: "products", group: "discovery", nameKey: "landing.eco_products", availability: "public", exploreHref: "/shop", appHref: "/shop", intent: "guest", icon: ShoppingBag, home: false },
  { id: "vendors", group: "discovery", nameKey: "landing.eco_vendor_directory", availability: "public", exploreHref: "/marketplace?listing=vendors", appHref: "/marketplace?listing=vendors", intent: "guest", icon: Briefcase, home: false },
  { id: "venues", group: "discovery", nameKey: "dashboard.nav_venues", availability: "public", exploreHref: "/marketplace?category=Venues", appHref: "/marketplace?category=Venues", intent: "guest", icon: MapPin, home: false },
  { id: "guide", group: "discovery", nameKey: "landing.eco_guide", availability: "public", exploreHref: "/guide", appHref: "/guide", intent: "guest", icon: BookOpen, home: false },
  { id: "studio", group: "creative", nameKey: "dashboard.nav_design_studio", availability: "account", appHref: "/dashboard/design-studio", intent: "host", icon: Palette },
  { id: "memorybook", group: "creative", nameKey: "landing.eco_memorybook", availability: "account", appHref: "/studio/memorybook", intent: "host", icon: BookMarked, home: false },
  { id: "memory", group: "creative", nameKey: "dashboard.nav_memory", availability: "account", appHref: "/dashboard/memory", intent: "host", icon: Archive },
  { id: "workspace", group: "creative", nameKey: "landing.eco_workspace", availability: "account", appHref: "/dashboard/workspace", intent: "host", icon: LayoutDashboard, home: false },
  { id: "celepay", group: "payments", nameKey: "landing.eco_celepay", detailKey: "landing.eco_celepay_not_live", availability: "account", appHref: "/dashboard/celepay", intent: "guest", icon: Wallet },
  { id: "celepocket", group: "later", nameKey: "landing.eco_celepocket", availability: "account", appHref: "/dashboard/celepocket", intent: "guest", icon: CelePocketMarkIcon, iconClassName: "h-6 w-6", home: false },
  { id: "celefind", group: "later", nameKey: "landing.eco_celefind", detailKey: "landing.eco_celefind_detail", availability: "account", appHref: "/dashboard/celefind", intent: "guest", icon: Radar, home: false },
  { id: "celebusiness", group: "later", nameKey: "landing.eco_celebusiness", availability: "account", appHref: "/dashboard/celebusiness", intent: "vendor", icon: Building2, home: false },
  { id: "celerewards", group: "later", nameKey: "landing.eco_celerewards", detailKey: "landing.eco_celerewards_detail", availability: "account", appHref: "/dashboard/celerewards", intent: "guest", icon: Star, home: false },
];

/**
 * First screen: the service apps people open for a celebration.
 * Door tools and restricted products stay under All services.
 */
export const HOME_PRIMARY_IDS = [
  "celeyou",
  "invitations",
  "events",
  "studio",
  "tickets",
  "celepay",
  "marketplace",
  "celepocket",
] as const;

/**
 * Supporting tools and restricted products. Not a second copy of the apps above.
 */
export const HOME_MORE_IDS = [
  "admission",
  "celebusiness",
  "guide",
  "celeme",
  "memory",
  "celerewards",
] as const;

/** Full homepage directory. Primary first, then All services. */
export const APP_LAUNCHER_IDS = [...HOME_PRIMARY_IDS, ...HOME_MORE_IDS] as const;

/** Services a guest can open without creating an account. */
export const PUBLIC_SHORTCUTS = ["invitations", "marketplace", "celeyou", "events"] as const;

export function serviceOpenHref(service: LandingService, signedIn: boolean): string | null {
  if (service.availability === "soon") return null;
  if (signedIn && service.appHref) return service.appHref;
  if (service.availability === "public" && service.exploreHref) return service.exploreHref;
  if (service.appHref && service.intent) {
    const params = new URLSearchParams({
      intent: service.intent,
      next: service.appHref,
      callbackUrl: service.appHref,
    });
    return `/auth/register?${params.toString()}`;
  }
  return service.exploreHref ?? null;
}
