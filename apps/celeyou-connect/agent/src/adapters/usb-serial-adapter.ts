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
import { diagnoseNativeLoadFailure, formatNativeLoadDiagnosis } from "../native-runtime";

const SERIAL_UNKNOWN_CAPS: HardwareCapabilities = {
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
};

export interface SerialProtocolHandler {
  readonly protocolId: string;
  readonly vendorIds: string[];
  matchesPort(port: { vendorId?: string; productId?: string; manufacturer?: string }): boolean;
  readNdef(portPath: string): Promise<ReadNdefOutput>;
  writeAndVerifyNdef(input: {
    portPath: string;
    expectedUrl: string;
    tlvBytes: Uint8Array;
  }): Promise<WriteNdefOutput>;
}

/**
 * Adapter C: USB Serial NFC/RFID bridge with pluggable documented manufacturer protocols.
 * Never transmits undocumented write bytes over unknown serial ports.
 */
export class UsbSerialNfcAdapter implements INfcAdapter {
  readonly adapterType = "usb-serial" as const;
  readonly adapterVersion = "1.0.0";
  readonly isSimulated = false;

  private handlers: SerialProtocolHandler[] = [];
  private serialAvailable = false;
  private checked = false;
  private runtimeMessage = "USB Serial adapter initialized.";
  private lastPorts: DeviceDescriptor[] = [];

  registerProtocolHandler(handler: SerialProtocolHandler) {
    this.handlers.push(handler);
  }

  private loadSerialPort(): {
    SerialPort: {
      list: () => Promise<
        Array<{
          path: string;
          manufacturer?: string;
          serialNumber?: string;
          vendorId?: string;
          productId?: string;
        }>
      >;
    };
  } | null {
    if (this.checked && !this.serialAvailable) return null;
    this.checked = true;
    try {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("serialport");
      this.serialAvailable = true;
      this.runtimeMessage = "serialport runtime available.";
      return mod;
    } catch (err) {
      this.serialAvailable = false;
      this.runtimeMessage = formatNativeLoadDiagnosis(diagnoseNativeLoadFailure("serialport", err));
      return null;
    }
  }

  async discoverDevices(): Promise<DeviceDescriptor[]> {
    const sp = this.loadSerialPort();
    if (!sp) {
      this.lastPorts = [];
      return [];
    }
    const ports = await sp.SerialPort.list();
    const out: DeviceDescriptor[] = [];
    for (const port of ports) {
      if (!port.vendorId) continue; // Ignore virtual non-USB tty devices
      const handler = this.handlers.find((h) => h.matchesPort(port));
      out.push({
        transportId: port.path,
        adapterType: "usb-serial",
        adapterVersion: this.adapterVersion,
        manufacturer: port.manufacturer ?? "USB Serial Device",
        model: handler ? `${handler.protocolId} Serial Writer` : `Serial Port (${port.path})`,
        vendorId: port.vendorId?.toLowerCase() ?? null,
        productId: port.productId?.toLowerCase() ?? null,
        serialNumber: port.serialNumber ?? null,
        connectionProtocol: handler ? `USB Serial (${handler.protocolId})` : "USB Serial (Unverified)",
        compatibilityStatus: handler ? "PARTIALLY_SUPPORTED" : "UNTESTED",
        capabilities: handler
          ? {
              ...SERIAL_UNKNOWN_CAPS,
              connect: "SUPPORTED",
              readUid: "SUPPORTED",
              readNdef: "SUPPORTED",
              writeNdef: "SUPPORTED",
              verifyNdef: "SUPPORTED",
            }
          : { ...SERIAL_UNKNOWN_CAPS },
        isSimulated: false,
        driverGuidance: handler
          ? `Matched documented serial protocol ${handler.protocolId}.`
          : "Unknown serial device: requires documented manufacturer serial protocol plugin before write commands are permitted.",
      });
    }
    this.lastPorts = out;
    return out;
  }

  async connectDevice(transportId: string): Promise<void> {
    if (!this.lastPorts.some((p) => p.transportId === transportId)) {
      throw new Error(`DEVICE_NOT_FOUND: Serial device ${transportId} not found.`);
    }
  }

  async disconnectDevice(): Promise<void> {}

  async getDeviceCapabilities(transportId: string): Promise<HardwareCapabilities> {
    return (
      this.lastPorts.find((p) => p.transportId === transportId)?.capabilities ?? {
        ...SERIAL_UNKNOWN_CAPS,
      }
    );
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

  async readNdef(transportId: string): Promise<ReadNdefOutput> {
    const dev = this.lastPorts.find((d) => d.transportId === transportId);
    const handler = dev
      ? this.handlers.find((h) =>
          h.matchesPort({
            vendorId: dev.vendorId ?? undefined,
            productId: dev.productId ?? undefined,
            manufacturer: dev.manufacturer,
          })
        )
      : undefined;
    if (!handler) {
      throw new Error(
        "SDK_REQUIRED: No documented manufacturer serial protocol handler registered for this port."
      );
    }
    return handler.readNdef(transportId);
  }

  async writeAndVerifyNdef(input: {
    transportId: string;
    expectedUrl: string;
    tlvBytes: Uint8Array;
  }): Promise<WriteNdefOutput> {
    const dev = this.lastPorts.find((d) => d.transportId === input.transportId);
    const handler = dev
      ? this.handlers.find((h) =>
          h.matchesPort({
            vendorId: dev.vendorId ?? undefined,
            productId: dev.productId ?? undefined,
            manufacturer: dev.manufacturer,
          })
        )
      : undefined;
    if (!handler) {
      return {
        writeCommandIssued: false,
        readbackVerified: false,
        chipTechnology: "UNKNOWN",
        detectedCapacityBytes: null,
        observedPrimaryUri: null,
        errorCode: "DEVICE_UNSUPPORTED",
        message: "Unknown serial port: refused to emit undocumented write frames.",
      };
    }
    return handler.writeAndVerifyNdef({
      portPath: input.transportId,
      expectedUrl: input.expectedUrl,
      tlvBytes: input.tlvBytes,
    });
  }

  async formatCard(): Promise<void> {
    throw new Error("DEVICE_UNSUPPORTED: Formatting not implemented for generic USB serial ports.");
  }

  async lockCard(): Promise<void> {
    throw new Error("DEVICE_UNSUPPORTED: Locking not implemented for generic USB serial ports.");
  }

  async cancelOperation(): Promise<void> {}
  async resetDevice(): Promise<void> {}

  async getDiagnostics(): Promise<AdapterDiagnostics> {
    this.loadSerialPort();
    return {
      adapterType: "usb-serial",
      adapterVersion: this.adapterVersion,
      transportAvailable: this.serialAvailable,
      runtimeMessage: this.runtimeMessage,
      platform: os.platform(),
      arch: os.arch(),
      discoveredCount: this.lastPorts.length,
      warnings: this.serialAvailable ? [] : [this.runtimeMessage],
      driverRequirements: "FTDI/CP210x/CH340 USB-UART driver + documented serial protocol handler.",
      timestampIso: new Date().toISOString(),
    };
  }
}
