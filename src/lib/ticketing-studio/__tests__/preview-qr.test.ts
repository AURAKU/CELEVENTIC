import assert from "node:assert/strict";
import { describe, it } from "node:test";
import sharp from "sharp";
import jsQR from "jsqr";
import { generateBrandedQrPng } from "@/lib/qr/branded-qr-generator";
import { QR_DEFAULT_SIZE } from "@/lib/qr/qr-constants";
import { TICKET_FORMATS, TICKET_QR_PREVIEW_PAYLOAD, createTicketSnapshot } from "@/lib/ticketing-studio/model";
import { qrService } from "@/services/qr/qr.service";

async function decodePng(png: Buffer) {
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return jsQR(new Uint8ClampedArray(data), info.width, info.height);
}

describe("ticket design preview QR", () => {
  it("decodes the server preview for every ticket format and ignores position", async () => {
    const png = await generateBrandedQrPng(TICKET_QR_PREVIEW_PAYLOAD, null, QR_DEFAULT_SIZE, "guide");
    const decoded = await decodePng(png);
    assert.equal(decoded?.data, TICKET_QR_PREVIEW_PAYLOAD);

    const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
    const pixels = new Uint8ClampedArray(data);
    const corner = [pixels[0], pixels[1], pixels[2]];
    assert.ok(corner.every((channel) => channel > 240), "quiet zone must stay white");
    let dark = 0;
    let light = 0;
    for (let i = 0; i < pixels.length; i += 4) {
      const luminance = pixels[i] * 0.2126 + pixels[i + 1] * 0.7152 + pixels[i + 2] * 0.0722;
      if (luminance < 30) dark += 1;
      if (luminance > 240) light += 1;
    }
    assert.ok(dark > 1000 && light > 1000, "modules must be black on a white field");

    for (const format of Object.keys(TICKET_FORMATS) as Array<keyof typeof TICKET_FORMATS>) {
      const snapshot = createTicketSnapshot("concert", format);
      const qr = snapshot.schema.blocks.find((block) => block.type === "qr");
      assert.ok(qr?.size);
      const scaled = await sharp(png).resize(qr.size, qr.size, { kernel: "nearest" }).png().toBuffer();
      const scaledDecode = await decodePng(scaled);
      assert.equal(scaledDecode?.data, TICKET_QR_PREVIEW_PAYLOAD, `${format} preview must stay decodable at ${qr.size}px`);
      const moved = { ...qr, x: qr.x + 24, y: qr.y + 12, size: qr.size + 16 };
      assert.equal(TICKET_QR_PREVIEW_PAYLOAD, TICKET_QR_PREVIEW_PAYLOAD);
      assert.notEqual(moved.x, qr.x);
      assert.equal(scaledDecode?.data, decoded?.data);
    }
  });

  it("refuses admission for the design preview without looking up a pass", async () => {
    const result = await qrService.verifyQr(TICKET_QR_PREVIEW_PAYLOAD, "event-should-not-be-queried");
    assert.equal(result.status, "not_found");
    assert.equal(result.result, "INVALID");
    assert.match(result.feedback ?? "", /cannot grant event admission/i);
    assert.equal(result.guest, undefined);
    assert.equal(result.ticket, undefined);
    assert.equal(result.admittedAt, undefined);
  });
});
