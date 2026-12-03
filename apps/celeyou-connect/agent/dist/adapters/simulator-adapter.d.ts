import type { AdapterDiagnostics, CardPresence, ChipTechnology, DeviceDescriptor, HardwareCapabilities, INfcAdapter, ReadNdefOutput, WriteNdefOutput } from "./types";
export type SimulatedTagPreset = {
    uidHex: string;
    chipTechnology: ChipTechnology;
    capacityBytes: number | null;
    isLocked?: boolean;
    isPasswordProtected?: boolean;
    memoryBytes?: Uint8Array;
};
/**
 * Adapter G: Dedicated Development & Automated Failure-Testing Simulator.
 * Hard-blocked in production and visibly flagged on every operation.
 */
export declare class SimulatorNfcAdapter implements INfcAdapter {
    readonly adapterType: "simulator";
    readonly adapterVersion = "1.0.0-sim";
    readonly isSimulated = true;
    private connected;
    private presentTag;
    private simulateDisconnectOnWrite;
    private simulateCardRemovedMidWrite;
    private readOnlyReader;
    constructor(options?: {
        readOnlyReader?: boolean;
    });
    insertVirtualTag(tag: SimulatedTagPreset): void;
    removeVirtualTag(): void;
    injectWriteFault(fault: "NONE" | "DISCONNECT" | "CARD_REMOVED"): void;
    private capabilities;
    discoverDevices(): Promise<DeviceDescriptor[]>;
    connectDevice(_transportId: string): Promise<void>;
    disconnectDevice(_transportId: string): Promise<void>;
    getDeviceCapabilities(): Promise<HardwareCapabilities>;
    detectCardPresence(): Promise<CardPresence>;
    detectCardRemoval(_transportId: string, previousUidHex?: string | null): Promise<{
        removed: boolean;
    }>;
    readCardUid(): Promise<string | null>;
    readNdef(): Promise<ReadNdefOutput>;
    writeAndVerifyNdef(input: {
        transportId: string;
        expectedUrl: string;
        tlvBytes: Uint8Array;
        allowOverwrite?: boolean;
    }): Promise<WriteNdefOutput>;
    formatCard(): Promise<void>;
    lockCard(_transportId: string, confirmationPhrase: string): Promise<void>;
    cancelOperation(): Promise<void>;
    resetDevice(): Promise<void>;
    getDiagnostics(): Promise<AdapterDiagnostics>;
}
