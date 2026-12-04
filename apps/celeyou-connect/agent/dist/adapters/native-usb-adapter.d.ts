import type { AdapterDiagnostics, CardPresence, DeviceDescriptor, HardwareCapabilities, INfcAdapter, ReadNdefOutput, WriteNdefOutput } from "./types";
/**
 * Adapter D: Native USB Descriptor Enumeration (libusb) for non-destructive
 * USB device triage & interface inspection. Never sends blind vendor bulk/control writes.
 */
export declare class NativeUsbInspectionAdapter implements INfcAdapter {
    readonly adapterType: "native-usb";
    readonly adapterVersion = "1.0.0";
    readonly isSimulated = false;
    private usbAvailable;
    private checked;
    private runtimeMessage;
    private lastDevices;
    private loadLibUsb;
    discoverDevices(): Promise<DeviceDescriptor[]>;
    connectDevice(): Promise<void>;
    disconnectDevice(): Promise<void>;
    getDeviceCapabilities(): Promise<HardwareCapabilities>;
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
