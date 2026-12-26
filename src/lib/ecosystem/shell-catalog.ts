/**
 * Web shell catalogs (UX-1F). Keep in sync with packages/contracts/src/navigation.ts (UX-1J).
 */

import { CELEPOCKET_COPY } from "./celepocket-identity";

export const DISCOVER_CATALOG = [
  {
    id: "events",
    title: "Events",
    description: "Create and manage celebrations",
    webPath: "/dashboard/events",
  },
  {
    id: "invitations",
    title: "Invitations",
    description: "Design, send and track invitations",
    webPath: "/dashboard/invitations",
  },
  {
    id: "tickets",
    title: "Tickets",
    description: "Admissions, sales and CelePass",
    webPath: "/dashboard/tickets",
  },
  {
    id: "rsvp",
    title: "RSVP & Guests",
    description: "Guest lists and response tracking",
    webPath: "/dashboard/guests?focus=rsvp",
  },
  {
    id: "admission",
    title: "QR Admission",
    description: "Door scanning and check-in",
    webPath: "/dashboard/qr-admission",
  },
  {
    id: "studio",
    title: "Studio",
    description: "Templates, flyers and creative tools",
    webPath: "/dashboard/design-studio",
  },
  {
    id: "marketplace",
    title: "CeleMarket",
    description: "Shop, book, hire, wholesale, and Business Workspace",
    webPath: "/celemarket",
  },
  {
    id: "venues",
    title: "Venues",
    description: "Find spaces for your next event",
    webPath: "/dashboard/venues",
  },
  {
    id: "memory",
    title: "Memory Vault",
    description: "Galleries, tributes and keepsakes",
    webPath: "/dashboard/memory",
  },
  {
    id: "inspiration",
    title: "Inspiration",
    description: "Ideas and creative direction",
    webPath: "/dashboard/inspiration",
  },
  {
    id: "workspace",
    title: "Event workspace",
    description: "Professional EventOS organizer dashboard",
    webPath: "/dashboard/workspace",
  },
] as const;

export const YOU_HUB_LINKS = [
  {
    id: "celeyou",
    title: "CeleYou",
    description: "Digital cards, NFC, QR, CelePalm, and platform identification — not a government ID",
    webPath: "/dashboard/business-card",
  },
  {
    id: "celeyou-nfc",
    title: "NFC & accessories",
    description: "Cards you can tap or scan",
    webPath: "/dashboard/business-card/nfc",
  },
  {
    id: "celepay",
    title: "CelePay",
    description: "Pay, receive, add money, and balances — practice money only until real payments are available",
    webPath: "/dashboard/celepay",
  },
  {
    id: "celeyou-palm",
    title: "CelePalm",
    description: "Palm enrollment for CeleYou. Not available on every account yet.",
    webPath: "/dashboard/celeid/celepalm",
  },
  {
    id: "celefind",
    title: "CeleFind",
    description: "CeleYou devices and accessories. A passive card is not a live tracker.",
    webPath: "/dashboard/celefind",
  },
  {
    id: "celeme",
    title: "CeleMe",
    description: "Messages, groups, voice notes, and gated calls",
    webPath: "/dashboard/messages",
  },
  {
    id: "celepocket",
    title: "CelePocket",
    description: CELEPOCKET_COPY.slogan.en,
    webPath: "/dashboard/celepocket",
  },
  {
    id: "privacy",
    title: "Privacy & security",
    description: "CeleYou privacy and account security",
    webPath: "/dashboard/privacy-center",
  },
  {
    id: "settings",
    title: "Account settings",
    description: "Profile, notifications and preferences",
    webPath: "/dashboard/settings",
  },
] as const;
