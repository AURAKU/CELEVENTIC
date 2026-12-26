/** Five-tab mobile navigation — Home · Discover · Scan · Messages · You */

export const MOBILE_TAB_ROUTES = [
  { key: "home", path: "/(tabs)/home", label: "Home", webPath: "/dashboard" },
  { key: "discover", path: "/(tabs)/discover", label: "Discover", webPath: "/dashboard/discover" },
  { key: "scan", path: "/(tabs)/scan", label: "Scan", webPath: "/dashboard/scan" },
  { key: "messages", path: "/(tabs)/messages", label: "Messages", webPath: "/dashboard/messages" },
  { key: "you", path: "/(tabs)/you", label: "You", webPath: "/dashboard/ecosystem" },
] as const;

export type MobileTabKey = (typeof MOBILE_TAB_ROUTES)[number]["key"];

/** Scan is a classifier entrypoint — never silent financial authorization */
export const SCAN_SAFETY_RULE =
  "A scan must never silently authorize a financial transaction or disclose private information.";

/**
 * Discover catalog — shared web + native continuity (UX-1F / UX-1J).
 * Paths are web dashboard routes; native apps map via screen ids later.
 */
export const DISCOVER_CATALOG = [
  {
    id: "events",
    title: "Events",
    description: "Create and manage celebrations",
    webPath: "/dashboard/events",
    screenId: "events.list",
  },
  {
    id: "invitations",
    title: "Invitations",
    description: "Design, send and track invitations",
    webPath: "/dashboard/invitations",
    screenId: "invitations.home",
  },
  {
    id: "tickets",
    title: "Tickets",
    description: "Admissions, sales and CelePass",
    webPath: "/dashboard/tickets",
    screenId: "tickets.home",
  },
  {
    id: "rsvp",
    title: "RSVP & Guests",
    description: "Guest lists and response tracking",
    webPath: "/dashboard/guests?focus=rsvp",
    screenId: "guests.rsvp",
  },
  {
    id: "admission",
    title: "QR Admission",
    description: "Door scanning and check-in",
    webPath: "/dashboard/qr-admission",
    screenId: "admission.scan",
  },
  {
    id: "studio",
    title: "Studio",
    description: "Templates, flyers and creative tools",
    webPath: "/dashboard/design-studio",
    screenId: "studio.home",
  },
  {
    id: "marketplace",
    title: "CeleMarket",
    description: "Shop, book, hire, wholesale, and Business Workspace",
    webPath: "/celemarket",
    screenId: "marketplace.home",
  },
  {
    id: "venues",
    title: "Venues",
    description: "Find spaces for your next event",
    webPath: "/dashboard/venues",
    screenId: "venues.list",
  },
  {
    id: "memory",
    title: "Memory Vault",
    description: "Galleries, tributes and keepsakes",
    webPath: "/dashboard/memory",
    screenId: "memory.home",
  },
  {
    id: "inspiration",
    title: "Inspiration",
    description: "Ideas and creative direction",
    webPath: "/dashboard/inspiration",
    screenId: "inspiration.home",
  },
  {
    id: "workspace",
    title: "Event workspace",
    description: "Professional EventOS organizer dashboard",
    webPath: "/dashboard/workspace",
    screenId: "events.workspace",
  },
] as const;

/** You hub shortcuts — identity & account (no duplicate product implementations). */
export const YOU_HUB_LINKS = [
  {
    id: "celeyou",
    title: "CeleYou",
    description: "Digital cards, NFC, QR, CelePalm, and platform identification — not a government ID",
    webPath: "/dashboard/business-card",
    screenId: "celeyou.home",
  },
  {
    id: "celeyou-nfc",
    title: "NFC & accessories",
    description: "Physical cards and encoding status",
    webPath: "/dashboard/business-card/nfc",
    screenId: "celeyou.nfc",
  },
  {
    id: "celepay",
    title: "CelePay",
    description: "Pay, receive, add money, and balances — practice money only until real payments are available",
    webPath: "/dashboard/celepay",
    screenId: "celepay.home",
  },
  {
    id: "celeyou-palm",
    title: "CelePalm",
    description: "Biometric feature of CeleYou. Enrollment stays gated.",
    webPath: "/dashboard/celeid/celepalm",
    screenId: "celeyou.celepalm",
  },
  {
    id: "celefind",
    title: "CeleFind",
    description: "CeleYou devices and accessories. A passive card is not a live tracker.",
    webPath: "/dashboard/celefind",
    screenId: "celeyou.celefind",
  },
  {
    id: "celeme",
    title: "CeleMe",
    description: "Messages, groups, voice notes, and gated calls",
    webPath: "/dashboard/messages",
    screenId: "celeme.inbox",
  },
  {
    id: "celepocket",
    title: "CelePocket",
    description: "Your Life. Your Agent. Your Pocket.",
    webPath: "/dashboard/celepocket",
    screenId: "celepocket.home",
  },
  {
    id: "privacy",
    title: "Privacy & security",
    description: "CeleYou privacy and account security",
    webPath: "/dashboard/privacy-center",
    screenId: "identity.privacy",
  },
  {
    id: "settings",
    title: "Account settings",
    description: "Profile, notifications and preferences",
    webPath: "/dashboard/settings",
    screenId: "account.settings",
  },
] as const;

/** Provisional Celeventic 2.0 product ids — planning only; do not rename live routes yet. */
export const PROVISIONAL_PRODUCT_IDS = {
  celeMarket: "celemarket",
  celeTickets: "celetickets",
  celeStudio: "celestudio",
} as const;

/** Existing web paths to reuse until branding approval (COM-0 / TIX-0). */
export const LEGACY_COMMERCE_TICKETING_PATHS = {
  marketplace: "/marketplace",
  celemarket: "/celemarket",
  vendorPortal: "/dashboard/vendor-portal",
  tickets: "/dashboard/tickets",
  seating: "/dashboard/seating",
  qrAdmission: "/dashboard/qr-admission",
  designStudio: "/dashboard/design-studio",
} as const;

/** COM-1 / TIX-1 live paths (provisional product names — routes not renamed wholesale). */
export const COM1_TIX1_PATHS = {
  merchantWorkspace: "/dashboard/commerce/store",
  publicStore: "/store/[slug]",
  ticketOffersApi: "/api/tickets/offers",
  merchantsApi: "/api/commerce/merchants/me",
} as const;
