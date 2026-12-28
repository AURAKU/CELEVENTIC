import type { ComponentType } from "react";
import {
  NavHomeIcon,
  CreateIcon,
  InviteIcon,
  PeopleIcon,
  InspirationIcon,
  RsvpIcon,
  TicketingIcon,
  SeatingIcon,
  AdmissionIcon,
  QrHubIcon,
  StudioIcon,
  CeleYouIcon,
  NfcIcon,
  ReceiptIcon,
  ShieldIcon,
  MailIcon,
  FlyerIcon,
  LayersIcon,
  UploadIcon,
  SwatchIcon,
  MarketplaceIcon,
  VenuesIcon,
  HeartIcon,
  BookingsIcon,
  DiscoverIcon,
  MessagesIcon,
  MegaphoneIcon,
  WalletIcon,
  GiftIcon,
  CardIcon,
  PackageIcon,
  BanknoteIcon,
  AnalyticsIcon,
  MemoryIcon,
  HelpIcon,
  ArchiveIcon,
  FlameIcon,
  BloomIcon,
  VideoIcon,
  YouIcon,
  OrgIcon,
  PlugIcon,
  LockIcon,
  SettingsIcon,
  ClockIcon,
  StarIcon,
  VendorsIcon,
  EventsIcon,
} from "@/components/icons/shell-icon";

export type WorkspaceId = "organizer" | "vendor" | "funeral" | "admin";

export interface NavItem {
  href: string;
  labelKey: string;
  icon: ComponentType<{ className?: string }>;
  exact?: boolean;
  /** Platform admin only. Hidden from organizer/staff/vendor UIs */
  adminOnly?: boolean;
}

export interface NavSection {
  id: string;
  labelKey: string;
  items: NavItem[];
}

export const ORGANIZER_NAV: NavSection[] = [
  {
    id: "home",
    labelKey: "dashboard.nav_section_home",
    items: [
      { href: "/dashboard", labelKey: "dashboard.nav_home", icon: NavHomeIcon, exact: true },
    ],
  },
  {
    id: "events",
    labelKey: "dashboard.nav_section_events",
    items: [
      { href: "/dashboard/events", labelKey: "dashboard.nav_events", icon: EventsIcon },
      { href: "/dashboard/events/create", labelKey: "dashboard.nav_create_event", icon: CreateIcon },
      { href: "/dashboard/invitations/workspace", labelKey: "dashboard.nav_collaborations", icon: InviteIcon },
      { href: "/dashboard/organizers", labelKey: "dashboard.nav_find_organizer", icon: PeopleIcon },
      { href: "/dashboard/ai-planner", labelKey: "dashboard.nav_ai_planner", icon: InspirationIcon },
    ],
  },
  {
    id: "guests",
    labelKey: "dashboard.nav_section_guests",
    items: [
      { href: "/dashboard/guests", labelKey: "dashboard.nav_guests", icon: PeopleIcon },
      { href: "/dashboard/guests?focus=rsvp", labelKey: "dashboard.nav_rsvp", icon: RsvpIcon },
      { href: "/dashboard/tickets", labelKey: "dashboard.nav_tickets", icon: TicketingIcon },
      { href: "/dashboard/seating", labelKey: "dashboard.nav_seating", icon: SeatingIcon },
      { href: "/dashboard/qr-admission", labelKey: "dashboard.nav_qr", icon: AdmissionIcon },
      { href: "/dashboard/qr-hub", labelKey: "dashboard.nav_qr_hub", icon: QrHubIcon },
    ],
  },
  {
    id: "design",
    labelKey: "dashboard.nav_section_design",
    items: [
      { href: "/dashboard/design-studio", labelKey: "dashboard.nav_design_studio", icon: StudioIcon },
      { href: "/dashboard/celeid", labelKey: "dashboard.nav_celeid", icon: CeleYouIcon },
      { href: "/dashboard/business-card", labelKey: "dashboard.nav_business_card", icon: CeleYouIcon },
      { href: "/dashboard/business-card/tap", labelKey: "dashboard.nav_tap_to_connect", icon: NfcIcon },
      { href: "/dashboard/business-card/billing", labelKey: "dashboard.nav_smartcard_billing", icon: ReceiptIcon },
      {
        href: "/dashboard/business-card/services",
        labelKey: "dashboard.nav_celeyou_services",
        icon: ShieldIcon,
        adminOnly: true,
      },
      { href: "/dashboard/invitations?tab=studio", labelKey: "dashboard.nav_invitation_studio", icon: InviteIcon },
      { href: "/dashboard/flyers", labelKey: "dashboard.nav_flyer_studio", icon: FlyerIcon },
      { href: "/dashboard/design-studio/assets", labelKey: "dashboard.nav_asset_library", icon: LayersIcon },
      { href: "/dashboard/inspiration", labelKey: "dashboard.nav_inspiration", icon: InspirationIcon },
      { href: "/dashboard/design-studio/templates", labelKey: "dashboard.nav_my_templates", icon: LayersIcon },
      { href: "/dashboard/design-studio/creators", labelKey: "dashboard.nav_creators", icon: StarIcon },
    ],
  },
  {
    id: "marketplace",
    labelKey: "dashboard.nav_section_marketplace",
    items: [
      { href: "/celemarket", labelKey: "dashboard.nav_celemarket", icon: MarketplaceIcon },
      { href: "/marketplace", labelKey: "dashboard.nav_marketplace", icon: MarketplaceIcon },
      { href: "/dashboard/celemarket", labelKey: "dashboard.nav_business_workspace", icon: VendorsIcon },
      { href: "/dashboard/venues", labelKey: "dashboard.nav_venues", icon: VenuesIcon },
      { href: "/dashboard/my-collection", labelKey: "dashboard.nav_saved", icon: HeartIcon },
      { href: "/dashboard/quotes", labelKey: "dashboard.nav_quotes", icon: ReceiptIcon },
      { href: "/dashboard/bookings", labelKey: "dashboard.nav_bookings", icon: BookingsIcon },
      { href: "/dashboard/discovery", labelKey: "dashboard.nav_discovery", icon: DiscoverIcon },
      { href: "/dashboard/design-studio/marketplace", labelKey: "dashboard.nav_template_marketplace", icon: MarketplaceIcon },
    ],
  },
  {
    id: "communications",
    labelKey: "dashboard.nav_section_communications",
    items: [
      { href: "/dashboard/messages", labelKey: "dashboard.nav_messages", icon: MessagesIcon },
      { href: "/dashboard/campaigns", labelKey: "dashboard.nav_campaigns", icon: MegaphoneIcon },
      { href: "/dashboard/campaigns?channel=EMAIL", labelKey: "dashboard.nav_email", icon: MailIcon },
      { href: "/dashboard/campaigns?channel=SMS", labelKey: "dashboard.nav_sms", icon: MessagesIcon },
      { href: "/dashboard/campaigns?channel=WHATSAPP", labelKey: "dashboard.nav_whatsapp", icon: MessagesIcon },
    ],
  },
  {
    id: "finance",
    labelKey: "dashboard.nav_section_finance",
    items: [
      { href: "/dashboard/wallet?view=overview", labelKey: "dashboard.nav_wallet", icon: WalletIcon },
      { href: "/dashboard/earnings", labelKey: "dashboard.nav_seller_earnings", icon: AnalyticsIcon },
      { href: "/dashboard/gifts", labelKey: "dashboard.nav_gifts", icon: GiftIcon },
      { href: "/dashboard/contributions", labelKey: "dashboard.nav_contributions", icon: CardIcon },
      { href: "/dashboard/invitations?tab=store", labelKey: "dashboard.nav_orders", icon: PackageIcon },
      { href: "/dashboard/wallet?view=payouts", labelKey: "dashboard.nav_payouts", icon: BanknoteIcon },
      { href: "/dashboard/wallet?view=transactions", labelKey: "dashboard.nav_transactions", icon: ReceiptIcon },
      { href: "/dashboard/wallet?view=revenue", labelKey: "dashboard.nav_revenue", icon: AnalyticsIcon },
    ],
  },
  {
    id: "memories",
    labelKey: "dashboard.nav_section_memories",
    items: [
      { href: "/dashboard/memory", labelKey: "dashboard.nav_memory", icon: MemoryIcon, exact: true },
      { href: "/dashboard/memory?tab=guestbook", labelKey: "dashboard.nav_guestbook", icon: HelpIcon },
      { href: "/dashboard/memory?tab=gallery", labelKey: "dashboard.nav_gallery", icon: MemoryIcon },
      { href: "/dashboard/memory?tab=uploads", labelKey: "dashboard.nav_media_uploads", icon: UploadIcon },
      { href: "/dashboard/memory?tab=legacy", labelKey: "dashboard.nav_legacy_archive", icon: ArchiveIcon },
    ],
  },
  {
    id: "funeralos",
    labelKey: "dashboard.nav_section_funeralos",
    items: [
      { href: "/dashboard/funeral", labelKey: "dashboard.nav_funeral_dashboard", icon: FlameIcon },
    ],
  },
  {
    id: "settings",
    labelKey: "dashboard.nav_section_settings",
    items: [
      { href: "/dashboard/settings", labelKey: "dashboard.nav_account", icon: YouIcon, exact: true },
      { href: "/dashboard/settings?tab=organization", labelKey: "dashboard.nav_organization", icon: OrgIcon },
      { href: "/dashboard/settings?tab=team", labelKey: "dashboard.nav_team", icon: PeopleIcon },
      { href: "/dashboard/settings?tab=permissions", labelKey: "dashboard.nav_permissions", icon: ShieldIcon },
      { href: "/dashboard/settings?tab=branding", labelKey: "dashboard.nav_branding", icon: SwatchIcon },
      {
        href: "/dashboard/settings?tab=integrations",
        labelKey: "dashboard.nav_integrations",
        icon: PlugIcon,
        adminOnly: true,
      },
      { href: "/dashboard/privacy-center", labelKey: "dashboard.nav_privacy", icon: LockIcon },
      { href: "/dashboard/settings?tab=security", labelKey: "dashboard.nav_security", icon: ShieldIcon },
      { href: "/dashboard/settings?tab=billing", labelKey: "dashboard.nav_billing", icon: CardIcon },
      { href: "/legal/faq", labelKey: "dashboard.nav_help", icon: HelpIcon },
    ],
  },
];

export const VENDOR_NAV: NavSection[] = [
  {
    id: "vendor",
    labelKey: "dashboard.nav_section_vendor",
    items: [
      { href: "/dashboard/vendor-portal", labelKey: "dashboard.nav_vendor_dashboard", icon: VendorsIcon, exact: true },
      { href: "/dashboard/vendor-portal?section=portfolio", labelKey: "dashboard.nav_portfolio", icon: MemoryIcon },
      { href: "/dashboard/vendor-portal?section=bookings", labelKey: "dashboard.nav_bookings", icon: BookingsIcon },
      { href: "/dashboard/vendor-portal?section=quotes", labelKey: "dashboard.nav_quotes", icon: ReceiptIcon },
      { href: "/dashboard/vendor-portal?section=clients", labelKey: "dashboard.nav_clients", icon: PeopleIcon },
      { href: "/dashboard/vendor-portal?section=services", labelKey: "dashboard.nav_services", icon: PackageIcon },
      { href: "/dashboard/vendor-portal?section=availability", labelKey: "dashboard.nav_availability", icon: ClockIcon },
      { href: "/dashboard/wallet", labelKey: "dashboard.nav_earnings", icon: WalletIcon },
      { href: "/dashboard/wallet", labelKey: "dashboard.nav_withdrawals", icon: BanknoteIcon },
      { href: "/dashboard/vendor-portal?section=reviews", labelKey: "dashboard.nav_reviews", icon: StarIcon },
    ],
  },
  {
    id: "communications",
    labelKey: "dashboard.nav_section_communications",
    items: [
      { href: "/dashboard/messages", labelKey: "dashboard.nav_messages", icon: MessagesIcon },
    ],
  },
  {
    id: "settings",
    labelKey: "dashboard.nav_section_settings",
    items: [
      { href: "/dashboard/settings", labelKey: "dashboard.nav_account", icon: YouIcon },
      { href: "/dashboard/privacy-center", labelKey: "dashboard.nav_privacy", icon: LockIcon },
    ],
  },
];

export const FUNERAL_NAV: NavSection[] = [
  {
    id: "funeralos",
    labelKey: "dashboard.nav_section_funeralos",
    items: [
      { href: "/dashboard/funeral", labelKey: "dashboard.nav_funeral_dashboard", icon: FlameIcon, exact: true },
      { href: "/dashboard/funeral?section=invitations", labelKey: "dashboard.nav_memorial_invites", icon: InviteIcon },
      { href: "/dashboard/funeral?section=obituaries", labelKey: "dashboard.nav_obituaries", icon: HelpIcon },
      { href: "/dashboard/funeral?section=tributes", labelKey: "dashboard.nav_tributes", icon: FlameIcon },
      { href: "/dashboard/funeral?section=livestream", labelKey: "dashboard.nav_livestream", icon: VideoIcon },
      { href: "/dashboard/contributions", labelKey: "dashboard.nav_memorial_contributions", icon: HeartIcon },
      { href: "/dashboard/memory?tab=legacy", labelKey: "dashboard.nav_legacy_archive", icon: ArchiveIcon },
    ],
  },
  {
    id: "memories",
    labelKey: "dashboard.nav_section_memories",
    items: [
      { href: "/dashboard/memory", labelKey: "dashboard.nav_memory", icon: MemoryIcon },
      { href: "/dashboard/memory", labelKey: "dashboard.nav_funeral_memories", icon: BloomIcon },
    ],
  },
  {
    id: "communications",
    labelKey: "dashboard.nav_section_communications",
    items: [
      { href: "/dashboard/messages", labelKey: "dashboard.nav_messages", icon: MessagesIcon },
      { href: "/dashboard/campaigns", labelKey: "dashboard.nav_campaigns", icon: MegaphoneIcon },
    ],
  },
  {
    id: "settings",
    labelKey: "dashboard.nav_section_settings",
    items: [
      { href: "/dashboard/settings", labelKey: "dashboard.nav_account", icon: YouIcon },
      { href: "/dashboard/privacy-center", labelKey: "dashboard.nav_privacy", icon: LockIcon },
    ],
  },
];

export function getNavSections(workspace: WorkspaceId): NavSection[] {
  switch (workspace) {
    case "vendor":
      return VENDOR_NAV;
    case "funeral":
      return FUNERAL_NAV;
    case "admin":
      return ORGANIZER_NAV;
    default:
      return ORGANIZER_NAV;
  }
}

/**
 * Workspace switcher entries.
 * FuneralOS is intentionally omitted. It is a product module under organizer tools,
 * not a top-level account workspace.
 */
export const WORKSPACE_OPTIONS: { id: WorkspaceId; labelKey: string; roles?: string[] }[] = [
  {
    id: "organizer",
    labelKey: "dashboard.workspace_organizer",
    roles: ["ORGANIZER", "AGENCY", "STAFF", "VENUE_OWNER", "GUEST", "ADMIN", "SUPER_ADMIN"],
  },
  { id: "vendor", labelKey: "dashboard.workspace_vendor", roles: ["VENDOR"] },
  { id: "admin", labelKey: "dashboard.workspace_admin", roles: ["ADMIN", "SUPER_ADMIN"] },
];

/** Workspaces the signed-in account may open. One primary role, admins keep organizer + admin. */
export function getWorkspaceOptionsForRole(role: string | null | undefined) {
  if (!role) return WORKSPACE_OPTIONS.filter((o) => o.id === "organizer");
  return WORKSPACE_OPTIONS.filter((o) => !o.roles || o.roles.includes(role));
}

export function defaultWorkspaceForRole(role: string | null | undefined): WorkspaceId {
  const allowed = getWorkspaceOptionsForRole(role);
  if (role === "VENDOR") return "vendor";
  if (role === "ADMIN" || role === "SUPER_ADMIN") return "admin";
  return allowed[0]?.id ?? "organizer";
}
