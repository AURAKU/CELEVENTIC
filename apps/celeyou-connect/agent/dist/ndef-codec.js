"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.bytesToHex = bytesToHex;
exports.hexToBytes = hexToBytes;
exports.encodeUriNdef = encodeUriNdef;
exports.wrapType2Tlv = wrapType2Tlv;
exports.extractPrimaryUriFromType2Memory = extractPrimaryUriFromType2Memory;
exports.decodePrimaryUriFromNdef = decodePrimaryUriFromNdef;
const URI_PREFIX_TABLE = [
    "",
    "http://www.",
    "https://www.",
    "http://",
    "https://",
    "tel:",
    "mailto:",
];
const enc = new TextEncoder();
const dec = new TextDecoder("utf-8", { fatal: false });
function bytesToHex(bytes) {
    return Array.from(bytes)
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("");
}
function hexToBytes(hex) {
    const clean = hex.replace(/[\s:-]/g, "").toLowerCase();
    if (!clean)
        return new Uint8Array(0);
    if (clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) {
        throw new Error("NDEF_READ_FAILED: Invalid hex bytes.");
    }
    const out = new Uint8Array(clean.length / 2);
    for (let i = 0; i < out.length; i++) {
        out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
    }
    return out;
}
function encodeUriNdef(url) {
    let code = 0;
    let bestLen = 0;
    for (let i = 1; i < URI_PREFIX_TABLE.length; i++) {
        const p = URI_PREFIX_TABLE[i];
        if (p && url.startsWith(p) && p.length > bestLen) {
            code = i;
            bestLen = p.length;
        }
    }
    const rem = enc.encode(url.slice(bestLen));
    const payload = new Uint8Array(1 + rem.length);
    payload[0] = code;
    payload.set(rem, 1);
    const sr = payload.length <= 255;
    const hdr = 0x80 | 0x40 | (sr ? 0x10 : 0) | 0x01;
    if (sr) {
        const out = new Uint8Array(4 + payload.length);
        out[0] = hdr;
        out[1] = 1;
        out[2] = payload.length;
        out[3] = 0x55;
        out.set(payload, 4);
        return out;
    }
    const out = new Uint8Array(7 + payload.length);
    out[0] = hdr;
    out[1] = 1;
    out[2] = (payload.length >>> 24) & 0xff;
    out[3] = (payload.length >>> 16) & 0xff;
    out[4] = (payload.length >>> 8) & 0xff;
    out[5] = payload.length & 0xff;
    out[6] = 0x55;
    out.set(payload, 7);
    return out;
}
function wrapType2Tlv(ndef) {
    if (ndef.length < 255) {
        const out = new Uint8Array(2 + ndef.length + 1);
        out[0] = 0x03;
        out[1] = ndef.length;
        out.set(ndef, 2);
        out[out.length - 1] = 0xfe;
        return out;
    }
    const out = new Uint8Array(4 + ndef.length + 1);
    out[0] = 0x03;
    out[1] = 0xff;
    out[2] = (ndef.length >>> 8) & 0xff;
    out[3] = ndef.length & 0xff;
    out.set(ndef, 4);
    out[out.length - 1] = 0xfe;
    return out;
}
function extractPrimaryUriFromType2Memory(mem) {
    let i = 0;
    while (i < mem.length) {
        const tag = mem[i];
        if (tag === 0x00) {
            i += 1;
            continue;
        }
        if (tag === 0xfe)
            return null;
        if (i + 1 >= mem.length)
            return null;
        let len = mem[i + 1];
        let hdr = 2;
        if (len === 0xff) {
            if (i + 3 >= mem.length)
                return null;
            len = (mem[i + 2] << 8) | mem[i + 3];
            hdr = 4;
        }
        const start = i + hdr;
        const end = start + len;
        if (end > mem.length)
            return null;
        if (tag === 0x03 && len > 0) {
            const ndef = mem.slice(start, end);
            return decodePrimaryUriFromNdef(ndef);
        }
        i = end;
    }
    return null;
}
function decodePrimaryUriFromNdef(ndef) {
    if (ndef.length < 4)
        return null;
    const flags = ndef[0];
    const sr = (flags & 0x10) !== 0;
    const il = (flags & 0x08) !== 0;
    const tnf = flags & 0x07;
    const typeLen = ndef[1];
    let idx = 2;
    let payloadLen = 0;
    if (sr) {
        payloadLen = ndef[idx++];
    }
    else {
        if (idx + 4 > ndef.length)
            return null;
        payloadLen =
            ((ndef[idx] << 24) >>> 0) + (ndef[idx + 1] << 16) + (ndef[idx + 2] << 8) + ndef[idx + 3];
        idx += 4;
    }
    const idLen = il ? ndef[idx++] : 0;
    if (idx + typeLen + idLen + payloadLen > ndef.length)
        return null;
    const typeStr = dec.decode(ndef.slice(idx, idx + typeLen));
    const payload = ndef.slice(idx + typeLen + idLen, idx + typeLen + idLen + payloadLen);
    if (tnf === 0x01 && typeStr === "U" && payload.length >= 1) {
        const prefix = URI_PREFIX_TABLE[payload[0]] ?? "";
        return prefix + dec.decode(payload.slice(1));
    }
    return null;
}
