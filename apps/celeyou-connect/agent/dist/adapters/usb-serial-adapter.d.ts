import type { AdapterDiagnostics, CardPresence, DeviceDescriptor, HardwareCapabilities, INfcAdapter, ReadNdefOutput, WriteNdefOutput } from "./types";
export interface SerialProtocolHandler {
    readonly protocolId: string;
    readonly vendorIds: string[];
    matchesPort(port: {
        vendorId?: string;
        productId?: string;
        manufacturer?: string;
    }): boolean;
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
export declare class UsbSerialNfcAdapter implements INfcAdapter {
    readonly adapterType: "usb-serial";
    readonly adapterVersion = "1.0.0";
    readonly isSimulated = false;
    private handlers;
    private serialAvailable;
    private checked;
    private runtimeMessage;
    private lastPorts;
    registerProtocolHandler(handler: SerialProtocolHandler): void;
    private loadSerialPort;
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
    }): Promise<WriteNdefOutput>;
    formatCard(): Promise<void>;
    lockCard(): Promise<void>;
    cancelOperation(): Promise<void>;
    resetDevice(): Promise<void>;
    getDiagnostics(): Promise<AdapterDiagnostics>;
}
