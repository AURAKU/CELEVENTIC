import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import { QR_EDGE_INSET, QR_MIN_SIZE, TICKET_FORMATS, type TicketFormat } from "@/lib/ticketing-studio/model";
import { FESTIVAL_TEMPLATES, festivalBlocks, festivalContrastSurface } from "@/lib/ticketing-studio/catalog/festival";

const FORMATS = Object.keys(TICKET_FORMATS) as TicketFormat[];
const LOCKED = ["{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}", "{{qr_credential}}"];
const IDS = [
  "festival-solstice-field",
  "festival-lantern-mile",
  "festival-main-stage",
  "festival-carnival-gate",
  "festival-afterglow",
];

function box(block: TemplateBlock) {
  if (block.type === "qr") {
    const size = block.size ?? QR_MIN_SIZE;
    return { x: block.x, y: block.y, w: size, h: size };
  }
  const width = block.width ?? 80;
  const height = block.type === "text" ? (block.fontSize ?? 14) * 1.2 : (block.height ?? 24);
  const x = block.align === "center" ? block.x - width / 2 : block.align === "right" ? block.x - width : block.x;
  return { x, y: block.y, w: width, h: height };
}

function overlaps(a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

describe("festival ticket layouts", () => {
  it("publishes five versioned festival templates without catalog registration", () => {
    assert.deepEqual(FESTIVAL_TEMPLATES.map((template) => template.id), IDS);
    assert.equal(festivalBlocks("festival-unknown", "portrait", TICKET_FORMATS.portrait), null);
    for (const template of FESTIVAL_TEMPLATES) {
      assert.equal(template.version, 1);
      assert.equal(template.collectionId, "festival");
      assert.equal(template.category, "Festival");
      assert.equal(template.publication, "published");
      assert.equal(template.accessibility.minBodyPx, 12);
      assert.equal(template.accessibility.contrast, "light-on-dark");
      assert.deepEqual(template.formats, ["portrait", "landscape", "compact"]);
      assert.equal(template.marketplace.eligible, true);
      assert.equal(template.marketplace.payments, "not-in-this-phase");
    }
  });

  it("builds five distinct protected layouts in every format", () => {
    for (const format of FORMATS) {
      const canvas = TICKET_FORMATS[format];
      const signatures = new Set<string>();
      const geometry = new Set<string>();
      for (const template of FESTIVAL_TEMPLATES) {
        const blocks = festivalBlocks(template.id, format, canvas);
        assert.ok(blocks, `${template.id} ${format} missing layout`);
        assert.equal(blocks.length <= 80, true);
        assert.equal(new Set(blocks.map((block) => block.id)).size, blocks.length, `${template.id} ${format} duplicate ids`);
        const variables = blocks.map((block) => block.variable).filter(Boolean);
        for (const variable of LOCKED) {
          assert.ok(variables.includes(variable), `${template.id} ${format} missing ${variable}`);
          assert.equal(blocks.find((block) => block.variable === variable)?.locked, true, `${template.id} ${format} ${variable} unlocked`);
        }
        const qr = blocks.find((block) => block.type === "qr");
        assert.ok(qr);
        assert.equal(qr.locked, true);
        assert.equal(qr.variable, "{{qr_credential}}");
        assert.equal(qr.content, undefined);
        const qrBox = box(qr);
        assert.ok((qr.size ?? 0) >= QR_MIN_SIZE);
        assert.ok(qrBox.x >= QR_EDGE_INSET && qrBox.y >= QR_EDGE_INSET);
        assert.ok(qrBox.x + qrBox.w <= canvas.width - QR_EDGE_INSET);
        assert.ok(qrBox.y + qrBox.h <= canvas.height - QR_EDGE_INSET);
        const plate = blocks.find((block) => block.key === "plate");
        assert.ok(plate);
        assert.equal(plate.color, "#ffffff");
        const plateBox = box(plate);
        assert.ok(plateBox.x <= qrBox.x - 8 && plateBox.y <= qrBox.y - 8, `${template.id} ${format} plate padding`);
        assert.ok(plateBox.x + plateBox.w >= qrBox.x + qrBox.w + 8 && plateBox.y + plateBox.h >= qrBox.y + qrBox.h + 8);
        for (const block of blocks) {
          if (!["text", "image", "logo"].includes(block.type)) continue;
          const region = box(block);
          assert.equal(overlaps(region, { ...qrBox, x: qrBox.x - 8, y: qrBox.y - 8, w: qrBox.w + 16, h: qrBox.h + 16 }), false, `${template.id} ${format} ${block.key} overlaps the QR`);
          assert.ok(region.x >= -1, `${template.id} ${format} ${block.key} leaves the left edge`);
          assert.ok(region.y >= -1, `${template.id} ${format} ${block.key} leaves the top edge`);
          assert.ok(region.x + region.w <= canvas.width + 1, `${template.id} ${format} ${block.key} leaves the right edge`);
          assert.ok(region.y + region.h <= canvas.height + 1, `${template.id} ${format} ${block.key} leaves the bottom edge`);
          if (block.type === "text") {
            const surface = festivalContrastSurface(template.id, format, block.key) ?? template.contrast.find((item) => item.blockKey === block.key)?.surface;
            assert.ok(surface, `${template.id} ${format} ${block.key} has no contrast surface`);
            assert.ok((contrastRatio(block.color ?? "#000000", surface) ?? 0) >= 4.5, `${template.id} ${format} ${block.key} contrast`);
            assert.ok((block.fontSize ?? 0) >= template.accessibility.minBodyPx, `${template.id} ${format} ${block.key} body size`);
          }
        }
        const artwork = blocks.find((block) => block.key === "artwork");
        const sponsor = blocks.find((block) => block.key === "sponsor");
        assert.ok(artwork && (artwork.width ?? 0) >= 90 && (artwork.height ?? 0) >= 40);
        assert.equal(artwork.type, "image");
        assert.equal(sponsor?.type, "logo");
        const decor = blocks.filter((block) => block.type === "frame" || block.type === "pattern_overlay").map((block) => block.key).sort().join(",");
        signatures.add(`${template.style}:${decor}`);
        geometry.add([template.id, artwork.x, artwork.y, artwork.width, artwork.height, qr.x, qr.y, blocks.find((block) => block.key === "title")?.x].join(":"));
        const encoded = JSON.stringify(blocks);
        assert.equal(encoded.includes("\"price\""), false);
        assert.equal(encoded.includes("admissionToken"), false);
      }
      assert.equal(signatures.size, FESTIVAL_TEMPLATES.length, `${format} layouts are not distinct: ${[...signatures].join(" | ")}`);
      assert.equal(geometry.size, FESTIVAL_TEMPLATES.length, `${format} layouts share one geometry`);
    }
  });
});
