export type AppFamilyId =
  | "identity"
  | "finance"
  | "intelligence"
  | "commerce"
  | "events"
  | "creative"
  | "memories";

export interface AppFamilyLink {
  href: string;
  labelKey: string;
}

export interface AppFamilySpec {
  id: AppFamilyId;
  labelKey: string;
  links: readonly AppFamilyLink[];
}

export const APP_FAMILIES: Record<AppFamilyId, AppFamilySpec> = {
  identity: {
    id: "identity",
    labelKey: "family.identity",
    links: [
      { href: "/dashboard/celeid", labelKey: "dashboard.nav_celeid" },
      { href: "/dashboard/business-card", labelKey: "dashboard.nav_business_card" },
      { href: "/dashboard/scan", labelKey: "family.scan" },
      { href: "/celeyou/shop", labelKey: "identity.hardware_shop" },
      { href: "/dashboard/celeid/celepalm", labelKey: "identity.palm" },
      { href: "/dashboard/celefind", labelKey: "identity.find" },
    ],
  },
  finance: {
    id: "finance",
    labelKey: "family.finance",
    links: [
      { href: "/dashboard/celepay", labelKey: "family.pay" },
      { href: "/dashboard/gifts", labelKey: "dashboard.nav_gifts" },
      { href: "/dashboard/celerewards", labelKey: "family.rewards" },
      { href: "/dashboard/wallet", labelKey: "family.event_ledger" },
    ],
  },
  intelligence: {
    id: "intelligence",
    labelKey: "family.intelligence",
    links: [
      { href: "/dashboard/celepocket", labelKey: "family.pocket" },
      { href: "/dashboard/messages", labelKey: "dashboard.nav_messages" },
      { href: "/dashboard/celeid/celepalm", labelKey: "identity.palm" },
      { href: "/dashboard/celefind", labelKey: "identity.find" },
    ],
  },
  commerce: {
    id: "commerce",
    labelKey: "family.commerce",
    links: [
      { href: "/celemarket", labelKey: "dashboard.nav_celemarket" },
      { href: "/dashboard/celemarket", labelKey: "dashboard.nav_business_workspace" },
      { href: "/celeyou/shop", labelKey: "identity.hardware_shop" },
      { href: "/marketplace", labelKey: "dashboard.nav_marketplace" },
    ],
  },
  events: {
    id: "events",
    labelKey: "family.events",
    links: [
      { href: "/dashboard/events", labelKey: "dashboard.nav_events" },
      { href: "/dashboard/invitations", labelKey: "family.invitations" },
      { href: "/dashboard/tickets", labelKey: "family.tickets" },
      { href: "/dashboard/seating", labelKey: "family.seating" },
    ],
  },
  creative: {
    id: "creative",
    labelKey: "family.creative",
    links: [
      { href: "/dashboard/design-studio", labelKey: "dashboard.nav_design_studio" },
      { href: "/dashboard/design-studio/marketplace", labelKey: "dashboard.nav_template_marketplace" },
      { href: "/dashboard/flyers", labelKey: "dashboard.nav_flyer_studio" },
      { href: "/dashboard/invitations?tab=studio", labelKey: "dashboard.nav_invitation_studio" },
    ],
  },
  memories: {
    id: "memories",
    labelKey: "family.memories",
    links: [
      { href: "/dashboard/memory", labelKey: "dashboard.nav_memory" },
      { href: "/studio/memorybook", labelKey: "landing.eco_memorybook" },
      { href: "/dashboard/celerewards", labelKey: "family.rewards" },
    ],
  },
};
