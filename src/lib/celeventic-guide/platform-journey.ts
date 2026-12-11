/**
 * Canonical “how the platform works” copy for landing + /guide preview.
 * Guest journey stays the hero path; host / door / vendor lanes + system map
 * cover the rest of Celeventic so nothing important is left unexplained.
 */

export type PlatformLaneId = "guest" | "host" | "door" | "vendor";

export type JourneyStage = {
  id: string;
  label: string;
  headline: string;
  summary: string;
  details: string[];
  durationMs: number;
  motionKey: string;
  guideHref: string;
};

export type PlatformLane = {
  id: PlatformLaneId;
  label: string;
  title: string;
  summary: string;
  steps: Array<{ title: string; body: string }>;
  guideHref: string;
};

export type PlatformCapability = {
  id: string;
  label: string;
  body: string;
  guideHref: string;
};

/** Shared service list for landing, teaser, and walkthrough metadata. */
export const GUIDE_SERVICE_LINE =
  "Invitations, RSVP, QR admission, Event Guide, CeleYou, CelePass, the shop, CeleBusiness, CelePay, CelePocket, CeleFind, CeleMe, CeleRewards, and Memory Vault.";

/** Product guides linked from the walkthrough teaser. Restricted tools stay labeled in their guide. */
export const GUIDE_GROWTH_LINKS: Array<{ label: string; href: string }> = [
  { label: "Invitations", href: "/guide/open-your-invitation" },
  { label: "RSVP", href: "/guide/rsvp" },
  { label: "QR admission", href: "/guide/your-qr-admission-pass" },
  { label: "Event Guide", href: "/guide/event-guide-guest" },
  { label: "CeleYou", href: "/guide/celeyou" },
  { label: "CelePass", href: "/guide/celepass" },
  { label: "Shop", href: "/guide/shop" },
  { label: "CeleBusiness", href: "/guide/celebusiness" },
  { label: "CelePay", href: "/guide/celepay" },
  { label: "CelePocket", href: "/guide/celepocket" },
  { label: "CeleFind", href: "/guide/celefind" },
  { label: "CeleMe", href: "/guide/celeme" },
  { label: "CeleRewards", href: "/guide/celerewards" },
  { label: "CelePalm", href: "/guide/celepalm" },
  { label: "Memory Vault", href: "/guide/memory-vault-guest" },
];

/** Guest celebration path. Invite → Remember */
export const GUEST_JOURNEY_STAGES: JourneyStage[] = [
  {
    id: "invite",
    label: "Invite",
    headline: "Open a living invitation",
    summary:
      "Guests open a branded digital invitation from WhatsApp, SMS, or email. No app install required.",
    details: [
      "Cinematic openings (envelope, seal, curtain) play once guests tap to begin.",
      "Music and media never autoplay unmuted. Guests stay in control.",
      "One link can cover a household or party when the host sends a group invite.",
      "Templates and Design Studio give hosts a polished look in minutes.",
    ],
    durationMs: 5200,
    motionKey: "invite",
    guideHref: "/guide/open-your-invitation",
  },
  {
    id: "rsvp",
    label: "RSVP",
    headline: "Confirm who is coming",
    summary: "Guests accept, decline, or update attendance, including plus guests. In a few taps.",
    details: [
      "Choose attending, maybe, or decline, then save.",
      "Add meal notes or party size when the host asks for them.",
      "Reopen the same link later to change an RSVP.",
      "Hosts see live counts in Guests so planning stays accurate.",
    ],
    durationMs: 4800,
    motionKey: "rsvp",
    guideHref: "/guide/rsvp",
  },
  {
    id: "admit",
    label: "Admit",
    headline: "Enter with a personal QR pass",
    summary: "Each guest gets a unique admission QR. Door staff scan it for a fast, secure check-in.",
    details: [
      "Find the pass on the invitation after RSVP, then screenshot or keep the link handy.",
      "Group invites still give each person their own QR identity.",
      "Scanners work online or offline and sync when the network returns.",
      "Vendor and team passes use the same door flow for load-in and staff.",
    ],
    durationMs: 5000,
    motionKey: "admit",
    guideHref: "/guide/your-qr-admission-pass",
  },
  {
    id: "guide",
    label: "Guide",
    headline: "Stay oriented all day",
    summary:
      "Event Guide is the day-of companion: programme, seating, menu, venue, and help in one place.",
    details: [
      "Open from a QR or link. Programme, seating lookup, menu, and directions.",
      "Hosts publish updates once; every guest phone stays current.",
      "Place cards and seat lookups reduce usher chaos at reception.",
      "Need help? Guests can call the host or open Celeventic Guide topics.",
    ],
    durationMs: 5200,
    motionKey: "guide",
    guideHref: "/guide/event-guide-guest",
  },
  {
    id: "celebrate",
    label: "Celebrate",
    headline: "Less friction, more joy",
    summary:
      "With passes, seats, and programme sorted, guests focus on the celebration, not logistics.",
    details: [
      "Optional cash gifts flow securely without fundraising language on celebratory events.",
      "Wishes, seating continuity, and post-admission companion keep the evening clear.",
      "Tickets, contributions, and marketplace vendors plug in when the event needs them.",
      "Hosts collaborate in workspace tools while the floor runs smoothly.",
    ],
    durationMs: 4800,
    motionKey: "celebrate",
    guideHref: "/guide/gifts-guest",
  },
  {
    id: "remember",
    label: "Remember",
    headline: "Keep the moments",
    summary: "Memory Vault collects guest photos and videos into a shared album hosts can treasure.",
    details: [
      "Guests upload from the invite or companion. Common photo and video formats.",
      "Hosts moderate and share approved memories after the day.",
      "Thank-you pages and closing notes wrap the journey with gratitude.",
      "Everything lives on the web. Guests never need a separate app.",
    ],
    durationMs: 5000,
    motionKey: "remember",
    guideHref: "/guide/view-shared-memories",
  },
];

/** Parallel operating lanes. How the rest of the system works */
export const PLATFORM_LANES: PlatformLane[] = [
  {
    id: "guest",
    label: "Guests",
    title: "Guest journey",
    summary: "Invitation → RSVP → QR pass → Event Guide → gifts & memories. All from a link.",
    steps: GUEST_JOURNEY_STAGES.map((s) => ({ title: s.label, body: s.summary })),
    guideHref: "/guide/how-celeventic-works",
  },
  {
    id: "host",
    label: "Hosts",
    title: "Organizer operating system",
    summary: "Create the event, design the invite, import guests, seat them, go live, and measure.",
    steps: [
      {
        title: "Create & brand",
        body: "Start an event, pick a template or Design Studio look, set venue, date, and dress code.",
      },
      {
        title: "CeleYou identity",
        body: "Design My CeleYou Card with photo, socials, and WhatsApp. Publish on Free so the live /u/ link, Smart QR, and NFC stay reachable. Optional Pro trial adds premium tools for 7 days.",
      },
      {
        title: "Guests & invites",
        body: "Add or import guests, send invitations, track RSVPs, and manage plus-ones.",
      },
      {
        title: "Floor plan & guide",
        body: "Build seating, programme, menu, and Event Guide so day-of stays clear.",
      },
      {
        title: "Door, tickets, and shop",
        body: "QR admission is live. Venue holds can be released, and a buyer can cancel an unpaid ticket reservation. Shop orders can be saved unpaid. CelePay stays in sandbox until live money is approved.",
      },
      {
        title: "Aftercare",
        body: "Moderate Memory Vault, thank guests, and review analytics from one dashboard.",
      },
    ],
    guideHref: "/guide/organizer-quick-start",
  },
  {
    id: "door",
    label: "Door",
    title: "Scanning & admission",
    summary: "Door staff admit guests, groups, and vendors. Online or offline, with a clear scan log.",
    steps: [
      {
        title: "Scan guest QR",
        body: "Brighten the phone screen and scan once for a confirmed admit.",
      },
      {
        title: "Groups & partial entry",
        body: "Admit a household together or one person at a time when needed.",
      },
      {
        title: "Vendor / team passes",
        body: "Scan crew and vendor passes for load-in without mixing them into guest counts.",
      },
      {
        title: "Offline mode",
        body: "Keep admitting when signal drops; sync when the network returns.",
      },
    ],
    guideHref: "/guide/scan-guest",
  },
  {
    id: "vendor",
    label: "Vendors",
    title: "Vendor & team access",
    summary: "Marketplace vendors and crew get event-bound passes through QR Hub and Vendor Portal.",
    steps: [
      {
        title: "Receive a pass",
        body: "Organizers issue vendor or team links from QR Hub for this event only.",
      },
      {
        title: "Show at load-in",
        body: "Present the pass to door staff. Validity windows can match setup times.",
      },
      {
        title: "Portal & bookings",
        body: "Vendors manage profile, bookings, and escrow through the vendor portal when enabled.",
      },
    ],
    guideHref: "/guide/vendor-pass",
  },
];

/** Full system map. Every major Celeventic surface */
export const PLATFORM_CAPABILITIES: PlatformCapability[] = [
  {
    id: "invitations",
    label: "Invitations & templates",
    body: "Cinematic digital invites, catalogue templates, and live studio editing.",
    guideHref: "/guide/build-an-invitation",
  },
  {
    id: "celeyou",
    label: "CeleYou",
    body: "Your living identity card. Share with QR, NFC, Wallet, or a link. Stays current while the plan is paid.",
    guideHref: "/guide/celeyou",
  },
  {
    id: "rsvp",
    label: "RSVP & guests",
    body: "Attendance, party size, import, search, and live guest lists.",
    guideHref: "/guide/add-guests",
  },
  {
    id: "admission",
    label: "QR admission",
    body: "Personal passes, group entry, scan logs, and offline door mode.",
    guideHref: "/guide/qr-admission-organizer",
  },
  {
    id: "event-guide",
    label: "Event Guide",
    body: "Programme, seating, menu, venue, and day-of companion for guests.",
    guideHref: "/guide/event-guide-organizer",
  },
  {
    id: "seating",
    label: "Seating",
    body: "Tables, assignments, place cards, and guest seat lookup.",
    guideHref: "/guide/seating-organizer",
  },
  {
    id: "gifts",
    label: "Gifts & wallet",
    body: "Secure guest gifting with private totals and host payouts.",
    guideHref: "/guide/gifts-organizer",
  },
  {
    id: "memory",
    label: "Memory Vault",
    body: "Guest photo/video uploads into a moderated shared album.",
    guideHref: "/guide/upload-photos",
  },
  {
    id: "tickets",
    label: "Tickets",
    body: "Paid entry and ticket delivery when the event needs them.",
    guideHref: "/guide/tickets-organizer",
  },
  {
    id: "marketplace",
    label: "Marketplace & vendors",
    body: "Discover vendors, book services, and issue team passes.",
    guideHref: "/guide/marketplace-organizer",
  },
  {
    id: "design",
    label: "Design Studio",
    body: "Creative controls, inspiration, and brand-ready layouts.",
    guideHref: "/guide/design-studio",
  },
  {
    id: "comms",
    label: "Communications",
    body: "Share invites and updates through the channels guests already use.",
    guideHref: "/guide/communications-organizer",
  },
  {
    id: "workspace",
    label: "Workspace & privacy",
    body: "Collaborate with your team and keep guest data protected.",
    guideHref: "/guide/privacy-security",
  },
  {
    id: "celepass",
    label: "CelePass",
    body: "My Tickets, venue seat holds, and cancellation of an unpaid reservation. A paid order is not refunded here.",
    guideHref: "/guide/celepass",
  },
  {
    id: "shop",
    label: "Shop",
    body: "Save a published product, or save an unpaid order. Payment is not taken and stock is not reserved.",
    guideHref: "/guide/shop",
  },
  {
    id: "celebusiness",
    label: "CeleBusiness",
    body: "A store and marketplace that do not require an event. Paid checkout, invoices, and payroll are not live.",
    guideHref: "/guide/celebusiness",
  },
  {
    id: "celepay",
    label: "CelePay",
    body: "The fintech account. CeleWallet is its ledger. Live money, cards, and provider settlement stay off.",
    guideHref: "/guide/celepay",
  },
  {
    id: "celepocket",
    label: "CelePocket",
    body: "Personal tasks, reminders, and preferences. No event is required. Voice and external calendars are not connected.",
    guideHref: "/guide/celepocket",
  },
  {
    id: "celefind",
    label: "CeleFind",
    body: "Register a CeleYou device you own and mark it lost. A passive card is not a live tracker.",
    guideHref: "/guide/celefind",
  },
  {
    id: "celeme",
    label: "CeleMe",
    body: "Profiles and messages. Audio and video calling is not available.",
    guideHref: "/guide/celeme",
  },
  {
    id: "celerewards",
    label: "CeleRewards",
    body: "A non-cash points account that opens at zero. No earning rule is approved, and points do not move GHS.",
    guideHref: "/guide/celerewards",
  },
  {
    id: "celepalm",
    label: "CelePalm",
    body: "A CeleYou hand check that is not debit authority. Live matching and camera enrollment stay off.",
    guideHref: "/guide/celepalm",
  },
];
