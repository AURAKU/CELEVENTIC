"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.SimulatorNfcAdapter = void 0;
const node_os_1 = __importDefault(require("node:os"));
const ndef_codec_1 = require("../ndef-codec");
/**
 * Adapter G: Dedicated Development & Automated Failure-Testing Simulator.
 * Hard-blocked in production and visibly flagged on every operation.
 */
class SimulatorNfcAdapter {
    adapterType = "simulator";
    adapterVersion = "1.0.0-sim";
    isSimulated = true;
    connected = false;
    presentTag = null;
    simulateDisconnectOnWrite = false;
    simulateCardRemovedMidWrite = false;
    readOnlyReader = false;
    constructor(options) {
        if (process.env.NODE_ENV === "production") {
            throw new Error("PERMISSION_DENIED: Simulator adapter is strictly disabled in production.");
        }
        this.readOnlyReader = Boolean(options?.readOnlyReader);
    }
    insertVirtualTag(tag) {
        const cap = tag.capacityBytes ?? 144;
        const mem = tag.memoryBytes ? new Uint8Array(tag.memoryBytes) : new Uint8Array(Math.max(16, cap));
        this.presentTag = { ...tag, memoryBytes: mem };
    }
    removeVirtualTag() {
        this.presentTag = null;
    }
    injectWriteFault(fault) {
        this.simulateDisconnectOnWrite = fault === "DISCONNECT";
        this.simulateCardRemovedMidWrite = fault === "CARD_REMOVED";
    }
    capabilities() {
        return {
            discover: "SUPPORTED",
            connect: "SUPPORTED",
            disconnect: "SUPPORTED",
            deviceInfo: "SUPPORTED",
            detectCardPresence: "SUPPORTED",
            detectCardRemoval: "SUPPORTED",
            identifyChip: "SUPPORTED",
            readUid: "SUPPORTED",
            readMemoryInfo: "SUPPORTED",
            readNdef: "SUPPORTED",
            writeNdef: this.readOnlyReader ? "UNSUPPORTED" : "SUPPORTED",
            verifyNdef: "SUPPORTED",
            formatCard: this.readOnlyReader ? "UNSUPPORTED" : "SUPPORTED",
            lockCard: this.readOnlyReader ? "UNSUPPORTED" : "SUPPORTED",
            cancel: "SUPPORTED",
            reset: "SUPPORTED",
            diagnostics: "SUPPORTED",
        };
    }
    async discoverDevices() {
        return [
            {
                transportId: "sim://celeyou-virtual-reader-1",
                adapterType: "simulator",
                adapterVersion: this.adapterVersion,
                manufacturer: "CeleYou Simulator (DEV ONLY)",
                model: this.readOnlyReader ? "Virtual Read-Only Reader" : "Virtual NTAG Writer",
                connectionProtocol: "In-Memory Test Simulator",
                compatibilityStatus: this.readOnlyReader ? "READ_ONLY" : "UNTESTED",
                capabilities: this.capabilities(),
                isSimulated: true,
                driverGuidance: "SIMULATION ONLY — never registers verified production products.",
            },
        ];
    }
    async connectDevice(_transportId) {
        this.connected = true;
    }
    async disconnectDevice(_transportId) {
        this.connected = false;
    }
    async getDeviceCapabilities() {
        return this.capabilities();
    }
    async detectCardPresence() {
        if (!this.presentTag)
            return { present: false };
        return {
            present: true,
            uidHex: this.presentTag.uidHex,
            chipTechnology: this.presentTag.chipTechnology,
        };
    }
    async detectCardRemoval(_transportId, previousUidHex) {
        if (!this.presentTag)
            return { removed: true };
        if (previousUidHex && this.presentTag.uidHex !== previousUidHex) {
            return { removed: true };
        }
        return { removed: false };
    }
    async readCardUid() {
        return this.presentTag?.uidHex ?? null;
    }
    async readNdef() {
        if (!this.presentTag) {
            throw new Error("CARD_NOT_PRESENT: No virtual card placed on simulator.");
        }
        if (this.presentTag.chipTechnology === "MIFARE_CLASSIC_1K" ||
            this.presentTag.chipTechnology === "MIFARE_CLASSIC_4K") {
            throw new Error("CARD_UNSUPPORTED: MIFARE Classic is not standard NDEF.");
        }
        const primaryUri = this.presentTag.memoryBytes
            ? (0, ndef_codec_1.extractPrimaryUriFromType2Memory)(this.presentTag.memoryBytes)
            : null;
        return {
            uidHex: this.presentTag.uidHex,
            chipTechnology: this.presentTag.chipTechnology,
            detectedCapacityBytes: this.presentTag.capacityBytes,
            tagState: this.presentTag.isLocked
                ? "LOCKED"
                : this.presentTag.isPasswordProtected
                    ? "PASSWORD_PROTECTED"
                    : primaryUri
                        ? "ENCODED_CONFLICTING"
                        : "FORMATTED_EMPTY",
            primaryUri,
            isLocked: Boolean(this.presentTag.isLocked),
            isPasswordProtected: Boolean(this.presentTag.isPasswordProtected),
        };
    }
    async writeAndVerifyNdef(input) {
        if (this.readOnlyReader) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                chipTechnology: "UNKNOWN",
                detectedCapacityBytes: null,
                observedPrimaryUri: null,
                errorCode: "DEVICE_READ_ONLY",
                message: "Simulated reader is read-only.",
            };
        }
        if (!this.presentTag) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                chipTechnology: "UNKNOWN",
                detectedCapacityBytes: null,
                observedPrimaryUri: null,
                errorCode: "CARD_NOT_PRESENT",
                message: "No virtual card on reader.",
            };
        }
        if (this.presentTag.isLocked) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                uidHex: this.presentTag.uidHex,
                chipTechnology: this.presentTag.chipTechnology,
                detectedCapacityBytes: this.presentTag.capacityBytes,
                observedPrimaryUri: null,
                errorCode: "CARD_LOCKED",
                message: "Simulated tag is permanently locked.",
            };
        }
        if (this.presentTag.isPasswordProtected) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                uidHex: this.presentTag.uidHex,
                chipTechnology: this.presentTag.chipTechnology,
                detectedCapacityBytes: this.presentTag.capacityBytes,
                observedPrimaryUri: null,
                errorCode: "CARD_PASSWORD_PROTECTED",
                message: "Simulated tag requires authentication.",
            };
        }
        if (this.presentTag.capacityBytes !== null &&
            input.tlvBytes.length > this.presentTag.capacityBytes) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                uidHex: this.presentTag.uidHex,
                chipTechnology: this.presentTag.chipTechnology,
                detectedCapacityBytes: this.presentTag.capacityBytes,
                observedPrimaryUri: null,
                errorCode: "CARD_MEMORY_INSUFFICIENT",
                message: `Payload ${input.tlvBytes.length} B exceeds simulated tag ${this.presentTag.capacityBytes} B.`,
            };
        }
        const existing = await this.readNdef();
        if (existing.primaryUri && !input.allowOverwrite && existing.primaryUri !== input.expectedUrl) {
            return {
                writeCommandIssued: false,
                readbackVerified: false,
                uidHex: this.presentTag.uidHex,
                chipTechnology: this.presentTag.chipTechnology,
                detectedCapacityBytes: this.presentTag.capacityBytes,
                observedPrimaryUri: existing.primaryUri,
                errorCode: "CARD_CONTENT_CONFLICT",
                message: "Existing conflicting NDEF content detected on simulated card.",
            };
        }
        // Write partially / simulate disconnect right after issuing write
        const mem = new Uint8Array(Math.max(this.presentTag.capacityBytes ?? 144, input.tlvBytes.length));
        mem.set(input.tlvBytes.slice(0, this.simulateCardRemovedMidWrite ? 8 : input.tlvBytes.length));
        this.presentTag.memoryBytes = mem;
        if (this.simulateDisconnectOnWrite) {
            this.simulateDisconnectOnWrite = false;
            this.connected = false;
            return {
                writeCommandIssued: true,
                readbackVerified: false,
                uidHex: this.presentTag.uidHex,
                chipTechnology: this.presentTag.chipTechnology,
                detectedCapacityBytes: this.presentTag.capacityBytes,
                observedPrimaryUri: null,
                errorCode: "WRITE_OUTCOME_UNKNOWN",
                message: "Simulated USB disconnection during write; reconciliation required.",
            };
        }
        if (this.simulateCardRemovedMidWrite) {
            this.simulateCardRemovedMidWrite = false;
            this.presentTag = null;
            return {
                writeCommandIssued: true,
                readbackVerified: false,
                chipTechnology: "UNKNOWN",
                detectedCapacityBytes: null,
                observedPrimaryUri: null,
                errorCode: "WRITE_OUTCOME_UNKNOWN",
                message: "Simulated card removal during write; physical inspection required.",
            };
        }
        const verify = await this.readNdef();
        const matched = verify.primaryUri === input.expectedUrl;
        return {
            writeCommandIssued: true,
            readbackVerified: matched,
            uidHex: verify.uidHex,
            chipTechnology: verify.chipTechnology,
            detectedCapacityBytes: verify.detectedCapacityBytes,
            observedPrimaryUri: verify.primaryUri,
            errorCode: matched ? null : "NDEF_VERIFICATION_FAILED",
            message: matched ? "Simulated NDEF write & readback verified." : "Simulated readback mismatch.",
        };
    }
    async formatCard() {
        if (!this.presentTag)
            throw new Error("CARD_NOT_PRESENT");
        if (this.presentTag.isLocked)
            throw new Error("CARD_LOCKED");
        this.presentTag.memoryBytes = new Uint8Array([0x03, 0x00, 0xfe]);
    }
    async lockCard(_transportId, confirmationPhrase) {
        if (confirmationPhrase !== "LOCK_PERMANENTLY") {
            throw new Error("PERMISSION_DENIED: Explicit lock confirmation required.");
        }
        if (!this.presentTag)
            throw new Error("CARD_NOT_PRESENT");
        this.presentTag.isLocked = true;
    }
    async cancelOperation() { }
    async resetDevice() { }
    async getDiagnostics() {
        return {
            adapterType: "simulator",
            adapterVersion: this.adapterVersion,
            transportAvailable: true,
            runtimeMessage: "Development simulator active (NEVER use for live physical production).",
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            discoveredCount: 1,
            warnings: ["SIMULATION MODE ONLY"],
            timestampIso: new Date().toISOString(),
        };
    }
}
exports.SimulatorNfcAdapter = SimulatorNfcAdapter;
