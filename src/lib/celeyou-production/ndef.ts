import { ProductionHubError, type ProductionErrorCode } from "./errors";
import { assertApprovedProductionNfcUrl } from "./url-validation";
import type { ChipTechnology } from "./types";

/**
 * NFC Forum RTD URI Identifier Codes (Section 3.2.2 of URI RTD spec).
 * Index matches the 1-byte prefix identifier in Well-Known Type "U".
 */
export const NDEF_URI_PREFIX_TABLE: readonly string[] = [
  "", // 0x00: No prepending
  "http://www.", // 0x01
  "https://www.", // 0x02
  "http://", // 0x03
  "https://", // 0x04
  "tel:", // 0x05
  "mailto:", // 0x06
  "ftp://anonymous:anonymous@", // 0x07
  "ftp://ftp.", // 0x08
  "ftps://", // 0x09
  "sftp://", // 0x0A
  "smb://", // 0x0B
  "nfs://", // 0x0C
  "ftp://", // 0x0D
  "dav://", // 0x0E
  "news:", // 0x0F
  "telnet://", // 0x10
  "imap:", // 0x11
  "rtsp://", // 0x12
  "urn:", // 0x13
  "pop:", // 0x14
  "sip:", // 0x15
  "sips:", // 0x16
  "tftp:", // 0x17
  "btspp://", // 0x18
  "btl2cap://", // 0x19
  "btgoep://", // 0x1A
  "tcpobex://", // 0x1B
  "irdaobex://", // 0x1C
  "file://", // 0x1D
  "urn:epc:id:", // 0x1E
  "urn:epc:tag:", // 0x1F
  "urn:epc:pat:", // 0x20
  "urn:epc:raw:", // 0x21
  "urn:epc:", // 0x22
  "urn:nfc:", // 0x23
];

/**
 * Standard physical NFC chip for CeleYou cards (verified via physical NFC Forum Type 2 inspection),
 * while retaining extensible support for NTAG215, NTAG216, and other verified NFC technologies.
 */
export const STANDARD_PRODUCTION_NFC_CHIP: ChipTechnology = "NTAG213";

export type ChipMemoryProfile = {
  chipTechnology: ChipTechnology;
  nfcForumType: "Type 2" | "Type 4" | "Type 5" | "Proprietary" | "Unknown";
  isoStandard: string;
  rfFrequencyMhz: number | null;
  atqaHex: string | null;
  sakHex: string | null;
  /** Total physical EEPROM bytes (NEVER use this as available NDEF capacity). */
  physicalMemoryBytes: number | null;
  /** User-writable data area bytes (e.g., pages 4..39 = 144 bytes on NTAG213). */
  userMemoryBytes: number | null;
  /**
   * Actual available NDEF capacity in bytes after Type 2 TLV / header overhead
   * (e.g., 137 bytes on NTAG213, matching NXP NTAG213 datasheet & NFC Tools).
   */
  availableNdefCapacityBytes: number | null;
  pageSizeBytes: number | null;
  totalPages: number | null;
  firstUserPage: number | null;
  lastUserPage: number | null;
  dynamicLockPage: number | null;
  cfg0Page: number | null;
  cfg1Page: number | null;
};

export const CHIP_MEMORY_PROFILES: Record<ChipTechnology, ChipMemoryProfile> = {
  NTAG213: {
    chipTechnology: "NTAG213",
    nfcForumType: "Type 2",
    isoStandard: "ISO/IEC 14443-3A",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0044",
    sakHex: "0x00",
    physicalMemoryBytes: 180,
    userMemoryBytes: 144,
    availableNdefCapacityBytes: 137,
    pageSizeBytes: 4,
    totalPages: 45,
    firstUserPage: 4,
    lastUserPage: 39,
    dynamicLockPage: 40,
    cfg0Page: 41,
    cfg1Page: 42,
  },
  NTAG215: {
    chipTechnology: "NTAG215",
    nfcForumType: "Type 2",
    isoStandard: "ISO/IEC 14443-3A",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0044",
    sakHex: "0x00",
    physicalMemoryBytes: 540,
    userMemoryBytes: 504,
    availableNdefCapacityBytes: 492,
    pageSizeBytes: 4,
    totalPages: 135,
    firstUserPage: 4,
    lastUserPage: 129,
    dynamicLockPage: 130,
    cfg0Page: 131,
    cfg1Page: 132,
  },
  NTAG216: {
    chipTechnology: "NTAG216",
    nfcForumType: "Type 2",
    isoStandard: "ISO/IEC 14443-3A",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0044",
    sakHex: "0x00",
    physicalMemoryBytes: 924,
    userMemoryBytes: 888,
    availableNdefCapacityBytes: 868,
    pageSizeBytes: 4,
    totalPages: 231,
    firstUserPage: 4,
    lastUserPage: 225,
    dynamicLockPage: 226,
    cfg0Page: 227,
    cfg1Page: 228,
  },
  MIFARE_ULTRALIGHT: {
    chipTechnology: "MIFARE_ULTRALIGHT",
    nfcForumType: "Type 2",
    isoStandard: "ISO/IEC 14443-3A",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0044",
    sakHex: "0x00",
    physicalMemoryBytes: 64,
    userMemoryBytes: 48,
    availableNdefCapacityBytes: 41,
    pageSizeBytes: 4,
    totalPages: 16,
    firstUserPage: 4,
    lastUserPage: 15,
    dynamicLockPage: null,
    cfg0Page: null,
    cfg1Page: null,
  },
  MIFARE_ULTRALIGHT_C: {
    chipTechnology: "MIFARE_ULTRALIGHT_C",
    nfcForumType: "Type 2",
    isoStandard: "ISO/IEC 14443-3A",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0044",
    sakHex: "0x00",
    physicalMemoryBytes: 192,
    userMemoryBytes: 144,
    availableNdefCapacityBytes: 137,
    pageSizeBytes: 4,
    totalPages: 48,
    firstUserPage: 4,
    lastUserPage: 39,
    dynamicLockPage: 40,
    cfg0Page: null,
    cfg1Page: null,
  },
  NFC_TYPE_4: {
    chipTechnology: "NFC_TYPE_4",
    nfcForumType: "Type 4",
    isoStandard: "ISO/IEC 14443-4",
    rfFrequencyMhz: 13.56,
    atqaHex: null,
    sakHex: null,
    physicalMemoryBytes: null,
    userMemoryBytes: 2048,
    availableNdefCapacityBytes: 2040,
    pageSizeBytes: null,
    totalPages: null,
    firstUserPage: null,
    lastUserPage: null,
    dynamicLockPage: null,
    cfg0Page: null,
    cfg1Page: null,
  },
  NFC_TYPE_5: {
    chipTechnology: "NFC_TYPE_5",
    nfcForumType: "Type 5",
    isoStandard: "ISO/IEC 15693",
    rfFrequencyMhz: 13.56,
    atqaHex: null,
    sakHex: null,
    physicalMemoryBytes: null,
    userMemoryBytes: 256,
    availableNdefCapacityBytes: 248,
    pageSizeBytes: 4,
    totalPages: null,
    firstUserPage: null,
    lastUserPage: null,
    dynamicLockPage: null,
    cfg0Page: null,
    cfg1Page: null,
  },
  MIFARE_CLASSIC_1K: {
    chipTechnology: "MIFARE_CLASSIC_1K",
    nfcForumType: "Proprietary",
    isoStandard: "ISO/IEC 14443-3A (Proprietary Crypto1)",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0004",
    sakHex: "0x08",
    physicalMemoryBytes: 1024,
    userMemoryBytes: null,
    availableNdefCapacityBytes: null,
    pageSizeBytes: null,
    totalPages: null,
    firstUserPage: null,
    lastUserPage: null,
    dynamicLockPage: null,
    cfg0Page: null,
    cfg1Page: null,
  },
  MIFARE_CLASSIC_4K: {
    chipTechnology: "MIFARE_CLASSIC_4K",
    nfcForumType: "Proprietary",
    isoStandard: "ISO/IEC 14443-3A (Proprietary Crypto1)",
    rfFrequencyMhz: 13.56,
    atqaHex: "0x0002",
    sakHex: "0x18",
    physicalMemoryBytes: 4096,
    userMemoryBytes: null,
    availableNdefCapacityBytes: null,
    pageSizeBytes: null,
    totalPages: null,
    firstUserPage: null,
    lastUserPage: null,
    dynamicLockPage: null,
    cfg0Page: null,
    cfg1Page: null,
  },
  UNKNOWN: {
    chipTechnology: "UNKNOWN",
    nfcForumType: "Unknown",
    isoStandard: "Unknown",
    rfFrequencyMhz: null,
    atqaHex: null,
    sakHex: null,
    physicalMemoryBytes: null,
    userMemoryBytes: null,
    availableNdefCapacityBytes: null,
    pageSizeBytes: null,
    totalPages: null,
    firstUserPage: null,
    lastUserPage: null,
    dynamicLockPage: null,
    cfg0Page: null,
    cfg1Page: null,
  },
};

export const CHIP_DEFAULT_USER_BYTES: Record<ChipTechnology, number | null> = {
  NTAG213: CHIP_MEMORY_PROFILES.NTAG213.availableNdefCapacityBytes,
  NTAG215: CHIP_MEMORY_PROFILES.NTAG215.availableNdefCapacityBytes,
  NTAG216: CHIP_MEMORY_PROFILES.NTAG216.availableNdefCapacityBytes,
  MIFARE_ULTRALIGHT: CHIP_MEMORY_PROFILES.MIFARE_ULTRALIGHT.availableNdefCapacityBytes,
  MIFARE_ULTRALIGHT_C: CHIP_MEMORY_PROFILES.MIFARE_ULTRALIGHT_C.availableNdefCapacityBytes,
  NFC_TYPE_4: CHIP_MEMORY_PROFILES.NFC_TYPE_4.availableNdefCapacityBytes,
  NFC_TYPE_5: CHIP_MEMORY_PROFILES.NFC_TYPE_5.availableNdefCapacityBytes,
  MIFARE_CLASSIC_1K: null,
  MIFARE_CLASSIC_4K: null,
  UNKNOWN: null,
};

/**
 * Inspects NTAG21x (NTAG213/215/216) lock and password-protection state from
 * Capability Container (page 3), static lock bytes (page 2 bytes 2..3),
 * dynamic lock bytes (e.g. page 40 bytes 0..2 on NTAG213), and CFG0.AUTH0 (e.g. page 41 byte 3).
 * Follows NXP NTAG213/215/216 Datasheet §8.5.
 */
export function evaluateNtag21xProtection(input: {
  chipTechnology: ChipTechnology;
  capabilityContainer?: Uint8Array | null;
  page2Bytes?: Uint8Array | null;
  dynamicLockPageBytes?: Uint8Array | null;
  cfg0PageBytes?: Uint8Array | null;
}): {
  isLocked: boolean;
  isPasswordProtected: boolean;
  isWritable: boolean;
  auth0Page: number | null;
  reasons: string[];
} {
  const profile = CHIP_MEMORY_PROFILES[input.chipTechnology];
  const reasons: string[] = [];
  let isLocked = false;
  let isPasswordProtected = false;
  let auth0Page: number | null = null;

  if (input.capabilityContainer && input.capabilityContainer.length >= 4) {
    const cc = parseType2CapabilityContainer(input.capabilityContainer);
    if (!cc.valid) {
      reasons.push("Capability Container (page 3) is not valid NFC Forum Type 2.");
    } else if (cc.isReadOnly) {
      isLocked = true;
      reasons.push("Capability Container write-access nibble is 0xF (read-only).");
    }
  }

  if (input.page2Bytes && input.page2Bytes.length >= 4) {
    const lock0 = input.page2Bytes[2];
    const lock1 = input.page2Bytes[3];
    // Bits 3..7 of lock0 lock pages 3..7; all 8 bits of lock1 lock pages 8..15.
    if ((lock0 & 0xf8) !== 0 || lock1 !== 0) {
      isLocked = true;
      reasons.push(
        `Static lock bits set on page 2 (0x${lock0.toString(16).padStart(2, "0")} 0x${lock1.toString(16).padStart(2, "0")}).`
      );
    }
  }

  if (input.dynamicLockPageBytes && input.dynamicLockPageBytes.length >= 3) {
    if (
      input.dynamicLockPageBytes[0] !== 0 ||
      input.dynamicLockPageBytes[1] !== 0 ||
      input.dynamicLockPageBytes[2] !== 0
    ) {
      isLocked = true;
      reasons.push("Dynamic lock bits are set in user memory.");
    }
  }

  if (input.cfg0PageBytes && input.cfg0PageBytes.length >= 4 && profile.lastUserPage !== null) {
    auth0Page = input.cfg0PageBytes[3];
    // AUTH0 defines the first page from which password verification is required.
    // On NTAG213 (lastUserPage=39 / 0x27), any AUTH0 <= 0x27 protects user memory.
    if (auth0Page <= profile.lastUserPage) {
      isPasswordProtected = true;
      reasons.push(
        `Password protection active (CFG0.AUTH0=0x${auth0Page.toString(16).padStart(2, "0")} <= user page 0x${profile.lastUserPage.toString(16).padStart(2, "0")}).`
      );
    }
  }

  const ccValid =
    !input.capabilityContainer ||
    parseType2CapabilityContainer(input.capabilityContainer).valid;
  const isWritable = ccValid && !isLocked && !isPasswordProtected;
  return { isLocked, isPasswordProtected, isWritable, auth0Page, reasons };
}

export type NdefRecordKind = "URI" | "TEXT" | "MIME" | "EXTERNAL" | "EMPTY" | "UNKNOWN";

export type NdefDecodedRecord = {
  tnf: number;
  typeName: string;
  kind: NdefRecordKind;
  idHex: string | null;
  payloadHex: string;
  uri: string | null;
  text: string | null;
  languageCode: string | null;
};

export type TagContentState =
  | "BLANK"
  | "FORMATTED_EMPTY"
  | "UNFORMATTED"
  | "ENCODED_MATCHING"
  | "ENCODED_CONFLICTING"
  | "READ_ONLY"
  | "LOCKED"
  | "PASSWORD_PROTECTED"
  | "UNSUPPORTED"
  | "INSUFFICIENT_MEMORY"
  | "DAMAGED";

export type Type2CapabilityContainer = {
  valid: boolean;
  magicByte: number;
  mappingVersion: number;
  userMemoryBytes: number;
  readAccess: number;
  writeAccess: number;
  isReadOnly: boolean;
};

export type TagInspectionReport = {
  chipTechnology: ChipTechnology;
  supportsNdef: boolean;
  isWritable: boolean;
  tagState: TagContentState;
  detectedCapacityBytes: number | null;
  requiredTlvBytes: number | null;
  capabilityContainer: Type2CapabilityContainer | null;
  decodedRecords: NdefDecodedRecord[];
  primaryUri: string | null;
  errorCode: ProductionErrorCode | null;
  diagnostics: string[];
};

const utf8Encoder = new TextEncoder();
const utf8Decoder = new TextDecoder("utf-8", { fatal: false });

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}

export function hexToBytes(hex: string): Uint8Array {
  const cleaned = hex.replace(/[\s:-]/g, "").toLowerCase();
  if (!cleaned) return new Uint8Array(0);
  if (cleaned.length % 2 !== 0 || !/^[0-9a-f]+$/.test(cleaned)) {
    throw new ProductionHubError("NDEF_READ_FAILED", "Invalid hexadecimal NDEF payload string.");
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function selectLongestUriPrefix(uri: string): { code: number; remainder: string } {
  let bestCode = 0;
  let bestLen = 0;
  for (let i = 1; i < NDEF_URI_PREFIX_TABLE.length; i++) {
    const prefix = NDEF_URI_PREFIX_TABLE[i];
    if (prefix && uri.startsWith(prefix) && prefix.length > bestLen) {
      bestCode = i;
      bestLen = prefix.length;
    }
  }
  return { code: bestCode, remainder: uri.slice(bestLen) };
}

/**
 * Encodes a single-record NDEF Message containing a Well-Known URI ("U") record.
 * By default, enforces CeleYou production destination safety (approved HTTPS /n/{token}).
 */
export function encodeNdefUriMessage(
  url: string,
  options?: { enforceProductionAllowlist?: boolean }
): Uint8Array {
  const enforceAllowlist = options?.enforceProductionAllowlist ?? true;
  let normalizedUrl: string;
  if (enforceAllowlist) {
    normalizedUrl = assertApprovedProductionNfcUrl(url);
  } else {
    let parsed: URL;
    try {
      parsed = new URL(url.trim());
    } catch {
      throw new ProductionHubError("DESTINATION_INVALID", "Destination URL is malformed.");
    }
    if (parsed.protocol !== "https:") {
      throw new ProductionHubError("DESTINATION_INVALID", "Only HTTPS URLs are permitted.");
    }
    normalizedUrl = parsed.toString();
  }

  const { code, remainder } = selectLongestUriPrefix(normalizedUrl);
  const remainderBytes = utf8Encoder.encode(remainder);
  const payload = new Uint8Array(1 + remainderBytes.length);
  payload[0] = code;
  payload.set(remainderBytes, 1);

  const isShortRecord = payload.length <= 255;
  // MB=1 (0x80), ME=1 (0x40), CF=0, SR=isShortRecord (0x10), IL=0, TNF=0x01 (Well-Known)
  const header = 0x80 | 0x40 | (isShortRecord ? 0x10 : 0) | 0x01;
  const typeLen = 1; // "U"

  if (isShortRecord) {
    const out = new Uint8Array(3 + typeLen + payload.length);
    out[0] = header;
    out[1] = typeLen;
    out[2] = payload.length;
    out[3] = 0x55; // 'U'
    out.set(payload, 4);
    return out;
  }

  const out = new Uint8Array(6 + typeLen + payload.length);
  out[0] = header;
  out[1] = typeLen;
  out[2] = (payload.length >>> 24) & 0xff;
  out[3] = (payload.length >>> 16) & 0xff;
  out[4] = (payload.length >>> 8) & 0xff;
  out[5] = payload.length & 0xff;
  out[6] = 0x55;
  out.set(payload, 7);
  return out;
}

/**
 * Wraps an NDEF Message inside NFC Forum Type 2 NDEF TLV (`0x03 <len> <ndef> 0xFE`).
 */
export function wrapNdefInType2Tlv(ndefMessage: Uint8Array): Uint8Array {
  if (ndefMessage.length < 255) {
    const out = new Uint8Array(2 + ndefMessage.length + 1);
    out[0] = 0x03; // NDEF Message TLV
    out[1] = ndefMessage.length;
    out.set(ndefMessage, 2);
    out[out.length - 1] = 0xfe; // Terminator TLV
    return out;
  }

  const out = new Uint8Array(4 + ndefMessage.length + 1);
  out[0] = 0x03;
  out[1] = 0xff;
  out[2] = (ndefMessage.length >>> 8) & 0xff;
  out[3] = ndefMessage.length & 0xff;
  out.set(ndefMessage, 4);
  out[out.length - 1] = 0xfe;
  return out;
}

export function extractNdefFromType2Tlv(memoryBytes: Uint8Array): {
  found: boolean;
  empty: boolean;
  ndefBytes: Uint8Array;
  corrupted: boolean;
} {
  let i = 0;
  while (i < memoryBytes.length) {
    const tag = memoryBytes[i];
    if (tag === 0x00) {
      // NULL TLV
      i += 1;
      continue;
    }
    if (tag === 0xfe) {
      // Terminator TLV before any NDEF TLV => formatted empty or end
      return { found: false, empty: true, ndefBytes: new Uint8Array(0), corrupted: false };
    }
    if (i + 1 >= memoryBytes.length) {
      return { found: false, empty: false, ndefBytes: new Uint8Array(0), corrupted: true };
    }

    let len = memoryBytes[i + 1];
    let headerLen = 2;
    if (len === 0xff) {
      if (i + 3 >= memoryBytes.length) {
        return { found: false, empty: false, ndefBytes: new Uint8Array(0), corrupted: true };
      }
      len = (memoryBytes[i + 2] << 8) | memoryBytes[i + 3];
      headerLen = 4;
    }

    const valueStart = i + headerLen;
    const valueEnd = valueStart + len;
    if (valueEnd > memoryBytes.length) {
      return { found: false, empty: false, ndefBytes: new Uint8Array(0), corrupted: true };
    }

    if (tag === 0x03) {
      if (len === 0) {
        return { found: true, empty: true, ndefBytes: new Uint8Array(0), corrupted: false };
      }
      return {
        found: true,
        empty: false,
        ndefBytes: memoryBytes.slice(valueStart, valueEnd),
        corrupted: false,
      };
    }

    // Lock Control (0x01), Memory Control (0x02), Proprietary (0xFD): skip safely
    i = valueEnd;
  }

  return { found: false, empty: true, ndefBytes: new Uint8Array(0), corrupted: false };
}

export function decodeNdefMessage(ndefBytes: Uint8Array): NdefDecodedRecord[] {
  if (ndefBytes.length === 0) return [];
  const records: NdefDecodedRecord[] = [];
  let offset = 0;
  let sawStart = false;

  while (offset < ndefBytes.length) {
    const flags = ndefBytes[offset++];
    const mb = (flags & 0x80) !== 0;
    const me = (flags & 0x40) !== 0;
    const cf = (flags & 0x20) !== 0;
    const sr = (flags & 0x10) !== 0;
    const il = (flags & 0x08) !== 0;
    const tnf = flags & 0x07;

    if (!sawStart && !mb) {
      throw new ProductionHubError("NDEF_READ_FAILED", "NDEF message missing Message Begin (MB) flag.");
    }
    sawStart = true;
    if (cf) {
      throw new ProductionHubError("NDEF_READ_FAILED", "Chunked NDEF records are not supported.");
    }
    if (offset >= ndefBytes.length) {
      throw new ProductionHubError("NDEF_READ_FAILED", "Truncated NDEF record header.");
    }

    const typeLength = ndefBytes[offset++];
    let payloadLength: number;
    if (sr) {
      if (offset >= ndefBytes.length) {
        throw new ProductionHubError("NDEF_READ_FAILED", "Truncated NDEF short record length.");
      }
      payloadLength = ndefBytes[offset++];
    } else {
      if (offset + 4 > ndefBytes.length) {
        throw new ProductionHubError("NDEF_READ_FAILED", "Truncated NDEF normal record length.");
      }
      payloadLength =
        ((ndefBytes[offset] << 24) >>> 0) +
        (ndefBytes[offset + 1] << 16) +
        (ndefBytes[offset + 2] << 8) +
        ndefBytes[offset + 3];
      offset += 4;
    }

    let idLength = 0;
    if (il) {
      if (offset >= ndefBytes.length) {
        throw new ProductionHubError("NDEF_READ_FAILED", "Truncated NDEF ID length.");
      }
      idLength = ndefBytes[offset++];
    }

    if (offset + typeLength + idLength + payloadLength > ndefBytes.length) {
      throw new ProductionHubError("NDEF_READ_FAILED", "NDEF record exceeds message boundaries.");
    }

    const typeBytes = ndefBytes.slice(offset, offset + typeLength);
    offset += typeLength;
    const idBytes = idLength > 0 ? ndefBytes.slice(offset, offset + idLength) : null;
    offset += idLength;
    const payload = ndefBytes.slice(offset, offset + payloadLength);
    offset += payloadLength;

    const typeName = utf8Decoder.decode(typeBytes);
    let kind: NdefRecordKind = "UNKNOWN";
    let uri: string | null = null;
    let text: string | null = null;
    let languageCode: string | null = null;

    if (tnf === 0x00) {
      kind = "EMPTY";
    } else if (tnf === 0x01 && typeName === "U") {
      kind = "URI";
      if (payload.length >= 1) {
        const prefixCode = payload[0];
        const prefix = NDEF_URI_PREFIX_TABLE[prefixCode] ?? "";
        uri = prefix + utf8Decoder.decode(payload.slice(1));
      }
    } else if (tnf === 0x01 && typeName === "T") {
      kind = "TEXT";
      if (payload.length >= 1) {
        const status = payload[0];
        const langLen = status & 0x3f;
        if (1 + langLen <= payload.length) {
          languageCode = utf8Decoder.decode(payload.slice(1, 1 + langLen));
          text = utf8Decoder.decode(payload.slice(1 + langLen));
        }
      }
    } else if (tnf === 0x02) {
      kind = "MIME";
    } else if (tnf === 0x04) {
      kind = "EXTERNAL";
    }

    records.push({
      tnf,
      typeName,
      kind,
      idHex: idBytes ? bytesToHex(idBytes) : null,
      payloadHex: bytesToHex(payload),
      uri,
      text,
      languageCode,
    });

    if (me) break;
  }

  return records;
}

export function parseType2CapabilityContainer(cc: Uint8Array): Type2CapabilityContainer {
  if (cc.length < 4) {
    return {
      valid: false,
      magicByte: 0,
      mappingVersion: 0,
      userMemoryBytes: 0,
      readAccess: 0xff,
      writeAccess: 0xff,
      isReadOnly: false,
    };
  }
  const magicByte = cc[0];
  const mappingVersion = cc[1];
  const userMemoryBytes = cc[2] * 8;
  const readAccess = (cc[3] >>> 4) & 0x0f;
  const writeAccess = cc[3] & 0x0f;
  const valid = magicByte === 0xe1 && (mappingVersion & 0xf0) === 0x10 && userMemoryBytes > 0;
  return {
    valid,
    magicByte,
    mappingVersion,
    userMemoryBytes,
    readAccess,
    writeAccess,
    isReadOnly: writeAccess === 0x0f,
  };
}

export function buildType2CapabilityContainer(userMemoryBytes: number): Uint8Array {
  const mlen = Math.max(1, Math.min(255, Math.floor(userMemoryBytes / 8)));
  return new Uint8Array([0xe1, 0x10, mlen, 0x00]);
}

export function formatType2BlankNdefTlv(userMemoryBytes: number): {
  cc: Uint8Array;
  tlv: Uint8Array;
} {
  return {
    cc: buildType2CapabilityContainer(userMemoryBytes),
    tlv: new Uint8Array([0x03, 0x00, 0xfe]),
  };
}

export function calculateNdefUriFootprint(
  url: string,
  options?: { enforceProductionAllowlist?: boolean }
) {
  const ndefMessage = encodeNdefUriMessage(url, options);
  const tlv = wrapNdefInType2Tlv(ndefMessage);
  return {
    ndefMessage,
    tlv,
    ndefBytes: ndefMessage.length,
    tlvBytes: tlv.length,
    ndefHex: bytesToHex(ndefMessage),
    tlvHex: bytesToHex(tlv),
  };
}

export function checkCapacityForChip(
  requiredBytes: number,
  chipTechnology: ChipTechnology,
  detectedCapacityBytes?: number | null
): {
  fits: boolean;
  usableBytes: number | null;
  remainingBytes: number | null;
} {
  const usable = detectedCapacityBytes ?? CHIP_DEFAULT_USER_BYTES[chipTechnology];
  if (usable == null) {
    return { fits: false, usableBytes: null, remainingBytes: null };
  }
  return {
    fits: requiredBytes <= usable,
    usableBytes: usable,
    remainingBytes: usable - requiredBytes,
  };
}

export function compareExpectedAndActualNdef(
  expectedUrl: string,
  actualRecords: NdefDecodedRecord[]
): {
  matched: boolean;
  actualPrimaryUri: string | null;
  expectedNormalizedUrl: string;
  mismatchReason: string | null;
} {
  const expectedNormalizedUrl = expectedUrl.trim();
  const uriRecords = actualRecords.filter((r) => r.kind === "URI" && typeof r.uri === "string");
  if (uriRecords.length === 0) {
    return {
      matched: false,
      actualPrimaryUri: null,
      expectedNormalizedUrl,
      mismatchReason: "No NDEF URI record was detected on the card.",
    };
  }
  const primary = uriRecords[0].uri!;
  if (uriRecords.length > 1) {
    return {
      matched: false,
      actualPrimaryUri: primary,
      expectedNormalizedUrl,
      mismatchReason: `Multiple NDEF URI records found (${uriRecords.length}); production standard allows exactly 1 clean destination record.`,
    };
  }
  if (primary !== expectedNormalizedUrl) {
    return {
      matched: false,
      actualPrimaryUri: primary,
      expectedNormalizedUrl,
      mismatchReason: `Readback URI "${primary}" does not match expected "${expectedNormalizedUrl}".`,
    };
  }
  return {
    matched: true,
    actualPrimaryUri: primary,
    expectedNormalizedUrl,
    mismatchReason: null,
  };
}

/**
 * Full tag & memory inspection report used before writing and during reconciliation.
 */
export function inspectTagState(input: {
  chipTechnology: ChipTechnology;
  capabilityContainerBytes?: Uint8Array | null;
  tlvMemoryBytes?: Uint8Array | null;
  ndefBytes?: Uint8Array | null;
  detectedCapacityBytes?: number | null;
  hardwareLocked?: boolean;
  passwordProtected?: boolean;
  expectedUrl?: string | null;
}): TagInspectionReport {
  const diagnostics: string[] = [];

  if (
    input.chipTechnology === "MIFARE_CLASSIC_1K" ||
    input.chipTechnology === "MIFARE_CLASSIC_4K" ||
    input.chipTechnology === "UNKNOWN"
  ) {
    diagnostics.push(
      `Chip technology ${input.chipTechnology} is not a standard smartphone-safe NDEF Type 2/4/5 target.`
    );
    return {
      chipTechnology: input.chipTechnology,
      supportsNdef: false,
      isWritable: false,
      tagState: "UNSUPPORTED",
      detectedCapacityBytes: input.detectedCapacityBytes ?? null,
      requiredTlvBytes: null,
      capabilityContainer: null,
      decodedRecords: [],
      primaryUri: null,
      errorCode: "CARD_UNSUPPORTED",
      diagnostics,
    };
  }

  const cc = input.capabilityContainerBytes
    ? parseType2CapabilityContainer(input.capabilityContainerBytes)
    : null;

  const detectedCapacityBytes =
    input.detectedCapacityBytes ??
    (cc?.valid ? cc.userMemoryBytes : CHIP_DEFAULT_USER_BYTES[input.chipTechnology]);

  let requiredTlvBytes: number | null = null;
  if (input.expectedUrl) {
    try {
      requiredTlvBytes = calculateNdefUriFootprint(input.expectedUrl).tlvBytes;
    } catch {
      diagnostics.push("Expected NFC destination URL is invalid for production encoding.");
    }
  }

  if (input.passwordProtected) {
    diagnostics.push("Tag requires password/authentication before reading or modifying user pages.");
    return {
      chipTechnology: input.chipTechnology,
      supportsNdef: true,
      isWritable: false,
      tagState: "PASSWORD_PROTECTED",
      detectedCapacityBytes,
      requiredTlvBytes,
      capabilityContainer: cc,
      decodedRecords: [],
      primaryUri: null,
      errorCode: "CARD_PASSWORD_PROTECTED",
      diagnostics,
    };
  }

  if (input.hardwareLocked || cc?.isReadOnly) {
    diagnostics.push("Capability container or lock bits prevent further writes.");
  }

  let ndefPayload = input.ndefBytes ?? null;
  let corrupted = false;
  let unformatted = cc !== null && !cc.valid;

  if (!ndefPayload && input.tlvMemoryBytes) {
    const allZero = input.tlvMemoryBytes.every((b) => b === 0x00);
    if (allZero && (!cc || !cc.valid)) {
      unformatted = true;
    } else {
      const extracted = extractNdefFromType2Tlv(input.tlvMemoryBytes);
      corrupted = extracted.corrupted;
      if (extracted.found && !extracted.empty) {
        ndefPayload = extracted.ndefBytes;
      } else if (extracted.empty) {
        ndefPayload = new Uint8Array(0);
      }
    }
  }

  let decodedRecords: NdefDecodedRecord[] = [];
  if (ndefPayload && ndefPayload.length > 0) {
    try {
      decodedRecords = decodeNdefMessage(ndefPayload);
    } catch (err) {
      corrupted = true;
      diagnostics.push(err instanceof Error ? err.message : "Failed to parse NDEF payload.");
    }
  }

  const primaryUri = decodedRecords.find((r) => r.uri)?.uri ?? null;

  if (corrupted) {
    return {
      chipTechnology: input.chipTechnology,
      supportsNdef: true,
      isWritable: false,
      tagState: "DAMAGED",
      detectedCapacityBytes,
      requiredTlvBytes,
      capabilityContainer: cc,
      decodedRecords,
      primaryUri,
      errorCode: "NDEF_READ_FAILED",
      diagnostics,
    };
  }

  const locked = Boolean(input.hardwareLocked || cc?.isReadOnly);

  if (locked) {
    return {
      chipTechnology: input.chipTechnology,
      supportsNdef: true,
      isWritable: false,
      tagState: cc?.isReadOnly ? "READ_ONLY" : "LOCKED",
      detectedCapacityBytes,
      requiredTlvBytes,
      capabilityContainer: cc,
      decodedRecords,
      primaryUri,
      errorCode: "CARD_LOCKED",
      diagnostics,
    };
  }

  if (
    requiredTlvBytes !== null &&
    detectedCapacityBytes !== null &&
    requiredTlvBytes > detectedCapacityBytes
  ) {
    diagnostics.push(
      `Required NDEF TLV (${requiredTlvBytes} bytes) exceeds usable chip capacity (${detectedCapacityBytes} bytes).`
    );
    return {
      chipTechnology: input.chipTechnology,
      supportsNdef: true,
      isWritable: false,
      tagState: "INSUFFICIENT_MEMORY",
      detectedCapacityBytes,
      requiredTlvBytes,
      capabilityContainer: cc,
      decodedRecords,
      primaryUri,
      errorCode: "CARD_MEMORY_INSUFFICIENT",
      diagnostics,
    };
  }

  let tagState: TagContentState;
  let errorCode: ProductionErrorCode | null = null;
  if (unformatted) {
    tagState = "UNFORMATTED";
  } else if (decodedRecords.length === 0) {
    tagState = cc?.valid ? "FORMATTED_EMPTY" : "BLANK";
  } else if (input.expectedUrl) {
    const cmp = compareExpectedAndActualNdef(input.expectedUrl, decodedRecords);
    if (cmp.matched) {
      tagState = "ENCODED_MATCHING";
    } else {
      tagState = "ENCODED_CONFLICTING";
      errorCode = "CARD_CONTENT_CONFLICT";
      if (cmp.mismatchReason) diagnostics.push(cmp.mismatchReason);
    }
  } else {
    tagState = "ENCODED_CONFLICTING";
  }

  return {
    chipTechnology: input.chipTechnology,
    supportsNdef: true,
    isWritable: true,
    tagState,
    detectedCapacityBytes,
    requiredTlvBytes,
    capabilityContainer: cc,
    decodedRecords,
    primaryUri,
    errorCode,
    diagnostics,
  };
}
