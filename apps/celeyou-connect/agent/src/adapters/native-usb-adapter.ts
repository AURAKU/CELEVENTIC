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

const NATIVE_DISCOVERY_CAPS: HardwareCapabilities = {
  discover: "SUPPORTED",
  connect: "UNAVAILABLE",
  disconnect: "SUPPORTED",
  deviceInfo: "SUPPORTED",
  detectCardPresence: "UNSUPPORTED",
  detectCardRemoval: "UNSUPPORTED",
  identifyChip: "UNSUPPORTED",
  readUid: "UNSUPPORTED",
  readMemoryInfo: "UNSUPPORTED",
  readNdef: "UNSUPPORTED",
  writeNdef: "UNSUPPORTED",
  verifyNdef: "UNSUPPORTED",
  formatCard: "UNSUPPORTED",
  lockCard: "UNSUPPORTED",
  cancel: "UNSUPPORTED",
  reset: "UNSUPPORTED",
  diagnostics: "SUPPORTED",
};

/**
 * Adapter D: Native USB Descriptor Enumeration (libusb) for non-destructive
 * USB device triage & interface inspection. Never sends blind vendor bulk/control writes.
 */
export class NativeUsbInspectionAdapter implements INfcAdapter {
  readonly adapterType = "native-usb" as const;
  readonly adapterVersion = "1.0.0";
  readonly isSimulated = false;

  private usbAvailable = false;
  private checked = false;
  private runtimeMessage = "Native USB descriptor inspector ready.";
  private lastDevices: DeviceDescriptor[] = [];

  private loadLibUsb(): {
    getDeviceList: () => Array<{
      busNumber: number;
      deviceAddress: number;
      deviceDescriptor: { idVendor: number; idProduct: number; bcdDevice: number };
      configDescriptor?: { interfaces?: Array<Array<{ bInterfaceClass: number }>> };
    }>;
  } | null {
    if (this.checked && !this.usbAvailable) return null;
    this.checked = true;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("usb");
      this.usbAvailable = true;
      this.runtimeMessage = "libusb enumeration available.";
      return mod;
    } catch (err) {
      this.usbAvailable = false;
      this.runtimeMessage =
        err instanceof Error
          ? `Optional usb (libusb) binding not installed (${err.message}).`
          : "libusb unavailable.";
      return null;
    }
  }

  async discoverDevices(): Promise<DeviceDescriptor[]> {
    const usb = this.loadLibUsb();
    if (!usb) {
      this.lastDevices = [];
      return [];
    }
    const raw = usb.getDeviceList();
    const out: DeviceDescriptor[] = [];
    for (const dev of raw) {
      const vid = dev.deviceDescriptor.idVendor.toString(16).padStart(4, "0");
      const pid = dev.deviceDescriptor.idProduct.toString(16).padStart(4, "0");
      const classes = new Set<number>();
      for (const ifaceGroup of dev.configDescriptor?.interfaces ?? []) {
        for (const alt of ifaceGroup) classes.add(alt.bInterfaceClass);
      }
      // Report Smart Card CCID (0x0B) or Vendor-Specific (0xFF) for triage
      if (!classes.has(0x0b) && !classes.has(0xff)) continue;

      out.push({
        transportId: `usb://${dev.busNumber}:${dev.deviceAddress}:${vid}:${pid}`,
        adapterType: "native-usb",
        adapterVersion: this.adapterVersion,
        manufacturer: `USB Vendor ${vid}`,
        model: classes.has(0x0b) ? `CCID Smart Card USB (${vid}:${pid})` : `Vendor USB (${vid}:${pid})`,
        vendorId: vid,
        productId: pid,
        connectionProtocol: classes.has(0x0b) ? "USB CCID Interface (0x0B)" : "Vendor USB (0xFF)",
        compatibilityStatus: classes.has(0x0b) ? "DRIVER_REQUIRED" : "SDK_REQUIRED",
        capabilities: { ...NATIVE_DISCOVERY_CAPS },
        isSimulated: false,
        driverGuidance: classes.has(0x0b)
          ? "Device exposes CCID smart card interface; route through PC/SC adapter with OS CCID driver."
          : "Vendor-specific USB class requires manufacturer SDK plugin.",
      });
    }
    this.lastDevices = out;
    return out;
  }

  async connectDevice(): Promise<void> {
    throw new Error("DEVICE_UNSUPPORTED: Native USB inspection adapter is read-only triage.");
  }
  async disconnectDevice(): Promise<void> {}
  async getDeviceCapabilities(): Promise<HardwareCapabilities> {
    return { ...NATIVE_DISCOVERY_CAPS };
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
    throw new Error("DEVICE_UNSUPPORTED: Use PC/SC or a verified Manufacturer SDK plugin.");
  }
  async writeAndVerifyNdef(): Promise<WriteNdefOutput> {
    return {
      writeCommandIssued: false,
      readbackVerified: false,
      chipTechnology: "UNKNOWN",
      detectedCapacityBytes: null,
      observedPrimaryUri: null,
      errorCode: "SDK_REQUIRED",
      message: "Direct Native USB writes are blocked unless an approved SDK plugin handles the device.",
    };
  }
  async formatCard(): Promise<void> {
    throw new Error("SDK_REQUIRED");
  }
  async lockCard(): Promise<void> {
    throw new Error("SDK_REQUIRED");
  }
  async cancelOperation(): Promise<void> {}
  async resetDevice(): Promise<void> {}

  async getDiagnostics(): Promise<AdapterDiagnostics> {
    this.loadLibUsb();
    return {
      adapterType: "native-usb",
      adapterVersion: this.adapterVersion,
      transportAvailable: this.usbAvailable,
      runtimeMessage: this.runtimeMessage,
      platform: os.platform(),
      arch: os.arch(),
      discoveredCount: this.lastDevices.length,
      warnings: this.usbAvailable ? [] : [this.runtimeMessage],
      driverRequirements: "Optional libusb; Windows WinUSB/Zadig only for approved non-CCID SDK devices.",
      timestampIso: new Date().toISOString(),
    };
  }
}
