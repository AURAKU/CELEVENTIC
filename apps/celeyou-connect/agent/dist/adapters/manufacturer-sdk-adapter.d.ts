import type { AdapterDiagnostics, CardPresence, DeviceDescriptor, HardwareCapabilities, INfcAdapter, ReadNdefOutput, WriteNdefOutput } from "./types";
export interface IManufacturerSdkPlugin {
    readonly pluginId: string;
    readonly pluginVersion: string;
    readonly manufacturer: string;
    readonly supportedModels: readonly string[];
    initialize(): Promise<{
        available: boolean;
        reason?: string;
    }>;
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
export declare class ManufacturerSdkAdapter implements INfcAdapter {
    readonly adapterType: "manufacturer-sdk";
    readonly adapterVersion = "1.0.0";
    readonly isSimulated = false;
    private plugins;
    private devicePluginMap;
    private pluginDiagnostics;
    registerPlugin(plugin: IManufacturerSdkPlugin): void;
    listRegisteredPlugins(): {
        pluginId: string;
        pluginVersion: string;
        manufacturer: string;
        supportedModels: string[];
    }[];
    discoverDevices(): Promise<DeviceDescriptor[]>;
    connectDevice(transportId: string): Promise<void>;
    disconnectDevice(): Promise<void>;
    getDeviceCapabilities(transportId: string): Promise<HardwareCapabilities>;
    detectCardPresence(): Promise<CardPresence>;
    detectCardRemoval(): Promise<{
        removed: boolean;
    }>;
    readCardUid(): Promise<string | null>;
    readNdef(transportId: string): Promise<ReadNdefOutput>;
    writeAndVerifyNdef(input: {
        transportId: string;
        expectedUrl: string;
        tlvBytes: Uint8Array;
        allowOverwrite?: boolean;
    }): Promise<WriteNdefOutput>;
    formatCard(): Promise<void>;
    lockCard(): Promise<void>;
    cancelOperation(): Promise<void>;
    resetDevice(): Promise<void>;
    getDiagnostics(): Promise<AdapterDiagnostics>;
}
