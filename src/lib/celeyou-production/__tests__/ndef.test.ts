import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildType2CapabilityContainer,
  calculateNdefUriFootprint,
  checkCapacityForChip,
  compareExpectedAndActualNdef,
  decodeNdefMessage,
  encodeNdefUriMessage,
  extractNdefFromType2Tlv,
  formatType2BlankNdefTlv,
  inspectTagState,
  wrapNdefInType2Tlv,
} from "../ndef";

describe("Phase 2: Standard NFC Forum NDEF Encoding & Inspection Engine", () => {
  it("encodes permanent CeleYou /n/{token} URI with https://www. prefix compression (0x02) and round-trips cleanly", () => {
    const url = "https://www.celeventic.com/n/cyr9k82n7x3p4m2a9q6v";
    const ndef = encodeNdefUriMessage(url);

    // Header: MB=1, ME=1, SR=1, TNF=0x01 => 0xD1; Type Len=1; Type='U' (0x55); Prefix=0x02
    assert.equal(ndef[0], 0xd1);
    assert.equal(ndef[1], 0x01);
    assert.equal(ndef[3], 0x55);
    assert.equal(ndef[4], 0x02);

    const tlv = wrapNdefInType2Tlv(ndef);
    assert.equal(tlv[0], 0x03);
    assert.equal(tlv[tlv.length - 1], 0xfe);

    const extracted = extractNdefFromType2Tlv(tlv);
    assert.equal(extracted.found, true);
    assert.equal(extracted.corrupted, false);

    const decoded = decodeNdefMessage(extracted.ndefBytes);
    assert.equal(decoded.length, 1);
    assert.equal(decoded[0].kind, "URI");
    assert.equal(decoded[0].uri, url);

    const cmp = compareExpectedAndActualNdef(url, decoded);
    assert.equal(cmp.matched, true);
  });

  it("rejects non-strict substring/prefix URL matches during readback verification", () => {
    const expected = "https://www.celeventic.com/n/tokenalpha123456";
    const decoded = decodeNdefMessage(
      encodeNdefUriMessage("https://www.celeventic.com/n/tokenalpha1234567")
    );
    const cmp = compareExpectedAndActualNdef(expected, decoded);
    assert.equal(cmp.matched, false);
    assert.match(cmp.mismatchReason ?? "", /does not match/i);
  });

  it("blocks malicious, non-HTTPS, and non-/n/ destinations from entering NDEF encoder", () => {
    assert.throws(() => encodeNdefUriMessage("http://www.celeventic.com/n/abc12345"));
    assert.throws(() => encodeNdefUriMessage("https://evil.example/n/abc12345"));
    assert.throws(() => encodeNdefUriMessage("https://www.celeventic.com/n/abc12345?next=https://evil.com"));
  });

  it("validates capacity against real chip byte limits (MIFARE Ultralight 48B vs NTAG213 144B)", () => {
    const url = "https://www.celeventic.com/n/cly_long_production_token_9876543210";
    const footprint = calculateNdefUriFootprint(url);
    assert.ok(footprint.tlvBytes > 48);
    assert.ok(footprint.tlvBytes < 144);

    assert.equal(checkCapacityForChip(footprint.tlvBytes, "MIFARE_ULTRALIGHT").fits, false);
    assert.equal(checkCapacityForChip(footprint.tlvBytes, "NTAG213").fits, true);
    assert.equal(checkCapacityForChip(footprint.tlvBytes, "MIFARE_CLASSIC_1K").usableBytes, null);
  });

  it("distinguishes blank, formatted, matching, conflicting, locked, password-protected, unsupported & damaged tags", () => {
    const expectedUrl = "https://www.celeventic.com/n/validprodtoken001";
    const cc = buildType2CapabilityContainer(144);
    const blank = formatType2BlankNdefTlv(144);

    const formatted = inspectTagState({
      chipTechnology: "NTAG213",
      capabilityContainerBytes: blank.cc,
      tlvMemoryBytes: blank.tlv,
      expectedUrl,
    });
    assert.equal(formatted.tagState, "FORMATTED_EMPTY");
    assert.equal(formatted.isWritable, true);

    const unformatted = inspectTagState({
      chipTechnology: "NTAG213",
      capabilityContainerBytes: new Uint8Array([0x00, 0x00, 0x00, 0x00]),
      tlvMemoryBytes: new Uint8Array(16),
      expectedUrl,
    });
    assert.equal(unformatted.tagState, "UNFORMATTED");

    const matchingTlv = wrapNdefInType2Tlv(encodeNdefUriMessage(expectedUrl));
    const matching = inspectTagState({
      chipTechnology: "NTAG213",
      capabilityContainerBytes: cc,
      tlvMemoryBytes: matchingTlv,
      expectedUrl,
    });
    assert.equal(matching.tagState, "ENCODED_MATCHING");

    const conflictTlv = wrapNdefInType2Tlv(
      encodeNdefUriMessage("https://www.celeventic.com/n/differenttoken999")
    );
    const conflict = inspectTagState({
      chipTechnology: "NTAG213",
      capabilityContainerBytes: cc,
      tlvMemoryBytes: conflictTlv,
      expectedUrl,
    });
    assert.equal(conflict.tagState, "ENCODED_CONFLICTING");
    assert.equal(conflict.errorCode, "CARD_CONTENT_CONFLICT");

    const readOnlyCc = new Uint8Array([0xe1, 0x10, 0x12, 0x0f]);
    const locked = inspectTagState({
      chipTechnology: "NTAG213",
      capabilityContainerBytes: readOnlyCc,
      tlvMemoryBytes: matchingTlv,
      expectedUrl,
    });
    assert.equal(locked.tagState, "READ_ONLY");
    assert.equal(locked.isWritable, false);
    assert.equal(locked.errorCode, "CARD_LOCKED");

    const pwd = inspectTagState({
      chipTechnology: "NTAG213",
      passwordProtected: true,
      expectedUrl,
    });
    assert.equal(pwd.tagState, "PASSWORD_PROTECTED");
    assert.equal(pwd.errorCode, "CARD_PASSWORD_PROTECTED");

    const unsupported = inspectTagState({
      chipTechnology: "MIFARE_CLASSIC_1K",
      expectedUrl,
    });
    assert.equal(unsupported.tagState, "UNSUPPORTED");
    assert.equal(unsupported.supportsNdef, false);
    assert.equal(unsupported.errorCode, "CARD_UNSUPPORTED");

    const damaged = inspectTagState({
      chipTechnology: "NTAG213",
      capabilityContainerBytes: cc,
      tlvMemoryBytes: new Uint8Array([0x03, 0x50, 0xd1, 0x01]), // truncated TLV length 0x50
      expectedUrl,
    });
    assert.equal(damaged.tagState, "DAMAGED");
    assert.equal(damaged.errorCode, "NDEF_READ_FAILED");
  });
});
