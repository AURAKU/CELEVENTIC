import { CELEVENTIC_GUIDE_CATALOG } from "./catalog";
import {
  CELEYOU_GUEST_HELP_INTRO,
  CELEYOU_GUEST_HELP_TOPICS,
  CELEYOU_STUDIO_HELP_INTRO,
  CELEYOU_STUDIO_HELP_TOPICS,
  type ContextHelpTopic,
} from "./celeyou-help";

export type { ContextHelpTopic };

export interface ContextHelpMapping {
  routePrefix: string;
  guideSlugs: string[];
  tourId?: string;
  label: string;
  intro?: string;
  topics?: ContextHelpTopic[];
}

/**
 * Route-aware contextual help (§58/§62). Invitation templates & /invite blocked.
 */
export const CONTEXT_HELP_MAP: ContextHelpMapping[] = [
  {
    routePrefix: "/dashboard/guests",
    guideSlugs: ["add-guests", "import-guests", "guest-tags", "troubleshoot-rsvp-fail"],
    tourId: "guest-list",
    label: "Guest list help",
  },
  {
    routePrefix: "/dashboard/seating",
    guideSlugs: ["seating-organizer", "smart-auto-seating", "find-your-seat", "troubleshoot-seat-not-found"],
    tourId: "seating",
    label: "Seating help",
  },
  {
    routePrefix: "/dashboard/events",
    guideSlugs: ["event-guide-organizer", "programme-and-menu", "event-guide-qr", "collaboration-workspace"],
    tourId: "event-workspace",
    label: "Event & Guide help",
  },
  {
    routePrefix: "/dashboard/qr-hub",
    guideSlugs: ["qr-hub", "event-guide-qr", "generate-qr-identities", "vendor-passes-organizer"],
    tourId: "qr-hub",
    label: "QR Hub help",
  },
  {
    routePrefix: "/dashboard/qr-admission",
    guideSlugs: ["qr-admission-organizer", "offline-admission", "scan-guest"],
    tourId: "qr-admission",
    label: "QR admission help",
  },
  {
    routePrefix: "/dashboard/qr",
    guideSlugs: ["qr-admission-organizer", "offline-admission", "scan-guest", "troubleshoot-qr-wont-scan"],
    tourId: "qr-admission",
    label: "QR admission help",
  },
  {
    routePrefix: "/dashboard/invitations",
    guideSlugs: ["build-an-invitation", "open-your-invitation", "group-invitations-organizer"],
    tourId: "invitation-studio",
    label: "Invitation Studio help",
  },
  {
    routePrefix: "/dashboard/memory",
    guideSlugs: ["memory-vault-organizer", "memory-vault-guest", "wishes-organizer", "troubleshoot-memory-upload-failed"],
    label: "Memory Vault help",
  },
  {
    routePrefix: "/dashboard/tickets",
    guideSlugs: ["tickets-organizer", "tickets-overview", "payments-overview"],
    label: "Tickets help",
  },
  {
    routePrefix: "/dashboard/gifts",
    guideSlugs: ["gifts-organizer", "organizer-gifts", "wallet-organizer"],
    label: "Gifts help",
  },
  {
    routePrefix: "/dashboard/wallet",
    guideSlugs: ["wallet-organizer", "payments-overview", "gifts-organizer"],
    label: "Wallet help",
  },
  {
    routePrefix: "/dashboard/contributions",
    guideSlugs: ["contributions-organizer", "gifts-organizer"],
    label: "Contributions help",
  },
  {
    routePrefix: "/marketplace",
    guideSlugs: ["marketplace-organizer", "marketplace-basics", "venues-organizer"],
    label: "Marketplace help",
  },
  {
    routePrefix: "/venues",
    guideSlugs: ["venues-organizer", "marketplace-basics"],
    label: "Venues help",
  },
  {
    routePrefix: "/dashboard/venues",
    guideSlugs: ["venues-organizer", "marketplace-organizer"],
    label: "Venues help",
  },
  {
    routePrefix: "/dashboard/vendor-portal",
    guideSlugs: ["vendor-portal", "vendor-pass", "troubleshoot-vendor-pass"],
    label: "Vendor portal help",
  },
  {
    routePrefix: "/dashboard/messages",
    guideSlugs: ["communications-organizer"],
    label: "Messages help",
  },
  {
    routePrefix: "/dashboard/campaigns",
    guideSlugs: ["communications-organizer"],
    label: "Campaigns help",
  },
  {
    routePrefix: "/dashboard/settings",
    guideSlugs: ["settings-overview", "privacy-security", "payments-overview"],
    label: "Settings help",
  },
  {
    routePrefix: "/dashboard/privacy-center",
    guideSlugs: ["privacy-security", "privacy-and-data"],
    label: "Privacy help",
  },
  {
    routePrefix: "/dashboard/funeral",
    guideSlugs: ["event-os-funeral", "contributions-organizer", "memory-vault-organizer"],
    label: "FuneralOS help",
  },
  {
    routePrefix: "/dashboard/getting-started",
    guideSlugs: ["organizer-quick-start", "create-an-event", "build-an-invitation"],
    tourId: "organizer-quick-start",
    label: "Getting started",
  },
  {
    routePrefix: "/dashboard/design-studio/creators",
    guideSlugs: ["celeventic-creators", "design-studio"],
    label: "Celeventic Creators help",
  },
  {
    routePrefix: "/dashboard/earnings",
    guideSlugs: ["celeventic-creators"],
    label: "Seller earnings help",
  },
  {
    routePrefix: "/dashboard/design-studio",
    guideSlugs: ["design-studio", "build-an-invitation", "celeventic-creators"],
    label: "Design Studio help",
  },
  {
    routePrefix: "/dashboard/celeid",
    guideSlugs: ["celeyou", "open-a-celeyou"],
    tourId: "celeyou-studio",
    label: "CeleYou and CeleID help",
    intro: CELEYOU_STUDIO_HELP_INTRO,
    topics: CELEYOU_STUDIO_HELP_TOPICS,
  },
  {
    routePrefix: "/dashboard/business-card",
    guideSlugs: ["celeyou", "open-a-celeyou"],
    tourId: "celeyou-studio",
    label: "CeleYou help",
    intro: CELEYOU_STUDIO_HELP_INTRO,
    topics: CELEYOU_STUDIO_HELP_TOPICS,
  },
  {
    routePrefix: "/digital-cards",
    guideSlugs: ["celeyou", "open-a-celeyou"],
    label: "CeleYou help",
    intro: CELEYOU_STUDIO_HELP_INTRO,
    topics: CELEYOU_STUDIO_HELP_TOPICS,
  },
  {
    routePrefix: "/card",
    guideSlugs: ["open-a-celeyou", "celeyou"],
    label: "CeleYou help",
    intro: CELEYOU_GUEST_HELP_INTRO,
    topics: CELEYOU_GUEST_HELP_TOPICS,
  },
  {
    routePrefix: "/admission",
    guideSlugs: ["your-qr-admission-pass", "troubleshoot-qr-wont-scan"],
    label: "Admission pass help",
  },
  {
    routePrefix: "/guide",
    guideSlugs: ["how-celeventic-works", "welcome-to-celeventic"],
    label: "Learn Celeventic",
  },
  {
    routePrefix: "/discover",
    guideSlugs: ["find-public-events", "how-celeventic-works"],
    label: "Public events help",
  },
  {
    routePrefix: "/shop",
    guideSlugs: ["shop", "celebusiness", "celepay"],
    label: "Shop help",
  },
  {
    routePrefix: "/tickets/catalogue",
    guideSlugs: ["tickets-organizer", "tickets-overview"],
    label: "Ticket templates help",
  },
  {
    routePrefix: "/tickets",
    guideSlugs: ["celepass", "tickets-organizer"],
    label: "CelePass help",
  },
  {
    routePrefix: "/dashboard/ticketing",
    guideSlugs: ["celepass", "tickets-organizer"],
    label: "Venue seating help",
  },
  {
    routePrefix: "/dashboard/celepay",
    guideSlugs: ["celepay", "payments-overview"],
    label: "CelePay help",
  },
  {
    routePrefix: "/dashboard/celewallet",
    guideSlugs: ["celepay", "wallet-organizer"],
    label: "CelePay help",
  },
  {
    routePrefix: "/dashboard/celepocket",
    guideSlugs: ["celepocket"],
    label: "CelePocket help",
  },
  {
    routePrefix: "/dashboard/celefind",
    guideSlugs: ["celefind", "celeyou"],
    label: "CeleFind help",
  },
  {
    routePrefix: "/celemarket",
    guideSlugs: ["celemarket", "shop", "celebusiness"],
    label: "CeleMarket help",
  },
  {
    routePrefix: "/celeyou/shop",
    guideSlugs: ["celeyou-shop", "celeyou"],
    label: "CeleYou store help",
  },
  {
    routePrefix: "/dashboard/celemarket",
    guideSlugs: ["celebusiness", "celemarket", "shop"],
    label: "Business Workspace help",
  },
  {
    routePrefix: "/admin/celemarket",
    guideSlugs: ["celemarket", "admin-guide-manager"],
    label: "CeleMarket admin help",
  },
  {
    routePrefix: "/admin/celeyou/commerce",
    guideSlugs: ["celeyou-shop", "celeyou"],
    label: "CeleYou hardware commerce help",
  },
  {
    routePrefix: "/dashboard/celebusiness",
    guideSlugs: ["celebusiness", "shop"],
    label: "CeleBusiness help",
  },
  {
    routePrefix: "/dashboard/commerce",
    guideSlugs: ["celebusiness", "shop"],
    label: "CeleBusiness help",
  },
  {
    routePrefix: "/dashboard/celerewards",
    guideSlugs: ["celerewards"],
    label: "CeleRewards help",
  },
  {
    routePrefix: "/dashboard/messages",
    guideSlugs: ["celeme", "communications-organizer"],
    label: "CeleMe help",
  },
  {
    routePrefix: "/dashboard/celeid/celepalm",
    guideSlugs: ["celepalm", "celeyou"],
    label: "CelePalm help",
  },
  {
    routePrefix: "/scan/palm",
    guideSlugs: ["celepalm"],
    label: "CelePalm help",
  },
  {
    routePrefix: "/palm",
    guideSlugs: ["celepalm"],
    label: "CelePalm help",
  },
  {
    routePrefix: "/dashboard/scan",
    guideSlugs: ["celepalm"],
    label: "CelePalm help",
  },
  {
    routePrefix: "/qr/scan",
    guideSlugs: ["celepalm"],
    label: "Scanner help",
  },
  {
    routePrefix: "/admin/integrations",
    guideSlugs: ["admin-integrations"],
    label: "Integrations help",
  },
  {
    routePrefix: "/admin/api-settings",
    guideSlugs: ["admin-integrations"],
    label: "Integrations help",
  },
];

export const CONTEXT_HELP_BLOCKLIST_PREFIXES = [
  "/invite/",
  "/invitations/templates",
  "/event-guide/",
  "/auth/",
];

export function isContextHelpAllowed(pathname: string): boolean {
  const path = pathname.split("?")[0] || "/";
  if (CONTEXT_HELP_BLOCKLIST_PREFIXES.some((p) => path === p || path.startsWith(p))) {
    return false;
  }
  return true;
}

export function resolveContextHelp(pathname: string): ContextHelpMapping | null {
  if (!isContextHelpAllowed(pathname)) return null;
  const path = pathname.split("?")[0] || "/";
  const matches = CONTEXT_HELP_MAP.filter(
    (m) => path === m.routePrefix || path.startsWith(m.routePrefix + "/")
  ).sort((a, b) => b.routePrefix.length - a.routePrefix.length);
  return matches[0] ?? null;
}

export function getContextGuideTitles(pathname: string): Array<{ slug: string; title: string }> {
  const mapping = resolveContextHelp(pathname);
  if (!mapping) return [];
  return mapping.guideSlugs
    .map((slug) => {
      const g = CELEVENTIC_GUIDE_CATALOG.find((c) => c.slug === slug);
      return g ? { slug: g.slug, title: g.title } : null;
    })
    .filter(Boolean) as Array<{ slug: string; title: string }>;
}
