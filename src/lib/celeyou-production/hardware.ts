import type { ProductionErrorCode } from "./errors";
import type { NdefDecodedRecord, TagContentState } from "./ndef";
import type {
  AdapterType,
  CapabilityState,
  ChipTechnology,
  HardwareCompatibilityStatus,
} from "./types";

export const HARDWARE_CAPABILITY_KEYS = [
  "discover",
  "connect",
  "disconnect",
  "deviceInfo",
  "detectCardPresence",
  "detectCardRemoval",
  "identifyChip",
  "readUid",
  "readMemoryInfo",
  "readNdef",
  "writeNdef",
  "verifyNdef",
  "formatCard",
  "lockCard",
  "cancel",
  "reset",
  "diagnostics",
] as const;

export type HardwareCapabilityKey = (typeof HARDWARE_CAPABILITY_KEYS)[number];

export type HardwareCapabilitiesMap = Record<HardwareCapabilityKey, CapabilityState>;

export function createDefaultCapabilitiesMap(
  overrides?: Partial<HardwareCapabilitiesMap>
): HardwareCapabilitiesMap {
  return {
    discover: "UNKNOWN",
    connect: "UNKNOWN",
    disconnect: "UNKNOWN",
    deviceInfo: "UNKNOWN",
    detectCardPresence: "UNKNOWN",
    detectCardRemoval: "UNKNOWN",
    identifyChip: "UNKNOWN",
    readUid: "UNKNOWN",
    readMemoryInfo: "UNKNOWN",
    readNdef: "UNKNOWN",
    writeNdef: "UNKNOWN",
    verifyNdef: "UNKNOWN",
    formatCard: "UNKNOWN",
    lockCard: "UNKNOWN",
    cancel: "UNKNOWN",
    reset: "UNKNOWN",
    diagnostics: "UNKNOWN",
    ...overrides,
  };
}

export type DiscoveredDeviceDescriptor = {
  transportId: string;
  adapterType: AdapterType;
  adapterVersion: string;
  manufacturer: string;
  model: string;
  vendorId?: string | null;
  productId?: string | null;
  serialNumber?: string | null;
  firmwareVersion?: string | null;
  connectionProtocol: string;
  compatibilityStatus: HardwareCompatibilityStatus;
  capabilities: HardwareCapabilitiesMap;
  isSimulated?: boolean;
  driverGuidance?: string | null;
};

export type CardPresenceResult = {
  present: boolean;
  atrHex?: string | null;
  uidHex?: string | null;
  chipTechnology?: ChipTechnology;
  removedSinceLastOperation?: boolean;
};

export type CardMemoryInfo = {
  chipTechnology: ChipTechnology;
  detectedCapacityBytes: number | null;
  pageSizeBytes?: number | null;
  totalPages?: number | null;
  isLocked: boolean;
  isPasswordProtected: boolean;
  capabilityContainerHex?: string | null;
};

export type CardReadNdefResult = {
  uidHex?: string | null;
  chipTechnology: ChipTechnology;
  detectedCapacityBytes: number | null;
  tagState: TagContentState;
  records: NdefDecodedRecord[];
  primaryUri: string | null;
  rawNdefHex?: string | null;
  rawTlvHex?: string | null;
  isLocked: boolean;
  isPasswordProtected: boolean;
};

export type AdapterDiagnosticsReport = {
  adapterType: AdapterType;
  adapterVersion: string;
  transportAvailable: boolean;
  runtimeMessage: string;
  platform: string;
  arch: string;
  discoveredCount: number;
  warnings: string[];
  driverRequirements?: string | null;
  timestampIso: string;
};

export type AdapterOperationOptions = {
  timeoutMs?: number;
  signal?: AbortSignal;
};

export type HardwareWriteNdefInput = {
  transportId: string;
  expectedUrl: string;
  ndefBytes: Uint8Array;
  tlvBytes: Uint8Array;
  allowOverwrite?: boolean;
  options?: AdapterOperationOptions;
};

export type HardwareWriteNdefResult = {
  writeCommandIssued: boolean;
  readbackVerified: boolean;
  uidHex?: string | null;
  chipTechnology: ChipTechnology;
  detectedCapacityBytes: number | null;
  observedPrimaryUri: string | null;
  errorCode?: ProductionErrorCode | null;
  message?: string | null;
};

/**
 * Hardware-agnostic adapter contract implemented by PC/SC, USB HID, USB Serial,
 * Native USB, Manufacturer SDK plugins, Browser Web APIs, and Simulator adapters.
 */
export interface INfcAdapter {
  readonly adapterType: AdapterType;
  readonly adapterVersion: string;
  readonly isSimulated: boolean;

  discoverDevices(options?: AdapterOperationOptions): Promise<DiscoveredDeviceDescriptor[]>;
  connectDevice(transportId: string, options?: AdapterOperationOptions): Promise<void>;
  disconnectDevice(transportId: string): Promise<void>;
  getDeviceInfo(transportId: string): Promise<DiscoveredDeviceDescriptor>;
  getDeviceCapabilities(transportId: string): Promise<HardwareCapabilitiesMap>;

  detectCardPresence(transportId: string, options?: AdapterOperationOptions): Promise<CardPresenceResult>;
  detectCardRemoval(
    transportId: string,
    previousUidHex?: string | null,
    options?: AdapterOperationOptions
  ): Promise<{ removed: boolean }>;
  identifyChipTechnology(transportId: string, options?: AdapterOperationOptions): Promise<ChipTechnology>;
  readCardUid(transportId: string, options?: AdapterOperationOptions): Promise<string | null>;
  readCardMemoryInfo(transportId: string, options?: AdapterOperationOptions): Promise<CardMemoryInfo>;

  readNdefRecords(transportId: string, options?: AdapterOperationOptions): Promise<CardReadNdefResult>;
  writeNdefRecords(input: HardwareWriteNdefInput): Promise<HardwareWriteNdefResult>;
  verifyNdefRecords(
    transportId: string,
    expectedUrl: string,
    options?: AdapterOperationOptions
  ): Promise<{ matched: boolean; actualUrl: string | null; reason: string | null }>;

  formatSupportedCard(transportId: string, options?: AdapterOperationOptions): Promise<void>;
  lockSupportedCard(
    transportId: string,
    confirmationToken: string,
    options?: AdapterOperationOptions
  ): Promise<void>;

  cancelOperation(transportId: string): Promise<void>;
  resetDevice(transportId: string): Promise<void>;
  getDiagnostics(transportId?: string): Promise<AdapterDiagnosticsReport>;
}
