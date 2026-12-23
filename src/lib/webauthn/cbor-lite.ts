/** Minimal CBOR encoder for WebAuthn test authenticators. */

function encodeLength(major: number, length: number): Buffer {
  if (length < 24) return Buffer.from([(major << 5) | length]);
  if (length < 256) return Buffer.from([(major << 5) | 24, length]);
  if (length < 65536) {
    const out = Buffer.alloc(3);
    out[0] = (major << 5) | 25;
    out.writeUInt16BE(length, 1);
    return out;
  }
  const out = Buffer.alloc(5);
  out[0] = (major << 5) | 26;
  out.writeUInt32BE(length, 1);
  return out;
}

export function cborEncode(value: unknown): Buffer {
  if (typeof value === "number" && Number.isInteger(value)) {
    if (value >= 0) return encodeLength(0, value);
    return encodeLength(1, -1 - value);
  }
  if (typeof value === "string") {
    const bytes = Buffer.from(value, "utf8");
    return Buffer.concat([encodeLength(3, bytes.length), bytes]);
  }
  if (Buffer.isBuffer(value) || value instanceof Uint8Array) {
    const bytes = Buffer.from(value);
    return Buffer.concat([encodeLength(2, bytes.length), bytes]);
  }
  if (Array.isArray(value)) {
    return Buffer.concat([encodeLength(4, value.length), ...value.map((item) => cborEncode(item))]);
  }
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>);
    const parts = [encodeLength(5, entries.length)];
    for (const [key, item] of entries) {
      const numeric = Number(key);
      parts.push(Number.isInteger(numeric) && String(numeric) === key ? cborEncode(numeric) : cborEncode(key));
      parts.push(cborEncode(item));
    }
    return Buffer.concat(parts);
  }
  throw new Error("Unsupported CBOR value.");
}
