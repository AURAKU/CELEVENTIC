export const PRODUCTION_ORDER_SOURCES = [
  "INDIVIDUAL",
  "CORPORATE",
  "CONCIERGE",
  "SCHOOL",
  "INSTITUTION",
  "EVENT",
  "INTERNAL",
] as const;
export type ProductionOrderSource = (typeof PRODUCTION_ORDER_SOURCES)[number];

export const PRODUCTION_JOB_STATUSES = [
  "QUEUED",
  "CLAIMED",
  "ARTWORK_PENDING",
  "ARTWORK_APPROVED",
  "AWAITING_ENCODING",
  "ENCODING",
  "ENCODED",
  "AWAITING_VERIFICATION",
  "VERIFIED",
  "AWAITING_QUALITY_CONTROL",
  "QUALITY_APPROVED",
  "PACKAGED",
  "DISPATCHED",
  "DELIVERED",
  "COMPLETED",
  "FAILED",
  "RECONCILIATION_REQUIRED",
  "QUARANTINED",
  "CANCELLED",
] as const;
export type ProductionJobStatus = (typeof PRODUCTION_JOB_STATUSES)[number];

export const PHYSICAL_CARD_LIFECYCLE_STATUSES = [
  "IN_STOCK",
  "RESERVED",
  "ASSIGNED",
  "PRODUCED",
  "ACTIVE",
  "SUSPENDED",
  "LOST",
  "STOLEN",
  "DEFECTIVE",
  "REPLACED",
  "RETIRED",
] as const;
export type PhysicalCardLifecycleStatus = (typeof PHYSICAL_CARD_LIFECYCLE_STATUSES)[number];

export const ENCODING_STATUSES = [
  "NOT_STARTED",
  "PENDING_COMMAND",
  "WRITING",
  "WRITTEN_UNVERIFIED",
  "FAILED",
  "WRITE_OUTCOME_UNKNOWN",
  "VERIFIED",
] as const;
export type EncodingStatus = (typeof ENCODING_STATUSES)[number];

export const VERIFICATION_STATUSES = [
  "UNVERIFIED",
  "AUTO_VERIFIED",
  "OPERATOR_ATTESTED",
  "VERIFICATION_FAILED",
] as const;
export type VerificationStatus = (typeof VERIFICATION_STATUSES)[number];

export const QUALITY_STATUSES = [
  "PENDING",
  "PASSED",
  "FAILED",
  "QUARANTINED",
] as const;
export type QualityStatus = (typeof QUALITY_STATUSES)[number];

export const HARDWARE_COMPATIBILITY_STATUSES = [
  "VERIFIED",
  "PARTIALLY_SUPPORTED",
  "READ_ONLY",
  "DRIVER_REQUIRED",
  "SDK_REQUIRED",
  "UNTESTED",
  "UNSUPPORTED",
  "INCOMPATIBLE",
] as const;
export type HardwareCompatibilityStatus = (typeof HARDWARE_COMPATIBILITY_STATUSES)[number];

export const ADAPTER_TYPES = [
  "pcsc",
  "usb-hid",
  "usb-serial",
  "native-usb",
  "manufacturer-sdk",
  "browser-web",
  "simulator",
] as const;
export type AdapterType = (typeof ADAPTER_TYPES)[number];

export const CAPABILITY_STATES = [
  "SUPPORTED",
  "UNSUPPORTED",
  "UNAVAILABLE",
  "UNKNOWN",
] as const;
export type CapabilityState = (typeof CAPABILITY_STATES)[number];

export const TRACKING_ECOSYSTEMS = [
  "NONE",
  "APPLE_FIND_MY",
  "GOOGLE_FIND_HUB",
  "PROPRIETARY",
  "DUAL_VERIFIED",
] as const;
export type TrackingEcosystem = (typeof TRACKING_ECOSYSTEMS)[number];

export const WORKSTATION_STATUSES = [
  "PENDING_PAIRING",
  "ACTIVE",
  "SUSPENDED",
  "REVOKED",
] as const;
export type WorkstationStatus = (typeof WORKSTATION_STATUSES)[number];

export const ENCODING_OPERATION_TYPES = [
  "READ",
  "WRITE",
  "REWRITE",
  "FORMAT",
  "LOCK",
  "VERIFY",
  "MANUAL_ATTEST",
] as const;
export type EncodingOperationType = (typeof ENCODING_OPERATION_TYPES)[number];

export const STANDARD_ID1_CARD_DIMENSIONS_MM = {
  widthMm: 85.6,
  heightMm: 53.98,
  cornerRadiusMm: 3.18,
} as const;

export const CHIP_TECHNOLOGIES = [
  "NTAG213",
  "NTAG215",
  "NTAG216",
  "MIFARE_ULTRALIGHT",
  "MIFARE_ULTRALIGHT_C",
  "NFC_TYPE_4",
  "NFC_TYPE_5",
  "MIFARE_CLASSIC_1K",
  "MIFARE_CLASSIC_4K",
  "UNKNOWN",
] as const;
export type ChipTechnology = (typeof CHIP_TECHNOLOGIES)[number];
