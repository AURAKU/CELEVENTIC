export type CapabilityState = "SUPPORTED" | "UNSUPPORTED" | "UNAVAILABLE" | "UNKNOWN";

export type AdapterType =
  | "pcsc"
  | "usb-hid"
  | "usb-serial"
  | "native-usb"
  | "manufacturer-sdk"
  | "browser-web"
  | "simulator";

export type HardwareCompatibilityStatus =
  | "VERIFIED"
  | "PARTIALLY_SUPPORTED"
  | "READ_ONLY"
  | "DRIVER_REQUIRED"
  | "SDK_REQUIRED"
  | "UNTESTED"
  | "UNSUPPORTED"
  | "INCOMPATIBLE";

export type ChipTechnology =
  | "NTAG213"
  | "NTAG215"
  | "NTAG216"
  | "MIFARE_ULTRALIGHT"
  | "MIFARE_ULTRALIGHT_C"
  | "NFC_TYPE_4"
  | "NFC_TYPE_5"
  | "MIFARE_CLASSIC_1K"
  | "MIFARE_CLASSIC_4K"
  | "UNKNOWN";

export type HardwareCapabilities = Record<
  | "discover"
  | "connect"
  | "disconnect"
  | "deviceInfo"
  | "detectCardPresence"
  | "detectCardRemoval"
  | "identifyChip"
  | "readUid"
  | "readMemoryInfo"
  | "readNdef"
  | "writeNdef"
  | "verifyNdef"
  | "formatCard"
  | "lockCard"
  | "cancel"
  | "reset"
  | "diagnostics",
  CapabilityState
>;

export type DeviceDescriptor = {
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
  capabilities: HardwareCapabilities;
  isSimulated?: boolean;
  driverGuidance?: string | null;
  diagnostics?: {
    driverStatus?: string;
    interfaces?: string[];
    supportedProtocols?: string[];
    compatibleAdapters?: string[];
    knownChipCompatibility?: string[];
    missingDriversOrSdks?: string[];
    endpoints?: string[];
  };
};

export type CardPresence = {
  present: boolean;
  atrHex?: string | null;
  uidHex?: string | null;
  chipTechnology?: ChipTechnology;
  removedSinceLastOperation?: boolean;
};

export type ReadNdefOutput = {
  uidHex?: string | null;
  chipTechnology: ChipTechnology;
  detectedCapacityBytes: number | null;
  tagState: string;
  primaryUri: string | null;
  rawNdefHex?: string | null;
  isLocked: boolean;
  isPasswordProtected: boolean;
};

export type WriteNdefOutput = {
  writeCommandIssued: boolean;
  readbackVerified: boolean;
  uidHex?: string | null;
  chipTechnology: ChipTechnology;
  detectedCapacityBytes: number | null;
  observedPrimaryUri: string | null;
  errorCode?: string | null;
  message?: string | null;
};

export type AdapterDiagnostics = {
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

export interface INfcAdapter {
  readonly adapterType: AdapterType;
  readonly adapterVersion: string;
  readonly isSimulated: boolean;

  discoverDevices(): Promise<DeviceDescriptor[]>;
  connectDevice(transportId: string): Promise<void>;
  disconnectDevice(transportId: string): Promise<void>;
  getDeviceCapabilities(transportId: string): Promise<HardwareCapabilities>;

  detectCardPresence(transportId: string): Promise<CardPresence>;
  detectCardRemoval(transportId: string, previousUidHex?: string | null): Promise<{ removed: boolean }>;
  readCardUid(transportId: string): Promise<string | null>;

  readNdef(transportId: string): Promise<ReadNdefOutput>;
  writeAndVerifyNdef(input: {
    transportId: string;
    expectedUrl: string;
    tlvBytes: Uint8Array;
    allowOverwrite?: boolean;
  }): Promise<WriteNdefOutput>;
  formatCard(transportId: string): Promise<void>;
  lockCard(transportId: string, confirmationPhrase: string): Promise<void>;

  cancelOperation(transportId: string): Promise<void>;
  resetDevice(transportId: string): Promise<void>;
  /** Release native handles (e.g. the PC/SC context) so the process can exit. Must be safe to call twice. */
  dispose?(): Promise<void>;
  getDiagnostics(): Promise<AdapterDiagnostics>;
}
