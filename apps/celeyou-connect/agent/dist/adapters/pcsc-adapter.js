"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.PcscNfcAdapter = exports.PcscApdu = void 0;
const node_os_1 = __importDefault(require("node:os"));
const ndef_codec_1 = require("../ndef-codec");
/**
 * Pure PC/SC APDU Command Builders (ISO/IEC 14443-3 / CCID)
 * Exported so unit tests can verify exact APDU framing without requiring a reader attached.
 */
exports.PcscApdu = {
    getUid() {
        return Buffer.from([0xff, 0xca, 0x00, 0x00, 0x00]);
    },
    readBinaryBlocks(startPage, byteLength) {
        return Buffer.from([0xff, 0xb0, 0x00, startPage & 0xff, byteLength & 0xff]);
    },
    updateBinaryPage4Bytes(page, data4Bytes) {
        if (data4Bytes.length !== 4) {
            throw new Error("Type 2 PC/SC page write requires exactly 4 bytes.");
        }
        return Buffer.from([
            0xff,
            0xd6,
            0x00,
            page & 0xff,
            0x04,
            data4Bytes[0],
            data4Bytes[1],
            data4Bytes[2],
            data4Bytes[3],
        ]);
    },
    checkApduSuccess(response) {
        if (response.length < 2) {
            return { ok: false, swHex: "0000", data: Buffer.alloc(0) };
        }
        const sw1 = response[response.length - 2];
        const sw2 = response[response.length - 1];
        const swHex = `${sw1.toString(16).padStart(2, "0")}${sw2.toString(16).padStart(2, "0")}`.toUpperCase();
        return {
            ok: sw1 === 0x90 && sw2 === 0x00,
            swHex,
            data: response.subarray(0, response.length - 2),
        };
    },
};
const PCSC_CAPABILITIES = {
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
    writeNdef: "SUPPORTED",
    verifyNdef: "SUPPORTED",
    formatCard: "SUPPORTED",
    lockCard: "UNKNOWN",
    cancel: "SUPPORTED",
    reset: "SUPPORTED",
    diagnostics: "SUPPORTED",
};
function inferManufacturerAndVidPid(readerName) {
    const lower = readerName.toLowerCase();
    if (lower.includes("acr1252")) {
        return { manufacturer: "ACS", model: "ACR1252U", vendorId: "072f", productId: "223b" };
    }
    if (lower.includes("acr122")) {
        return { manufacturer: "ACS", model: "ACR122U", vendorId: "072f", productId: "2200" };
    }
    if (lower.includes("identiv") || lower.includes("utrust")) {
        return { manufacturer: "Identiv", model: readerName, vendorId: "04e6", productId: "5816" };
    }
    if (lower.includes("omnikey")) {
        return { manufacturer: "HID Global", model: readerName, vendorId: "076b", productId: "5022" };
    }
    return { manufacturer: "PC/SC Generic", model: readerName, vendorId: null, productId: null };
}
class PcscNfcAdapter {
    adapterType = "pcsc";
    adapterVersion = "1.0.0";
    isSimulated = false;
    readers = new Map();
    readerAtrs = new Map();
    lastKnownUid = new Map();
    cancelledTransports = new Set();
    initError = null;
    initialized = false;
    pcscliteContext = null;
    async ensurePcscInitialized() {
        if (this.initialized)
            return this.pcscliteContext !== null;
        this.initialized = true;
        try {
            // Optional native PC/SC driver binding; never crash or fake if unavailable
            // eslint-disable-next-line @typescript-eslint/no-require-imports
            const mod = require("@pokusew/pcsclite");
            const factory = typeof mod === "function" ? mod : mod.default;
            const pcsc = factory();
            this.pcscliteContext = pcsc;
            pcsc.on("reader", (reader) => {
                this.readers.set(reader.name, reader);
                reader.on("status", (status) => {
                    const st = status;
                    if (st?.atr && st.atr.length > 0) {
                        this.readerAtrs.set(reader.name, (0, ndef_codec_1.bytesToHex)(st.atr));
                    }
                    else {
                        this.readerAtrs.delete(reader.name);
                    }
                });
                reader.on("end", () => {
                    this.readers.delete(reader.name);
                    this.readerAtrs.delete(reader.name);
                });
            });
            pcsc.on("error", (err) => {
                this.initError = err.message;
            });
            // Give pcscd/OS smart card daemon brief moment to emit initial readers
            await new Promise((r) => setTimeout(r, 150));
            return true;
        }
        catch (err) {
            this.initError =
                err instanceof Error
                    ? `PC/SC native binding unavailable (${err.message}). Install @pokusew/pcsclite & OS PC/SC daemon.`
                    : "PC/SC native binding unavailable.";
            return false;
        }
    }
    async discoverDevices() {
        const ok = await this.ensurePcscInitialized();
        if (!ok)
            return [];
        const list = [];
        for (const [name] of this.readers) {
            const meta = inferManufacturerAndVidPid(name);
            list.push({
                transportId: name,
                adapterType: "pcsc",
                adapterVersion: this.adapterVersion,
                manufacturer: meta.manufacturer,
                model: meta.model,
                vendorId: meta.vendorId,
                productId: meta.productId,
                connectionProtocol: "PC/SC CCID",
                compatibilityStatus: "UNTESTED",
                capabilities: { ...PCSC_CAPABILITIES },
                isSimulated: false,
            });
        }
        return list;
    }
    async connectDevice(transportId) {
        await this.ensurePcscInitialized();
        if (!this.readers.has(transportId)) {
            throw new Error(`DEVICE_NOT_FOUND: PC/SC reader "${transportId}" is not attached.`);
        }
    }
    async disconnectDevice(_transportId) {
        // Card-level sessions are opened/closed per operation safely
    }
    async getDeviceCapabilities(_transportId) {
        return { ...PCSC_CAPABILITIES };
    }
    async withCardSession(transportId, fn) {
        this.cancelledTransports.delete(transportId);
        const reader = this.readers.get(transportId);
        if (!reader) {
            throw new Error(`DEVICE_DISCONNECTED: Reader "${transportId}" disconnected.`);
        }
        const protocol = await new Promise((resolve, reject) => {
            reader.connect({
                share_mode: reader.SCARD_SHARE_SHARED,
                preferred_protocol: reader.SCARD_PROTOCOL_T0 | reader.SCARD_PROTOCOL_T1,
            }, (err, proto) => {
                if (err || proto === undefined) {
                    reject(new Error(`CARD_NOT_PRESENT: ${err?.message ?? "No smart card on reader."}`));
                }
                else {
                    resolve(proto);
                }
            });
        });
        const transmit = (apdu) => new Promise((resolve, reject) => {
            if (this.cancelledTransports.has(transportId)) {
                reject(new Error("OPERATION_TIMEOUT: Operation cancelled by operator."));
                return;
            }
            reader.transmit(apdu, 256, protocol, (err, res) => {
                if (err || !res) {
                    reject(new Error(`CARD_REMOVED: ${err?.message ?? "Card removed during APDU exchange."}`));
                    return;
                }
                resolve(exports.PcscApdu.checkApduSuccess(res));
            });
        });
        try {
            return await fn(transmit);
        }
        finally {
            await new Promise((resolve) => {
                reader.disconnect(reader.SCARD_LEAVE_CARD, () => resolve());
            });
        }
    }
    async detectCardPresence(transportId) {
        const atr = this.readerAtrs.get(transportId) ?? null;
        if (!atr) {
            return { present: false, atrHex: null, uidHex: null };
        }
        try {
            const uidHex = await this.readCardUid(transportId);
            const prev = this.lastKnownUid.get(transportId) ?? null;
            if (uidHex)
                this.lastKnownUid.set(transportId, uidHex);
            return {
                present: true,
                atrHex: atr,
                uidHex,
                chipTechnology: "UNKNOWN",
                removedSinceLastOperation: prev !== null && uidHex !== prev,
            };
        }
        catch {
            return { present: false, atrHex: null, uidHex: null };
        }
    }
    async detectCardRemoval(transportId, previousUidHex) {
        const pres = await this.detectCardPresence(transportId);
        if (!pres.present)
            return { removed: true };
        if (previousUidHex && pres.uidHex && pres.uidHex !== previousUidHex) {
            return { removed: true };
        }
        return { removed: false };
    }
    async readCardUid(transportId) {
        return this.withCardSession(transportId, async (tx) => {
            const res = await tx(exports.PcscApdu.getUid());
            if (!res.ok)
                return null;
            return (0, ndef_codec_1.bytesToHex)(res.data).toUpperCase();
        });
    }
    async readNdef(transportId) {
        return this.withCardSession(transportId, async (tx) => {
            const uidRes = await tx(exports.PcscApdu.getUid());
            const uidHex = uidRes.ok ? (0, ndef_codec_1.bytesToHex)(uidRes.data).toUpperCase() : null;
            // Read Type 2 pages 3..6 (CC + start of TLV) in 16 bytes
            const head = await tx(exports.PcscApdu.readBinaryBlocks(3, 16));
            if (!head.ok || head.data.length < 4) {
                throw new Error(`NDEF_READ_FAILED: Could not read Capability Container (SW=${head.swHex}).`);
            }
            const cc = head.data.subarray(0, 4);
            const isFormatted = cc[0] === 0xe1 && (cc[1] & 0xf0) === 0x10;
            const capacityBytes = isFormatted ? cc[2] * 8 : null;
            const isLocked = isFormatted && (cc[3] & 0x0f) === 0x0f;
            const chipTechnology = capacityBytes === 144
                ? "NTAG213"
                : capacityBytes === 504
                    ? "NTAG215"
                    : capacityBytes === 888
                        ? "NTAG216"
                        : capacityBytes === 48
                            ? "MIFARE_ULTRALIGHT"
                            : "UNKNOWN";
            // Read user pages 4..39 (up to 144 bytes initially; extend if larger NDEF)
            const chunks = [];
            const pagesToRead = Math.min(200, Math.ceil((capacityBytes ?? 144) / 4));
            for (let p = 0; p < pagesToRead; p += 4) {
                const len = Math.min(16, (pagesToRead - p) * 4);
                const block = await tx(exports.PcscApdu.readBinaryBlocks(4 + p, len));
                if (!block.ok)
                    break;
                chunks.push(block.data);
                if (block.data.includes(0xfe))
                    break;
            }
            const userMem = new Uint8Array(Buffer.concat(chunks));
            const primaryUri = (0, ndef_codec_1.extractPrimaryUriFromType2Memory)(userMem);
            return {
                uidHex,
                chipTechnology,
                detectedCapacityBytes: capacityBytes,
                tagState: isLocked
                    ? "LOCKED"
                    : !isFormatted
                        ? "UNFORMATTED"
                        : primaryUri
                            ? "ENCODED_CONFLICTING"
                            : "FORMATTED_EMPTY",
                primaryUri,
                isLocked,
                isPasswordProtected: false,
            };
        });
    }
    async writeAndVerifyNdef(input) {
        let writeIssued = false;
        try {
            const existing = await this.readNdef(input.transportId);
            if (existing.isLocked) {
                return {
                    writeCommandIssued: false,
                    readbackVerified: false,
                    uidHex: existing.uidHex,
                    chipTechnology: existing.chipTechnology,
                    detectedCapacityBytes: existing.detectedCapacityBytes,
                    observedPrimaryUri: existing.primaryUri,
                    errorCode: "CARD_LOCKED",
                    message: "Physical card is read-only / locked.",
                };
            }
            if (existing.primaryUri &&
                !input.allowOverwrite &&
                existing.primaryUri !== input.expectedUrl) {
                return {
                    writeCommandIssued: false,
                    readbackVerified: false,
                    uidHex: existing.uidHex,
                    chipTechnology: existing.chipTechnology,
                    detectedCapacityBytes: existing.detectedCapacityBytes,
                    observedPrimaryUri: existing.primaryUri,
                    errorCode: "CARD_CONTENT_CONFLICT",
                    message: `Card already contains "${existing.primaryUri}" and overwrite was not authorized.`,
                };
            }
            if (existing.detectedCapacityBytes !== null &&
                input.tlvBytes.length > existing.detectedCapacityBytes) {
                return {
                    writeCommandIssued: false,
                    readbackVerified: false,
                    uidHex: existing.uidHex,
                    chipTechnology: existing.chipTechnology,
                    detectedCapacityBytes: existing.detectedCapacityBytes,
                    observedPrimaryUri: existing.primaryUri,
                    errorCode: "CARD_MEMORY_INSUFFICIENT",
                    message: `Required ${input.tlvBytes.length} bytes exceeds card capacity ${existing.detectedCapacityBytes} bytes.`,
                };
            }
            // Pad TLV to 4-byte Type 2 page boundary and write starting at page 4
            const paddedLen = Math.ceil(input.tlvBytes.length / 4) * 4;
            const padded = new Uint8Array(paddedLen);
            padded.set(input.tlvBytes);
            await this.withCardSession(input.transportId, async (tx) => {
                for (let offset = 0; offset < padded.length; offset += 4) {
                    const page = 4 + offset / 4;
                    writeIssued = true;
                    const res = await tx(exports.PcscApdu.updateBinaryPage4Bytes(page, padded.slice(offset, offset + 4)));
                    if (!res.ok) {
                        throw new Error(`NDEF_WRITE_FAILED: Page ${page} write rejected (SW=${res.swHex}).`);
                    }
                }
            });
            // Mandatory readback verification
            const readback = await this.readNdef(input.transportId);
            const matched = readback.primaryUri === input.expectedUrl;
            return {
                writeCommandIssued: writeIssued,
                readbackVerified: matched,
                uidHex: readback.uidHex,
                chipTechnology: readback.chipTechnology,
                detectedCapacityBytes: readback.detectedCapacityBytes,
                observedPrimaryUri: readback.primaryUri,
                errorCode: matched ? null : "NDEF_VERIFICATION_FAILED",
                message: matched
                    ? "NDEF URI written and readback verified."
                    : `Readback "${readback.primaryUri ?? "empty"}" did not match expected destination.`,
            };
        }
        catch (err) {
            const msg = err instanceof Error ? err.message : "PC/SC write failed.";
            return {
                writeCommandIssued: writeIssued,
                readbackVerified: false,
                chipTechnology: "UNKNOWN",
                detectedCapacityBytes: null,
                observedPrimaryUri: null,
                errorCode: writeIssued ? "WRITE_OUTCOME_UNKNOWN" : "NDEF_WRITE_FAILED",
                message: msg,
            };
        }
    }
    async formatCard(transportId) {
        await this.withCardSession(transportId, async (tx) => {
            const emptyTlv = new Uint8Array([0x03, 0x00, 0xfe, 0x00]);
            const res = await tx(exports.PcscApdu.updateBinaryPage4Bytes(4, emptyTlv));
            if (!res.ok) {
                throw new Error(`NDEF_WRITE_FAILED: Format failed (SW=${res.swHex}).`);
            }
        });
    }
    async lockCard() {
        throw new Error("DEVICE_UNSUPPORTED: Permanent PC/SC lock requires verified chip-specific lock-byte verification.");
    }
    async cancelOperation(transportId) {
        this.cancelledTransports.add(transportId);
    }
    async resetDevice(transportId) {
        this.cancelledTransports.delete(transportId);
    }
    async getDiagnostics() {
        const ok = await this.ensurePcscInitialized();
        return {
            adapterType: "pcsc",
            adapterVersion: this.adapterVersion,
            transportAvailable: ok,
            runtimeMessage: ok
                ? `PC/SC daemon active; ${this.readers.size} reader(s) attached.`
                : this.initError ?? "PC/SC unavailable.",
            platform: node_os_1.default.platform(),
            arch: node_os_1.default.arch(),
            discoveredCount: this.readers.size,
            warnings: ok ? [] : [this.initError ?? "PC/SC driver not active"],
            driverRequirements: "macOS native CCID; Windows PC/SC smart card service; Linux pcscd",
            timestampIso: new Date().toISOString(),
        };
    }
}
exports.PcscNfcAdapter = PcscNfcAdapter;
