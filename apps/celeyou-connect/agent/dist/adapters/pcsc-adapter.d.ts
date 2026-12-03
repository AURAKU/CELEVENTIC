import type { AdapterDiagnostics, CardPresence, DeviceDescriptor, HardwareCapabilities, INfcAdapter, ReadNdefOutput, WriteNdefOutput } from "./types";
/**
 * Pure PC/SC APDU Command Builders (ISO/IEC 14443-3 / CCID)
 * Exported so unit tests can verify exact APDU framing without requiring a reader attached.
 */
export declare const PcscApdu: {
    getUid(): Buffer;
    readBinaryBlocks(startPage: number, byteLength: number): Buffer;
    updateBinaryPage4Bytes(page: number, data4Bytes: Uint8Array): Buffer;
    checkApduSuccess(response: Buffer): {
        ok: boolean;
        swHex: string;
        data: Buffer;
    };
};
export declare class PcscNfcAdapter implements INfcAdapter {
    readonly adapterType: "pcsc";
    readonly adapterVersion = "1.0.0";
    readonly isSimulated = false;
    private readers;
    private readerAtrs;
    private lastKnownUid;
    private cancelledTransports;
    private initError;
    private initialized;
    private pcscliteContext;
    private ensurePcscInitialized;
    discoverDevices(): Promise<DeviceDescriptor[]>;
    connectDevice(transportId: string): Promise<void>;
    disconnectDevice(_transportId: string): Promise<void>;
    getDeviceCapabilities(_transportId: string): Promise<HardwareCapabilities>;
    private withCardSession;
    detectCardPresence(transportId: string): Promise<CardPresence>;
    detectCardRemoval(transportId: string, previousUidHex?: string | null): Promise<{
        removed: boolean;
    }>;
    readCardUid(transportId: string): Promise<string | null>;
    readNdef(transportId: string): Promise<ReadNdefOutput>;
    writeAndVerifyNdef(input: {
        transportId: string;
        expectedUrl: string;
        tlvBytes: Uint8Array;
        allowOverwrite?: boolean;
    }): Promise<WriteNdefOutput>;
    formatCard(transportId: string): Promise<void>;
    lockCard(): Promise<void>;
    cancelOperation(transportId: string): Promise<void>;
    resetDevice(transportId: string): Promise<void>;
    getDiagnostics(): Promise<AdapterDiagnostics>;
}
