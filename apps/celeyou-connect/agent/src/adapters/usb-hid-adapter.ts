import os from "node:os";
import type {
  AdapterDiagnostics,
  CardPresence,
  DeviceDescriptor,
  HardwareCapabilities,
  INfcAdapter,
  ReadNdefOutput,
  WriteNdefOutput,
} from "./types";

export type HidReaderProfileKind =
  | "KEYBOARD_WEDGE"
  | "READ_ONLY_UID"
  | "BIDIRECTIONAL_HID"
  | "HID_WRITER"
  | "UNKNOWN_HID";

export type KnownHidSignature = {
  vendorId: string;
  productId: string;
  manufacturer: string;
  model: string;
  profileKind: HidReaderProfileKind;
  driverGuidance?: string;
};

const KNOWN_HID_PROFILES: KnownHidSignature[] = [
  {
    vendorId: "ffff",
    productId: "0035",
    manufacturer: "Generic",
    model: "13.56 MHz HID Keyboard Wedge Reader",
    profileKind: "KEYBOARD_WEDGE",
    driverGuidance: "Keyboard-emulation device outputs UID string only; cannot write NDEF.",
  },
  {
    vendorId: "08ff",
    productId: "0009",
    manufacturer: "Generic",
    model: "125 kHz EM4100 HID Reader",
    profileKind: "READ_ONLY_UID",
    driverGuidance: "125 kHz LF RFID reader is incompatible with smartphone NFC URLs.",
  },
];

export function classifyHidDevice(vendorIdHex: string, productIdHex: string): {
  profileKind: HidReaderProfileKind;
  manufacturer: string;
  model: string;
  capabilities: HardwareCapabilities;
  compatibilityStatus: DeviceDescriptor["compatibilityStatus"];
  driverGuidance: string;
} {
  const vid = vendorIdHex.toLowerCase().padStart(4, "0");
  const pid = productIdHex.toLowerCase().padStart(4, "0");
  const matched = KNOWN_HID_PROFILES.find((p) => p.vendorId === vid && p.productId === pid);

  if (!matched) {
    return {
      profileKind: "UNKNOWN_HID",
      manufacturer: `USB Vendor ${vid}`,
      model: `HID Device (${vid}:${pid})`,
      compatibilityStatus: "UNTESTED",
      driverGuidance:
        "Unknown USB HID device: non-destructive discovery only. Do not send write commands without documented protocol.",
      capabilities: {
        discover: "SUPPORTED",
        connect: "UNKNOWN",
        disconnect: "SUPPORTED",
        deviceInfo: "SUPPORTED",
        detectCardPresence: "UNKNOWN",
        detectCardRemoval: "UNKNOWN",
        identifyChip: "UNKNOWN",
        readUid: "UNKNOWN",
        readMemoryInfo: "UNSUPPORTED",
        readNdef: "UNSUPPORTED",
        writeNdef: "UNSUPPORTED",
        verifyNdef: "UNSUPPORTED",
        formatCard: "UNSUPPORTED",
        lockCard: "UNSUPPORTED",
        cancel: "UNSUPPORTED",
        reset: "UNSUPPORTED",
        diagnostics: "SUPPORTED",
      },
    };
  }

  const isWriter = matched.profileKind === "HID_WRITER" || matched.profileKind === "BIDIRECTIONAL_HID";
  return {
    profileKind: matched.profileKind,
    manufacturer: matched.manufacturer,
    model: matched.model,
    compatibilityStatus: isWriter ? "PARTIALLY_SUPPORTED" : "READ_ONLY",
    driverGuidance: matched.driverGuidance ?? "",
    capabilities: {
      discover: "SUPPORTED",
      connect: "SUPPORTED",
      disconnect: "SUPPORTED",
      deviceInfo: "SUPPORTED",
      detectCardPresence: "SUPPORTED",
      detectCardRemoval: "UNSUPPORTED",
      identifyChip: "UNSUPPORTED",
      readUid: "SUPPORTED",
      readMemoryInfo: "UNSUPPORTED",
      readNdef: isWriter ? "SUPPORTED" : "UNSUPPORTED",
      writeNdef: matched.profileKind === "HID_WRITER" ? "SUPPORTED" : "UNSUPPORTED",
      verifyNdef: isWriter ? "SUPPORTED" : "UNSUPPORTED",
      formatCard: "UNSUPPORTED",
      lockCard: "UNSUPPORTED",
      cancel: "UNSUPPORTED",
      reset: "UNSUPPORTED",
      diagnostics: "SUPPORTED",
    },
  };
}

export class UsbHidNfcAdapter implements INfcAdapter {
  readonly adapterType = "usb-hid" as const;
  readonly adapterVersion = "1.0.0";
  readonly isSimulated = false;

  private runtimeMessage = "USB HID initialized.";
  private hidBindingAvailable = false;
  private initChecked = false;
  private cachedDescriptors: DeviceDescriptor[] = [];

  private loadNodeHid(): {
    devices: () => Array<{
      path?: string;
      vendorId: number;
      productId: number;
      manufacturer?: string;
      product?: string;
      serialNumber?: string;
      usagePage?: number;
      usage?: number;
    }>;
  } | null {
    if (this.initChecked && !this.hidBindingAvailable) return null;
    this.initChecked = true;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("node-hid");
      this.hidBindingAvailable = true;
      this.runtimeMessage = "node-hid runtime available.";
      return mod;
    } catch (err) {
      this.hidBindingAvailable = false;
      this.runtimeMessage =
        err instanceof Error
          ? `node-hid optional native binding not installed (${err.message}).`
          : "node-hid unavailable.";
      return null;
    }
  }

  async discoverDevices(): Promise<DeviceDescriptor[]> {
    const hid = this.loadNodeHid();
    if (!hid) {
      this.cachedDescriptors = [];
      return [];
    }
    const raw = hid.devices();
    const out: DeviceDescriptor[] = [];
    for (const dev of raw) {
      const vid = dev.vendorId.toString(16).padStart(4, "0");
      const pid = dev.productId.toString(16).padStart(4, "0");
      // Only inspect known smart-card / RFID HID signatures or vendor-defined HID pages
      const known = KNOWN_HID_PROFILES.some((k) => k.vendorId === vid && k.productId === pid);
      if (!known && (dev.usagePage ?? 0) < 0xff00) continue;

      const classified = classifyHidDevice(vid, pid);
      out.push({
        transportId: dev.path ?? `hid://${vid}:${pid}`,
        adapterType: "usb-hid",
        adapterVersion: this.adapterVersion,
        manufacturer: dev.manufacturer || classified.manufacturer,
        model: dev.product || classified.model,
        vendorId: vid,
        productId: pid,
        serialNumber: dev.serialNumber ?? null,
        connectionProtocol: `USB HID (${classified.profileKind})`,
        compatibilityStatus: classified.compatibilityStatus,
        capabilities: classified.capabilities,
        isSimulated: false,
        driverGuidance: classified.driverGuidance,
      });
    }
    this.cachedDescriptors = out;
    return out;
  }

  async connectDevice(transportId: string): Promise<void> {
    if (!this.cachedDescriptors.some((d) => d.transportId === transportId)) {
      throw new Error(`DEVICE_NOT_FOUND: USB HID device ${transportId} not found.`);
    }
  }

  async disconnectDevice(): Promise<void> {}

  async getDeviceCapabilities(transportId: string): Promise<HardwareCapabilities> {
    const dev = this.cachedDescriptors.find((d) => d.transportId === transportId);
    if (dev) return dev.capabilities;
    return classifyHidDevice("0000", "0000").capabilities;
  }

  async detectCardPresence(): Promise<CardPresence> {
    return { present: false };
  }

  async detectCardRemoval(): Promise<{ removed: boolean }> {
    return { removed: true };
  }

  async readCardUid(): Promise<string | null> {
    return null;
  }

  async readNdef(): Promise<ReadNdefOutput> {
    throw new Error(
      "DEVICE_UNSUPPORTED: Standard HID keyboard/UID readers cannot read raw NDEF memory."
    );
  }

  async writeAndVerifyNdef(): Promise<WriteNdefOutput> {
    return {
      writeCommandIssued: false,
      readbackVerified: false,
      chipTechnology: "UNKNOWN",
      detectedCapacityBytes: null,
      observedPrimaryUri: null,
      errorCode: "DEVICE_READ_ONLY",
      message:
        "USB HID keyboard-emulation / read-only readers cannot write NDEF URLs. Use a verified PC/SC CCID writer.",
    };
  }

  async formatCard(): Promise<void> {
    throw new Error("DEVICE_READ_ONLY: USB HID adapter does not support NDEF formatting.");
  }

  async lockCard(): Promise<void> {
    throw new Error("DEVICE_READ_ONLY: USB HID adapter does not support locking.");
  }

  async cancelOperation(): Promise<void> {}
  async resetDevice(): Promise<void> {}

  async getDiagnostics(): Promise<AdapterDiagnostics> {
    this.loadNodeHid();
    return {
      adapterType: "usb-hid",
      adapterVersion: this.adapterVersion,
      transportAvailable: this.hidBindingAvailable,
      runtimeMessage: this.runtimeMessage,
      platform: os.platform(),
      arch: os.arch(),
      discoveredCount: this.cachedDescriptors.length,
      warnings: this.hidBindingAvailable ? [] : [this.runtimeMessage],
      driverRequirements: "Optional node-hid native module; keyboard-wedge devices remain read-only.",
      timestampIso: new Date().toISOString(),
    };
  }
}
