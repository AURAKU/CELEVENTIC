import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { validatePrivateMediaUpload } from "../private-media";

function pngBytes(): Uint8Array {
  return Uint8Array.from([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01, 0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41, 0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
    0x00, 0x00, 0x03, 0x00, 0x01, 0x00, 0x05, 0xfe, 0xd4, 0xef, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45,
    0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
  ]);
}

describe("CeleMe private media security gates", () => {
  it("rejects MIME spoofing (exe bytes declared as image/png)", () => {
    const bytes = Uint8Array.from([0x4d, 0x5a, 0x90, 0x00, 0x03, 0x00, 0x00, 0x00]);
    const result = validatePrivateMediaUpload({
      declaredMime: "image/png",
      bytes,
    });
    assert.equal(result.ok, false);
  });

  it("accepts genuine PNG with matching declaration", () => {
    const result = validatePrivateMediaUpload({
      declaredMime: "image/png",
      bytes: pngBytes(),
    });
    assert.equal(result.ok, true);
    if (result.ok) assert.equal(result.canonicalMime, "image/png");
  });

  it("rejects empty uploads", () => {
    const result = validatePrivateMediaUpload({
      declaredMime: "application/pdf",
      bytes: new Uint8Array(),
    });
    assert.equal(result.ok, false);
  });

  it("rejects unsupported declared types", () => {
    const result = validatePrivateMediaUpload({
      declaredMime: "application/x-msdownload",
      bytes: pngBytes(),
    });
    assert.equal(result.ok, false);
  });
});
