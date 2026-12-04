import type { AdapterDiagnostics, CardPresence, DeviceDescriptor, HardwareCapabilities, INfcAdapter, ReadNdefOutput, WriteNdefOutput } from "./types";
export type HidReaderProfileKind = "KEYBOARD_WEDGE" | "READ_ONLY_UID" | "BIDIRECTIONAL_HID" | "HID_WRITER" | "PROPRIETARY_VENDOR_HID" | "UNKNOWN_HID";
export type KnownHidSignature = {
    vendorId: string;
    productId: string;
    manufacturer: string;
    model: string;
    profileKind: HidReaderProfileKind;
    connectionProtocol?: string;
    driverGuidance?: string;
    knownChipCompatibility?: string[];
    missingDriversOrSdks?: string[];
};
export declare function classifyHidDevice(vendorIdHex: string, productIdHex: string): {
    profileKind: HidReaderProfileKind;
    manufacturer: string;
    model: string;
    connectionProtocol: string;
    capabilities: HardwareCapabilities;
    compatibilityStatus: DeviceDescriptor["compatibilityStatus"];
    driverGuidance: string;
    knownChipCompatibility: string[];
    missingDriversOrSdks: string[];
};
export declare class UsbHidNfcAdapter implements INfcAdapter {
    readonly adapterType: "usb-hid";
    readonly adapterVersion = "1.0.0";
    readonly isSimulated = false;
    private runtimeMessage;
    private hidBindingAvailable;
    private initChecked;
    private cachedDescriptors;
    private osPathByTransportId;
    private loadNodeHid;
    discoverDevices(): Promise<DeviceDescriptor[]>;
    connectDevice(transportId: string): Promise<void>;
    disconnectDevice(): Promise<void>;
    getDeviceCapabilities(transportId: string): Promise<HardwareCapabilities>;
    detectCardPresence(): Promise<CardPresence>;
    detectCardRemoval(): Promise<{
        removed: boolean;
    }>;
    readCardUid(): Promise<string | null>;
    readNdef(): Promise<ReadNdefOutput>;
    writeAndVerifyNdef(): Promise<WriteNdefOutput>;
    formatCard(): Promise<void>;
    lockCard(): Promise<void>;
    cancelOperation(): Promise<void>;
    resetDevice(): Promise<void>;
    getDiagnostics(): Promise<AdapterDiagnostics>;
}
