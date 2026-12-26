/**
 * Honest super-app capability matrix.
 * Statuses match the consolidation labels. Hardware and live money stay blocked
 * until a certified provider or founder-approved rail exists.
 */

export type CapabilityLane =
  | "IMPLEMENTED_VERIFIED"
  | "IMPLEMENTED_AWAITING_EXTERNAL"
  | "BLOCKED_EXTERNAL"
  | "NOT_IMPLEMENTED";

export type EcosystemCapability = {
  id: string;
  product: "CeleFind" | "CelePalm" | "CeleMe" | "CelePay" | "CeleWallet" | "CeleYou" | "CelePocket" | "Platform";
  name: string;
  customerRoute: string;
  api: string;
  lane: CapabilityLane;
  web: boolean;
  nativeRequired: boolean;
  hardwareRequired: boolean;
  liveMoney: boolean;
  note: string;
};

export const ECOSYSTEM_CAPABILITIES: readonly EcosystemCapability[] = [
  {
    id: "find-register",
    product: "CeleFind",
    name: "Device and accessory registration",
    customerRoute: "/dashboard/celefind",
    api: "GET/POST /api/v2/celefind/devices",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Owner, class, and name only. No location is stored.",
  },
  {
    id: "find-lost",
    product: "CeleFind",
    name: "Lost and recovered marks",
    customerRoute: "/dashboard/celefind",
    api: "POST /api/v2/celefind/recovery",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Owner-only missing/recovered mark. No GPS.",
  },
  {
    id: "find-share",
    product: "CeleFind",
    name: "Trusted-person sharing",
    customerRoute: "/dashboard/celefind",
    api: "POST /api/v2/celefind/devices/share",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Owner grants and revokes a trusted person. Location is never copied.",
  },
  {
    id: "find-transfer",
    product: "CeleFind",
    name: "Ownership transfer",
    customerRoute: "/dashboard/celefind",
    api: "POST /api/v2/celefind/devices/transfer",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Preview then confirm. Location is never copied.",
  },
  {
    id: "find-networks",
    product: "CeleFind",
    name: "Apple Find My / Google Find Hub / sound / battery",
    customerRoute: "/dashboard/celefind",
    api: "POST /api/v2/celefind/devices/network/*",
    lane: "BLOCKED_EXTERNAL",
    web: false,
    nativeRequired: true,
    hardwareRequired: true,
    liveMoney: false,
    note: "Certified hardware and network agreements are not present. Routes refuse and write nothing.",
  },
  {
    id: "palm-consent",
    product: "CelePalm",
    name: "Consent and enrollment UI",
    customerRoute: "/dashboard/celeid/celepalm",
    api: "POST /api/v2/celepalm/consent/accept",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Consent metadata only. No raw palm image is stored.",
  },
  {
    id: "palm-simulator",
    product: "CelePalm",
    name: "Isolated hardware simulator",
    customerRoute: "/dashboard/celeid/celepalm",
    api: "POST /api/v2/celepalm/capture",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Development and tests only. Production always uses the unconfigured adapter.",
  },
  {
    id: "palm-match",
    product: "CelePalm",
    name: "Biometric matching",
    customerRoute: "/dashboard/celeid/celepalm",
    api: "POST /api/v2/celepalm/recognize",
    lane: "BLOCKED_EXTERNAL",
    web: false,
    nativeRequired: true,
    hardwareRequired: true,
    liveMoney: false,
    note: "Matcher is unconfigured. Recognition never authorizes a payment.",
  },
  {
    id: "me-messages",
    product: "CeleMe",
    name: "Messaging",
    customerRoute: "/dashboard/messages",
    api: "/api messages",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Real persisted threads, groups, receipts, voice notes, and attachments. Calls need a media path. End-to-end encryption is not claimed. Transport uses TLS.",
  },
  {
    id: "me-calls",
    product: "CeleMe",
    name: "Voice and video calling",
    customerRoute: "/dashboard/messages",
    api: "/api/messages/calls",
    lane: "BLOCKED_EXTERNAL",
    web: true,
    nativeRequired: true,
    hardwareRequired: false,
    liveMoney: false,
    note: "One-to-one calling stays gated until a media path is configured. Group calls need an SFU. Background calling needs a native app.",
  },
  {
    id: "me-e2e",
    product: "CeleMe",
    name: "End-to-end encryption",
    customerRoute: "/dashboard/messages",
    api: "n/a",
    lane: "NOT_IMPLEMENTED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Transport uses TLS. Client-held conversation keys are not implemented. Do not claim E2E.",
  },
  {
    id: "me-device-sync",
    product: "CeleMe",
    name: "Multi-device encrypted sync",
    customerRoute: "/dashboard/messages",
    api: "n/a",
    lane: "NOT_IMPLEMENTED",
    web: true,
    nativeRequired: true,
    hardwareRequired: false,
    liveMoney: false,
    note: "Signed-in sessions share the same inbox. Device-key sync is not implemented.",
  },
  {
    id: "you-identity",
    product: "CeleYou",
    name: "Authoritative digital identity",
    customerRoute: "/dashboard/business-card",
    api: "/api digital-business-cards",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Username, public profile, NFC/QR. CeleMe does not own a second identity.",
  },
  {
    id: "pay-external",
    product: "CelePay",
    name: "External checkout (Paystack)",
    customerRoute: "/dashboard/celepay",
    api: "POST /api/payments/initialize",
    lane: "IMPLEMENTED_AWAITING_EXTERNAL",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: true,
    note: "Live sqlite guard requires production identity. Preview and copies stay blocked.",
  },
  {
    id: "pay-internal",
    product: "CeleWallet",
    name: "Internal wallet transfers",
    customerRoute: "/dashboard/celepay",
    api: "POST /api/v2/celewallet/transfer",
    lane: "IMPLEMENTED_AWAITING_EXTERNAL",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Atomic sandbox ledger. Live stored-value stays off without licensing.",
  },
  {
    id: "pay-receive-qr",
    product: "CelePay",
    name: "Scan and receive QR",
    customerRoute: "/pay/r/{token}",
    api: "GET /pay/r/[token]",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "HTTPS receive links resolve a recipient and never debit.",
  },
  {
    id: "pocket-briefing",
    product: "CelePocket",
    name: "Daily briefing and local commands",
    customerRoute: "/dashboard/celepocket",
    api: "GET /api/v2/celepocket/briefing",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Retrieved from tasks and the local calendar. No remote model.",
  },
  {
    id: "pocket-voice",
    product: "CelePocket",
    name: "Tap-to-speak (browser)",
    customerRoute: "/dashboard/celepocket",
    api: "POST /api/v2/celepocket/command",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Web Speech API only. No wake word, no background listening, no audio storage.",
  },
  {
    id: "pocket-proactive",
    product: "CelePocket",
    name: "Proactive assistance levels",
    customerRoute: "/dashboard/celepocket",
    api: "PUT /api/v2/celepocket/profile",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "On demand, contextual, proactive, or approved routines. Payments, identity, and palm stay confirmation-gated. No remote model.",
  },
  {
    id: "celeai-actions",
    product: "CelePocket",
    name: "CeleAI action registry",
    customerRoute: "/admin/celeai",
    api: "POST /api/v2/celeai/actions",
    lane: "IMPLEMENTED_VERIFIED",
    web: true,
    nativeRequired: false,
    hardwareRequired: false,
    liveMoney: false,
    note: "Typed tools with risk classes. Payments and palm matching stay forbidden.",
  },
  {
    id: "native-nfc-ble",
    product: "Platform",
    name: "NFC write, BLE, background location",
    customerRoute: "/dashboard/scan",
    api: "GET /api/v2/ecosystem/native-readiness",
    lane: "BLOCKED_EXTERNAL",
    web: false,
    nativeRequired: true,
    hardwareRequired: true,
    liveMoney: false,
    note: "Browsers cannot provide background BLE or certified Find networks.",
  },
] as const;

export function capabilityLaneLabel(lane: CapabilityLane): string {
  switch (lane) {
    case "IMPLEMENTED_VERIFIED":
      return "Implemented and verified";
    case "IMPLEMENTED_AWAITING_EXTERNAL":
      return "Implemented — awaiting external integration";
    case "BLOCKED_EXTERNAL":
      return "Blocked by hardware, provider, or regulation";
    case "NOT_IMPLEMENTED":
    default:
      return "Not yet implemented";
  }
}

export function publicEcosystemCapabilities() {
  return ECOSYSTEM_CAPABILITIES.map((row) => ({
    id: row.id,
    product: row.product,
    name: row.name,
    lane: row.lane,
    label: capabilityLaneLabel(row.lane),
    web: row.web,
    nativeRequired: row.nativeRequired,
    hardwareRequired: row.hardwareRequired,
    liveMoney: row.liveMoney,
    note: row.note,
    customerRoute: row.customerRoute,
  }));
}

export const NATIVE_READINESS = {
  web: {
    qrScan: "supported",
    deepLinks: "supported",
    passkeys: "supported_where_browser_allows",
    nfcRead: "limited_web_nfc",
    nfcWrite: "unsupported",
    bleBackground: "unsupported",
    backgroundLocation: "unsupported",
    push: "unsupported_until_native",
  },
  nativeRequired: ["nfcWrite", "bleBackground", "backgroundLocation", "certifiedFindNetworks", "palmCaptureHardware"],
  hardwareRequired: ["CeleYou tracking card", "CelePalm terminal", "Apple Find My / Google Find Hub certification"],
} as const;
