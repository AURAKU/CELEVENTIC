import os from "node:os";
import { extractPrimaryUriFromType2Memory, bytesToHex } from "../ndef-codec";
import type {
  AdapterDiagnostics,
  CardPresence,
  ChipTechnology,
  DeviceDescriptor,
  HardwareCapabilities,
  INfcAdapter,
  ReadNdefOutput,
  WriteNdefOutput,
} from "./types";
import { diagnoseNativeLoadFailure, formatNativeLoadDiagnosis } from "../native-runtime";

/**
 * Pure PC/SC APDU Command Builders (ISO/IEC 14443-3 / CCID)
 * Exported so unit tests can verify exact APDU framing without requiring a reader attached.
 */
export const PcscApdu = {
  getUid(): Buffer {
    return Buffer.from([0xff, 0xca, 0x00, 0x00, 0x00]);
  },
  readBinaryBlocks(startPage: number, byteLength: number): Buffer {
    return Buffer.from([0xff, 0xb0, 0x00, startPage & 0xff, byteLength & 0xff]);
  },
  updateBinaryPage4Bytes(page: number, data4Bytes: Uint8Array): Buffer {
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
  checkApduSuccess(response: Buffer): { ok: boolean; swHex: string; data: Buffer } {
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

type PcscReaderHandle = {
  name: string;
  state: number;
  SCARD_SHARE_SHARED: number;
  SCARD_PROTOCOL_T0: number;
  SCARD_PROTOCOL_T1: number;
  SCARD_LEAVE_CARD: number;
  connect: (
    opts: { share_mode: number; preferred_protocol?: number },
    cb: (err: Error | null, protocol?: number) => void
  ) => void;
  disconnect: (disposition: number, cb: (err?: Error | null) => void) => void;
  transmit: (
    data: Buffer,
    resLen: number,
    protocol: number,
    cb: (err: Error | null, res?: Buffer) => void
  ) => void;
};

const PCSC_CAPABILITIES: HardwareCapabilities = {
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

function inferManufacturerAndVidPid(readerName: string): {
  manufacturer: string;
  model: string;
  vendorId: string | null;
  productId: string | null;
} {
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

export class PcscNfcAdapter implements INfcAdapter {
  readonly adapterType = "pcsc" as const;
  readonly adapterVersion = "1.0.0";
  readonly isSimulated = false;

  private readers = new Map<string, PcscReaderHandle>();
  private readerAtrs = new Map<string, string>();
  private lastKnownUid = new Map<string, string>();
  private cancelledTransports = new Set<string>();
  private initError: string | null = null;
  private initialized = false;
  private pcscliteContext: unknown = null;

  private async ensurePcscInitialized(): Promise<boolean> {
    if (this.initialized) return this.pcscliteContext !== null;
    this.initialized = true;
    try {
      // Optional native PC/SC driver binding; never crash or fake if unavailable
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const mod = require("@pokusew/pcsclite");
      const factory = typeof mod === "function" ? mod : mod.default;
      const pcsc = factory();
      this.pcscliteContext = pcsc;
      pcsc.on("reader", (reader: PcscReaderHandle & { on: (ev: string, cb: (...args: unknown[]) => void) => void }) => {
        this.readers.set(reader.name, reader);
        reader.on("status", (status: unknown) => {
          const st = status as { state?: number; atr?: Buffer };
          if (st?.atr && st.atr.length > 0) {
            this.readerAtrs.set(reader.name, bytesToHex(st.atr));
          } else {
            this.readerAtrs.delete(reader.name);
          }
        });
        reader.on("end", () => {
          this.readers.delete(reader.name);
          this.readerAtrs.delete(reader.name);
        });
      });
      pcsc.on("error", (err: Error) => {
        this.initError = err.message;
      });
      // Give pcscd/OS smart card daemon brief moment to emit initial readers
      await new Promise((r) => setTimeout(r, 150));
      return true;
    } catch (err) {
      this.initError = formatNativeLoadDiagnosis(diagnoseNativeLoadFailure("@pokusew/pcsclite", err));
      return false;
    }
  }

  /** Close the PC/SC context: its native listener otherwise keeps the process alive after the agent stops. */
  async dispose(): Promise<void> {
    const ctx = this.pcscliteContext as { close?: () => void } | null;
    this.pcscliteContext = null;
    this.initialized = false; // a later discover re-initialises cleanly
    this.readers.clear();
    this.readerAtrs.clear();
    try {
      ctx?.close?.();
    } catch {
      /* already closed */
    }
  }

  async discoverDevices(): Promise<DeviceDescriptor[]> {
    const ok = await this.ensurePcscInitialized();
    if (!ok) return [];
    const list: DeviceDescriptor[] = [];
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

  async connectDevice(transportId: string): Promise<void> {
    await this.ensurePcscInitialized();
    if (!this.readers.has(transportId)) {
      throw new Error(`DEVICE_NOT_FOUND: PC/SC reader "${transportId}" is not attached.`);
    }
  }

  async disconnectDevice(_transportId: string): Promise<void> {
    // Card-level sessions are opened/closed per operation safely
  }

  async getDeviceCapabilities(_transportId: string): Promise<HardwareCapabilities> {
    return { ...PCSC_CAPABILITIES };
  }

  private async withCardSession<T>(
    transportId: string,
    fn: (
      transmit: (apdu: Buffer) => Promise<{ ok: boolean; swHex: string; data: Buffer }>
    ) => Promise<T>
  ): Promise<T> {
    this.cancelledTransports.delete(transportId);
    const reader = this.readers.get(transportId);
    if (!reader) {
      throw new Error(`DEVICE_DISCONNECTED: Reader "${transportId}" disconnected.`);
    }

    const protocol = await new Promise<number>((resolve, reject) => {
      reader.connect(
        {
          share_mode: reader.SCARD_SHARE_SHARED,
          preferred_protocol: reader.SCARD_PROTOCOL_T0 | reader.SCARD_PROTOCOL_T1,
        },
        (err, proto) => {
          if (err || proto === undefined) {
            reject(new Error(`CARD_NOT_PRESENT: ${err?.message ?? "No smart card on reader."}`));
          } else {
            resolve(proto);
          }
        }
      );
    });

    const transmit = (apdu: Buffer) =>
      new Promise<{ ok: boolean; swHex: string; data: Buffer }>((resolve, reject) => {
        if (this.cancelledTransports.has(transportId)) {
          reject(new Error("OPERATION_TIMEOUT: Operation cancelled by operator."));
          return;
        }
        reader.transmit(apdu, 256, protocol, (err, res) => {
          if (err || !res) {
            reject(new Error(`CARD_REMOVED: ${err?.message ?? "Card removed during APDU exchange."}`));
            return;
          }
          resolve(PcscApdu.checkApduSuccess(res));
        });
      });

    try {
      return await fn(transmit);
    } finally {
      await new Promise<void>((resolve) => {
        reader.disconnect(reader.SCARD_LEAVE_CARD, () => resolve());
      });
    }
  }

  async detectCardPresence(transportId: string): Promise<CardPresence> {
    const atr = this.readerAtrs.get(transportId) ?? null;
    if (!atr) {
      return { present: false, atrHex: null, uidHex: null };
    }
    try {
      const uidHex = await this.readCardUid(transportId);
      const prev = this.lastKnownUid.get(transportId) ?? null;
      if (uidHex) this.lastKnownUid.set(transportId, uidHex);
      return {
        present: true,
        atrHex: atr,
        uidHex,
        chipTechnology: "UNKNOWN",
        removedSinceLastOperation: prev !== null && uidHex !== prev,
      };
    } catch {
      return { present: false, atrHex: null, uidHex: null };
    }
  }

  async detectCardRemoval(
    transportId: string,
    previousUidHex?: string | null
  ): Promise<{ removed: boolean }> {
    const pres = await this.detectCardPresence(transportId);
    if (!pres.present) return { removed: true };
    if (previousUidHex && pres.uidHex && pres.uidHex !== previousUidHex) {
      return { removed: true };
    }
    return { removed: false };
  }

  async readCardUid(transportId: string): Promise<string | null> {
    return this.withCardSession(transportId, async (tx) => {
      const res = await tx(PcscApdu.getUid());
      if (!res.ok) return null;
      return bytesToHex(res.data).toUpperCase();
    });
  }

  async readNdef(transportId: string): Promise<ReadNdefOutput> {
    return this.withCardSession(transportId, async (tx) => {
      const uidRes = await tx(PcscApdu.getUid());
      const uidHex = uidRes.ok ? bytesToHex(uidRes.data).toUpperCase() : null;

      // Read Type 2 pages 2..5 (page 2 = static lock bytes, page 3 = Capability Container, pages 4..5 = start of TLV)
      const head = await tx(PcscApdu.readBinaryBlocks(2, 16));
      if (!head.ok || head.data.length < 8) {
        throw new Error(`NDEF_READ_FAILED: Could not read Type 2 header/CC (SW=${head.swHex}).`);
      }

      const page2 = head.data.subarray(0, 4);
      const cc = head.data.subarray(4, 8);
      const isFormatted = cc[0] === 0xe1 && (cc[1] & 0xf0) === 0x10;
      const userMemoryBytes = isFormatted ? cc[2] * 8 : null;
      const ccReadOnly = isFormatted && (cc[3] & 0x0f) === 0x0f;
      const staticLocked = (page2[2] & 0xf8) !== 0 || page2[3] !== 0;

      const chipTechnology: ChipTechnology =
        userMemoryBytes === 144
          ? "NTAG213"
          : userMemoryBytes === 504
            ? "NTAG215"
            : userMemoryBytes === 888
              ? "NTAG216"
              : userMemoryBytes === 48
                ? "MIFARE_ULTRALIGHT"
                : "UNKNOWN";

      // Available NDEF capacity (never total physical memory):
      // NTAG213 has 180B physical / 144B user / 137B available NDEF capacity (7B Type 2 TLV/overhead margin).
      const availableNdefCapacityBytes =
        userMemoryBytes === 144
          ? 137
          : userMemoryBytes === 504
            ? 492
            : userMemoryBytes === 888
              ? 868
              : userMemoryBytes !== null
                ? Math.max(0, userMemoryBytes - 7)
                : null;

      // For NTAG213/215/216, inspect dynamic lock + CFG0.AUTH0 pages per NXP NTAG21x datasheet §8.5
      let dynamicLocked = false;
      let isPasswordProtected = false;
      const ntagCfgPages =
        chipTechnology === "NTAG213"
          ? { dynLock: 40, cfg0: 41, lastUserPage: 39 }
          : chipTechnology === "NTAG215"
            ? { dynLock: 130, cfg0: 131, lastUserPage: 129 }
            : chipTechnology === "NTAG216"
              ? { dynLock: 226, cfg0: 227, lastUserPage: 225 }
              : null;

      if (ntagCfgPages) {
        const cfgBlock = await tx(PcscApdu.readBinaryBlocks(ntagCfgPages.dynLock, 12));
        if (cfgBlock.ok && cfgBlock.data.length >= 8) {
          const dynLockBytes = cfgBlock.data.subarray(0, 3);
          dynamicLocked = dynLockBytes[0] !== 0 || dynLockBytes[1] !== 0 || dynLockBytes[2] !== 0;
          const auth0 = cfgBlock.data[7]; // byte 3 of CFG0 page
          if (auth0 <= ntagCfgPages.lastUserPage) {
            isPasswordProtected = true;
          }
        }
      }

      const isLocked = ccReadOnly || staticLocked || dynamicLocked;

      // Read user pages starting at page 4
      const chunks: Buffer[] = [];
      const pagesToRead = Math.min(222, Math.ceil((userMemoryBytes ?? 144) / 4));
      for (let p = 0; p < pagesToRead; p += 4) {
        const len = Math.min(16, (pagesToRead - p) * 4);
        const block = await tx(PcscApdu.readBinaryBlocks(4 + p, len));
        if (!block.ok) break;
        chunks.push(block.data);
        if (block.data.includes(0xfe)) break;
      }

      const userMem = new Uint8Array(Buffer.concat(chunks));
      const primaryUri = extractPrimaryUriFromType2Memory(userMem);

      return {
        uidHex,
        chipTechnology,
        detectedCapacityBytes: availableNdefCapacityBytes,
        tagState: isLocked
          ? "LOCKED"
          : isPasswordProtected
            ? "PASSWORD_PROTECTED"
            : !isFormatted
              ? "UNFORMATTED"
              : primaryUri
                ? "ENCODED_CONFLICTING"
                : "FORMATTED_EMPTY",
        primaryUri,
        isLocked,
        isPasswordProtected,
      };
    });
  }

  async writeAndVerifyNdef(input: {
    transportId: string;
    expectedUrl: string;
    tlvBytes: Uint8Array;
    allowOverwrite?: boolean;
  }): Promise<WriteNdefOutput> {
    let writeIssued = false;
    try {
      // 1. Validate that the supplied TLV bytes actually decode to expectedUrl before touching hardware.
      const encodedPrimaryUri = extractPrimaryUriFromType2Memory(input.tlvBytes);
      if (!encodedPrimaryUri || encodedPrimaryUri !== input.expectedUrl) {
        return {
          writeCommandIssued: false,
          readbackVerified: false,
          chipTechnology: "UNKNOWN",
          detectedCapacityBytes: null,
          observedPrimaryUri: null,
          errorCode: "DESTINATION_INVALID",
          message: "Prepared NDEF URI payload failed pre-write encoding verification.",
        };
      }

      const existing = await this.readNdef(input.transportId);
      // 2. Lock check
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
      // 3. Password protection check
      if (existing.isPasswordProtected) {
        return {
          writeCommandIssued: false,
          readbackVerified: false,
          uidHex: existing.uidHex,
          chipTechnology: existing.chipTechnology,
          detectedCapacityBytes: existing.detectedCapacityBytes,
          observedPrimaryUri: existing.primaryUri,
          errorCode: "CARD_PASSWORD_PROTECTED",
          message: "Physical card is password-protected and cannot be written without authorization.",
        };
      }
      // 4. Writable / Type 2 Capability Container check
      if (existing.tagState === "UNFORMATTED") {
        return {
          writeCommandIssued: false,
          readbackVerified: false,
          uidHex: existing.uidHex,
          chipTechnology: existing.chipTechnology,
          detectedCapacityBytes: existing.detectedCapacityBytes,
          observedPrimaryUri: existing.primaryUri,
          errorCode: "CARD_UNSUPPORTED",
          message: "Physical card is not NDEF-formatted (invalid Capability Container).",
        };
      }
      // 5. Existing NDEF content check (protects cards with existing CeleYou URLs)
      if (
        existing.primaryUri &&
        !input.allowOverwrite &&
        existing.primaryUri !== input.expectedUrl
      ) {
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
      // 6. Actual available NDEF capacity check (never uses total physical memory)
      if (
        existing.detectedCapacityBytes !== null &&
        input.tlvBytes.length > existing.detectedCapacityBytes
      ) {
        return {
          writeCommandIssued: false,
          readbackVerified: false,
          uidHex: existing.uidHex,
          chipTechnology: existing.chipTechnology,
          detectedCapacityBytes: existing.detectedCapacityBytes,
          observedPrimaryUri: existing.primaryUri,
          errorCode: "CARD_MEMORY_INSUFFICIENT",
          message: `Required ${input.tlvBytes.length} bytes exceeds available NDEF capacity (${existing.detectedCapacityBytes} bytes).`,
        };
      }

      // Pad TLV to 4-byte Type 2 page boundary and write starting at page 4
      // (Never modifies lock bytes on page 2/40 or password/CFG pages 41/42.)
      const paddedLen = Math.ceil(input.tlvBytes.length / 4) * 4;
      const padded = new Uint8Array(paddedLen);
      padded.set(input.tlvBytes);

      await this.withCardSession(input.transportId, async (tx) => {
        for (let offset = 0; offset < padded.length; offset += 4) {
          const page = 4 + offset / 4;
          writeIssued = true;
          const res = await tx(
            PcscApdu.updateBinaryPage4Bytes(page, padded.slice(offset, offset + 4))
          );
          if (!res.ok) {
            throw new Error(`NDEF_WRITE_FAILED: Page ${page} write rejected (SW=${res.swHex}).`);
          }
        }
      });

      // 7. Mandatory physical readback + card identity consistency check
      const readback = await this.readNdef(input.transportId);
      if (existing.uidHex && readback.uidHex && existing.uidHex !== readback.uidHex) {
        return {
          writeCommandIssued: writeIssued,
          readbackVerified: false,
          uidHex: readback.uidHex,
          chipTechnology: readback.chipTechnology,
          detectedCapacityBytes: readback.detectedCapacityBytes,
          observedPrimaryUri: readback.primaryUri,
          errorCode: "CARD_REMOVED",
          message: "Card identity changed between pre-write inspection and readback verification.",
        };
      }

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
    } catch (err) {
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

  async formatCard(transportId: string): Promise<void> {
    await this.withCardSession(transportId, async (tx) => {
      const emptyTlv = new Uint8Array([0x03, 0x00, 0xfe, 0x00]);
      const res = await tx(PcscApdu.updateBinaryPage4Bytes(4, emptyTlv));
      if (!res.ok) {
        throw new Error(`NDEF_WRITE_FAILED: Format failed (SW=${res.swHex}).`);
      }
    });
  }

  async lockCard(): Promise<void> {
    throw new Error(
      "DEVICE_UNSUPPORTED: Permanent PC/SC lock requires verified chip-specific lock-byte verification."
    );
  }

  async cancelOperation(transportId: string): Promise<void> {
    this.cancelledTransports.add(transportId);
  }

  async resetDevice(transportId: string): Promise<void> {
    this.cancelledTransports.delete(transportId);
  }

  async getDiagnostics(): Promise<AdapterDiagnostics> {
    const ok = await this.ensurePcscInitialized();
    return {
      adapterType: "pcsc",
      adapterVersion: this.adapterVersion,
      transportAvailable: ok,
      runtimeMessage: ok
        ? `PC/SC daemon active; ${this.readers.size} reader(s) attached.`
        : this.initError ?? "PC/SC unavailable.",
      platform: os.platform(),
      arch: os.arch(),
      discoveredCount: this.readers.size,
      warnings: ok ? [] : [this.initError ?? "PC/SC driver not active"],
      driverRequirements: "macOS native CCID; Windows PC/SC smart card service; Linux pcscd",
      timestampIso: new Date().toISOString(),
    };
  }
}
