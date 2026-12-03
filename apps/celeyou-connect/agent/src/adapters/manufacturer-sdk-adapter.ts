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

export interface IManufacturerSdkPlugin {
  readonly pluginId: string;
  readonly pluginVersion: string;
  readonly manufacturer: string;
  readonly supportedModels: readonly string[];

  initialize(): Promise<{ available: boolean; reason?: string }>;
  discoverDevices(): Promise<DeviceDescriptor[]>;
  readNdef(transportId: string): Promise<ReadNdefOutput>;
  writeAndVerifyNdef(input: {
    transportId: string;
    expectedUrl: string;
    tlvBytes: Uint8Array;
    allowOverwrite?: boolean;
  }): Promise<WriteNdefOutput>;
  getCapabilities(transportId: string): Promise<HardwareCapabilities>;
  dispose(): Promise<void>;
}

/**
 * Adapter E: Versioned plugin registry for proprietary manufacturer SDKs.
 */
export class ManufacturerSdkAdapter implements INfcAdapter {
  readonly adapterType = "manufacturer-sdk" as const;
  readonly adapterVersion = "1.0.0";
  readonly isSimulated = false;

  private plugins = new Map<string, IManufacturerSdkPlugin>();
  private devicePluginMap = new Map<string, IManufacturerSdkPlugin>();
  private pluginDiagnostics: string[] = [];

  registerPlugin(plugin: IManufacturerSdkPlugin) {
    this.plugins.set(`${plugin.pluginId}@${plugin.pluginVersion}`, plugin);
  }

  listRegisteredPlugins() {
    return Array.from(this.plugins.values()).map((p) => ({
      pluginId: p.pluginId,
      pluginVersion: p.pluginVersion,
      manufacturer: p.manufacturer,
      supportedModels: [...p.supportedModels],
    }));
  }

  async discoverDevices(): Promise<DeviceDescriptor[]> {
    this.devicePluginMap.clear();
    this.pluginDiagnostics = [];
    const out: DeviceDescriptor[] = [];

    for (const plugin of this.plugins.values()) {
      try {
        const init = await plugin.initialize();
        if (!init.available) {
          this.pluginDiagnostics.push(
            `${plugin.pluginId}@${plugin.pluginVersion}: unavailable (${init.reason ?? "SDK missing"})`
          );
          continue;
        }
        const devs = await plugin.discoverDevices();
        for (const d of devs) {
          this.devicePluginMap.set(d.transportId, plugin);
          out.push(d);
        }
      } catch (err) {
        this.pluginDiagnostics.push(
          `${plugin.pluginId}@${plugin.pluginVersion}: ${err instanceof Error ? err.message : "error"}`
        );
      }
    }
    return out;
  }

  async connectDevice(transportId: string): Promise<void> {
    if (!this.devicePluginMap.has(transportId)) {
      throw new Error("SDK_REQUIRED: No manufacturer SDK plugin claimed this device.");
    }
  }

  async disconnectDevice(): Promise<void> {}

  async getDeviceCapabilities(transportId: string): Promise<HardwareCapabilities> {
    const plugin = this.devicePluginMap.get(transportId);
    if (!plugin) {
      throw new Error("SDK_REQUIRED");
    }
    return plugin.getCapabilities(transportId);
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
    const plugin = this.devicePluginMap.get(transportId);
    if (!plugin) throw new Error("SDK_REQUIRED: Manufacturer SDK plugin not active.");
    return plugin.readNdef(transportId);
  }

  async writeAndVerifyNdef(input: {
    transportId: string;
    expectedUrl: string;
    tlvBytes: Uint8Array;
    allowOverwrite?: boolean;
  }): Promise<WriteNdefOutput> {
    const plugin = this.devicePluginMap.get(input.transportId);
    if (!plugin) {
      return {
        writeCommandIssued: false,
        readbackVerified: false,
        chipTechnology: "UNKNOWN",
        detectedCapacityBytes: null,
        observedPrimaryUri: null,
        errorCode: "SDK_REQUIRED",
        message: "Manufacturer SDK plugin required for this proprietary device.",
      };
    }
    return plugin.writeAndVerifyNdef(input);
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
    return {
      adapterType: "manufacturer-sdk",
      adapterVersion: this.adapterVersion,
      transportAvailable: this.plugins.size > 0,
      runtimeMessage:
        this.plugins.size > 0
          ? `${this.plugins.size} manufacturer SDK plugin(s) registered.`
          : "No proprietary manufacturer SDK plugins loaded.",
      platform: os.platform(),
      arch: os.arch(),
      discoveredCount: this.devicePluginMap.size,
      warnings: [...this.pluginDiagnostics],
      driverRequirements: "Vendor-supplied SDK binary/library matching OS architecture.",
      timestampIso: new Date().toISOString(),
    };
  }
}
