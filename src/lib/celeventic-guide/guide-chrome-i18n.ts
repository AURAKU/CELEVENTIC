import type { GuideCategory, GuideRole } from "@/lib/celeventic-guide/types";
import type { GuestQuickAction } from "@/lib/celeventic-guide/guest-zero-experience";
import type { StartHereJourney } from "@/lib/celeventic-guide/types";
import type {
  JourneyStage,
  PlatformCapability,
  PlatformLane,
} from "@/lib/celeventic-guide/platform-journey";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const ROLE_KEYS: Record<string, string> = {
  GUEST: "guide.role_guest",
  ORGANIZER: "guide.role_organizer",
  VENDOR: "guide.role_vendor",
  SCANNER: "guide.role_scanner",
  ADMIN: "guide.role_admin",
};

const CATEGORY_KEYS: Record<string, string> = {
  GETTING_STARTED: "guide.cat_getting_started",
  INVITATIONS: "guide.cat_invitations",
  RSVP: "guide.cat_rsvp",
  GUESTS: "guide.cat_guests",
  SEATING: "guide.cat_seating",
  EVENT_GUIDE: "guide.cat_event_guide",
  ADMISSION: "guide.cat_admission",
  MEMORY: "guide.cat_memory",
  VENDOR: "guide.cat_vendor",
  SCANNING: "guide.cat_scanning",
  CELEBRATE: "guide.cat_celebrate",
  PLATFORM: "guide.cat_platform",
  TICKETS: "guide.cat_tickets",
  PAYMENTS: "guide.cat_payments",
  GIFTS: "guide.cat_gifts",
  MARKETPLACE: "guide.cat_marketplace",
  WALLET: "guide.cat_wallet",
  CONTRIBUTIONS: "guide.cat_contributions",
  COMMUNICATIONS: "guide.cat_communications",
  PRIVACY: "guide.cat_privacy",
  COLLABORATION: "guide.cat_collaboration",
  TROUBLESHOOTING: "guide.cat_troubleshooting",
};

const QUICK_ACTION_KEYS: Record<string, { label: string; description: string }> = {
  "open-invitation": { label: "guide.quick_open_invitation_label", description: "guide.quick_open_invitation_desc" },
  rsvp: { label: "guide.quick_rsvp_label", description: "guide.quick_rsvp_desc" },
  "show-qr": { label: "guide.quick_show_qr_label", description: "guide.quick_show_qr_desc" },
  "find-seat": { label: "guide.quick_find_seat_label", description: "guide.quick_find_seat_desc" },
  programme: { label: "guide.quick_programme_label", description: "guide.quick_programme_desc" },
  menu: { label: "guide.quick_menu_label", description: "guide.quick_menu_desc" },
  location: { label: "guide.quick_location_label", description: "guide.quick_location_desc" },
  "share-photos": { label: "guide.quick_share_photos_label", description: "guide.quick_share_photos_desc" },
  "leave-wish": { label: "guide.quick_leave_wish_label", description: "guide.quick_leave_wish_desc" },
  "need-help": { label: "guide.quick_need_help_label", description: "guide.quick_need_help_desc" },
};

const CONTEXT_LABEL_KEYS: Record<string, string> = {
  "Guest list help": "guide.ctx_guest_list",
  "Seating help": "guide.ctx_seating",
  "Event & Guide help": "guide.ctx_event_guide",
  "QR Hub help": "guide.ctx_qr_hub",
  "QR admission help": "guide.ctx_qr_admission",
  "Invitation Studio help": "guide.ctx_invitation_studio",
  "Memory Vault help": "guide.ctx_memory",
  "Tickets help": "guide.ctx_tickets",
  "Gifts help": "guide.ctx_gifts",
  "Wallet help": "guide.ctx_wallet",
  "Contributions help": "guide.ctx_contributions",
  "Marketplace help": "guide.ctx_marketplace",
  "Venues help": "guide.ctx_venues",
  "Vendor portal help": "guide.ctx_vendor_portal",
  "Messages help": "guide.ctx_messages",
  "Campaigns help": "guide.ctx_campaigns",
  "Settings help": "guide.ctx_settings",
  "Privacy help": "guide.ctx_privacy",
  "FuneralOS help": "guide.ctx_funeral",
  "Getting started": "guide.ctx_getting_started",
  "Design Studio help": "guide.ctx_design_studio",
  "Celeventic Creators help": "guide.ctx_creators",
  "CeleYou help": "guide.ctx_celeyou",
  "Admission pass help": "guide.ctx_admission_pass",
  "Learn Celeventic": "guide.ctx_learn",
  "Shop help": "guide.ctx_shop",
  "Ticket templates help": "guide.ctx_ticket_templates",
  "CelePass help": "guide.ctx_celepass",
  "Venue seating help": "guide.ctx_venue_seating",
  "CelePay help": "guide.ctx_celepay",
  "CelePocket help": "guide.ctx_celepocket",
  "CeleFind help": "guide.ctx_celefind",
  "CeleBusiness help": "guide.ctx_celebusiness",
  "CeleRewards help": "guide.ctx_celerewards",
  "CeleMe help": "guide.ctx_celeme",
  "CelePalm help": "guide.ctx_celepalm",
};

const GROWTH_KEYS: Record<string, string> = {
  Invitations: "guide.growth_invitations",
  RSVP: "guide.growth_rsvp",
  "QR admission": "guide.growth_qr",
  "Event Guide": "guide.growth_event_guide",
  Shop: "guide.growth_shop",
  "Memory Vault": "guide.growth_memory",
};

const CAPABILITY_KEYS: Record<string, { label: string; body: string }> = {
  invitations: { label: "guide.cap_invitations_label", body: "guide.cap_invitations_body" },
  celeyou: { label: "guide.cap_celeyou_label", body: "guide.cap_celeyou_body" },
  rsvp: { label: "guide.cap_rsvp_label", body: "guide.cap_rsvp_body" },
  admission: { label: "guide.cap_admission_label", body: "guide.cap_admission_body" },
  "event-guide": { label: "guide.cap_event_guide_label", body: "guide.cap_event_guide_body" },
  seating: { label: "guide.cap_seating_label", body: "guide.cap_seating_body" },
  gifts: { label: "guide.cap_gifts_label", body: "guide.cap_gifts_body" },
  memory: { label: "guide.cap_memory_label", body: "guide.cap_memory_body" },
  tickets: { label: "guide.cap_tickets_label", body: "guide.cap_tickets_body" },
  marketplace: { label: "guide.cap_marketplace_label", body: "guide.cap_marketplace_body" },
  design: { label: "guide.cap_design_label", body: "guide.cap_design_body" },
  comms: { label: "guide.cap_comms_label", body: "guide.cap_comms_body" },
  workspace: { label: "guide.cap_workspace_label", body: "guide.cap_workspace_body" },
  celepass: { label: "guide.cap_celepass_label", body: "guide.cap_celepass_body" },
  shop: { label: "guide.cap_shop_label", body: "guide.cap_shop_body" },
  celebusiness: { label: "guide.cap_celebusiness_label", body: "guide.cap_celebusiness_body" },
  celepay: { label: "guide.cap_celepay_label", body: "guide.cap_celepay_body" },
  celepocket: { label: "guide.cap_celepocket_label", body: "guide.cap_celepocket_body" },
  celefind: { label: "guide.cap_celefind_label", body: "guide.cap_celefind_body" },
  celeme: { label: "guide.cap_celeme_label", body: "guide.cap_celeme_body" },
  celerewards: { label: "guide.cap_celerewards_label", body: "guide.cap_celerewards_body" },
  celepalm: { label: "guide.cap_celepalm_label", body: "guide.cap_celepalm_body" },
};

export function localizeGuideRoleLabel(role: GuideRole | string, t: Translate): string {
  const key = ROLE_KEYS[role];
  return key ? t(key) : role;
}

export function localizeGuideCategoryLabel(category: GuideCategory | string, t: Translate): string {
  const key = CATEGORY_KEYS[category];
  return key ? t(key) : category;
}

export function localizeGuestQuickAction(action: GuestQuickAction, t: Translate): GuestQuickAction {
  const keys = QUICK_ACTION_KEYS[action.id];
  if (!keys) return action;
  return { ...action, label: t(keys.label), description: t(keys.description) };
}

export function localizeStartHereJourney(journey: StartHereJourney, t: Translate): StartHereJourney {
  return {
    ...journey,
    title: t(`guide.start_${journey.id}_title`),
    summary: t(`guide.start_${journey.id}_summary`),
  };
}

export function localizeJourneyStage(stage: JourneyStage, t: Translate): JourneyStage {
  return {
    ...stage,
    label: t(`guide.stage_${stage.id}_label`),
    headline: t(`guide.stage_${stage.id}_headline`),
    summary: t(`guide.stage_${stage.id}_summary`),
    details: stage.details.map((_, index) => t(`guide.stage_${stage.id}_d${index + 1}`)),
  };
}

export function localizePlatformLane(lane: PlatformLane, t: Translate): PlatformLane {
  if (lane.id === "guest") {
    return {
      ...lane,
      label: t("guide.lane_guest_label"),
      title: t("guide.lane_guest_title"),
      summary: t("guide.lane_guest_summary"),
      steps: lane.steps.map((step, index) => ({
        title: t(`guide.stage_${["invite", "rsvp", "admit", "guide", "celebrate", "remember"][index]}_label`),
        body: t(`guide.stage_${["invite", "rsvp", "admit", "guide", "celebrate", "remember"][index]}_summary`),
      })),
    };
  }
  return {
    ...lane,
    label: t(`guide.lane_${lane.id}_label`),
    title: t(`guide.lane_${lane.id}_title`),
    summary: t(`guide.lane_${lane.id}_summary`),
    steps: lane.steps.map((step, index) => ({
      title: t(`guide.lane_${lane.id}_s${index + 1}_title`),
      body: t(`guide.lane_${lane.id}_s${index + 1}_body`),
    })),
  };
}

export function localizePlatformCapability(capability: PlatformCapability, t: Translate): PlatformCapability {
  const keys = CAPABILITY_KEYS[capability.id];
  if (!keys) return capability;
  return { ...capability, label: t(keys.label), body: t(keys.body) };
}

export function localizeGuideGrowthLabel(label: string, t: Translate): string {
  const key = GROWTH_KEYS[label];
  return key ? t(key) : label;
}

export function localizeContextHelpLabel(label: string, t: Translate): string {
  const key = CONTEXT_LABEL_KEYS[label];
  return key ? t(key) : label;
}

export function guideChromeI18nKeys(): string[] {
  return [
    ...Object.values(ROLE_KEYS),
    ...Object.values(CATEGORY_KEYS),
    ...Object.values(QUICK_ACTION_KEYS).flatMap((row) => [row.label, row.description]),
    ...Object.values(CONTEXT_LABEL_KEYS),
    ...Object.values(GROWTH_KEYS),
    ...Object.values(CAPABILITY_KEYS).flatMap((row) => [row.label, row.body]),
    "guide.home_kicker",
    "guide.home_lede",
    "guide.home_see_how",
    "guide.search_placeholder",
    "guide.search_aria",
    "guide.empty_directory",
    "guide.empty_page",
    "guide.empty_matched",
    "guide.faq_title",
    "guide.feedback_helpful",
    "guide.quick_heading",
    "guide.start_here",
    "guide.see_how",
    "guide.first_title",
    "guide.embed_learn",
    "guide.support_customer",
    "guide.stage_invite_headline",
    "guide.lane_host_s5_body",
    "guide.cap_celepay_body",
  ];
}
