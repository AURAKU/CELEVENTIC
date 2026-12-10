import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import { QR_EDGE_INSET, QR_MIN_SIZE, TICKET_FORMATS, type TicketFormat } from "@/lib/ticketing-studio/model";
import { SUMMIT_TEMPLATES, summitBlocks, summitContrastSurface, summitModule } from "@/lib/ticketing-studio/catalog/summit";

const FORMATS = Object.keys(TICKET_FORMATS) as TicketFormat[];
const LOCKED = ["{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}", "{{qr_credential}}"];
const IDS = ["summit-keynote", "summit-delegate", "summit-plenary", "summit-breakout", "summit-closing-session"];

const DECOR: Record<string, string[]> = {
  "summit-keynote": ["spotlight", "lectern", "stage-lip"],
  "summit-delegate": ["lanyard", "punch", "clip", "spine", "window"],
  "summit-plenary": ["entablature", "column-left", "column-right", "agenda-rule", "plinth"],
  "summit-breakout": ["plaque", "corridor", "doorframe"],
  "summit-closing-session": ["ribbon", "toast", "evening-line", "closing-bar"],
};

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

describe("summit ticket layouts", () => {
  it("exports the Celeventic Summit module without catalog registration", () => {
    assert.equal(summitModule.collectionId, "summit");
    assert.equal(summitModule.templates, SUMMIT_TEMPLATES);
    assert.equal(summitModule.blocks, summitBlocks);
    assert.equal(summitModule.contrastSurface, summitContrastSurface);
    assert.deepEqual(SUMMIT_TEMPLATES.map((template) => template.id), IDS);
    assert.equal(new Set(SUMMIT_TEMPLATES.map((template) => template.style)).size, IDS.length);
    assert.equal(summitBlocks("summit-unlisted", "portrait", TICKET_FORMATS.portrait), null);
    for (const template of SUMMIT_TEMPLATES) {
      assert.equal(template.version, 1);
      assert.equal(template.collectionId, "summit");
      assert.equal(template.category, "Conference");
      assert.equal(template.publication, "published");
      assert.equal(template.accessibility.minBodyPx, 12);
      assert.deepEqual(template.formats, ["portrait", "landscape", "compact"]);
      assert.equal(template.marketplace.eligible, true);
      assert.equal(template.marketplace.payments, "not-in-this-phase");
      assert.ok(summitBlocks(template.id, "portrait", TICKET_FORMATS.portrait)?.length);
    }
  });

  it("builds five distinct protected layouts from summitBlocks", () => {
    for (const format of FORMATS) {
      const canvas = TICKET_FORMATS[format];
      const signatures = new Set<string>();
      const geometry = new Set<string>();
      for (const template of SUMMIT_TEMPLATES) {
        const blocks = summitBlocks(template.id, format, canvas);
        assert.ok(blocks, `${template.id} ${format} missing layout`);
        assert.ok(blocks.length > 0 && blocks.length <= 80, `${template.id} ${format} block count`);
        assert.equal(new Set(blocks.map((block) => block.id)).size, blocks.length, `${template.id} ${format} duplicate ids`);
        assert.equal(new Set(blocks.map((block) => block.key)).size, blocks.length, `${template.id} ${format} duplicate keys`);
        const variables = blocks.map((block) => block.variable).filter(Boolean);
        for (const variable of LOCKED) {
          assert.ok(variables.includes(variable), `${template.id} ${format} missing ${variable}`);
          assert.equal(blocks.find((block) => block.variable === variable)?.locked, true, `${template.id} ${format} ${variable} unlocked`);
        }
        for (const block of blocks) {
          assert.equal(/price|admissionToken/i.test(block.key), false, `${template.id} ${block.key}`);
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
        const quiet = { x: qrBox.x - 8, y: qrBox.y - 8, w: qrBox.w + 16, h: qrBox.h + 16 };
        for (const block of blocks) {
          if (!["text", "image", "logo"].includes(block.type)) continue;
          const region = box(block);
          assert.equal(overlaps(region, quiet), false, `${template.id} ${format} ${block.key} overlaps the QR`);
          assert.ok(region.x >= -1, `${template.id} ${format} ${block.key} leaves the left edge`);
          assert.ok(region.y >= -1, `${template.id} ${format} ${block.key} leaves the top edge`);
          assert.ok(region.x + region.w <= canvas.width + 1, `${template.id} ${format} ${block.key} leaves the right edge`);
          assert.ok(region.y + region.h <= canvas.height + 1, `${template.id} ${format} ${block.key} leaves the bottom edge`);
          if (block.type === "text") {
            const surface = summitContrastSurface(template.id, format, block.key) ?? template.contrast.find((item) => item.blockKey === block.key)?.surface;
            assert.ok(surface, `${template.id} ${format} ${block.key} has no contrast surface`);
            assert.ok((contrastRatio(block.color ?? "#000000", surface) ?? 0) >= 4.5, `${template.id} ${format} ${block.key} contrast ${block.color} on ${surface}`);
            assert.ok((block.fontSize ?? 0) >= template.accessibility.minBodyPx, `${template.id} ${format} ${block.key} body size`);
          }
        }
        const art = blocks.find((block) => block.key === "artwork");
        const logo = blocks.find((block) => block.key === "sponsor");
        assert.equal(art?.type, "image");
        assert.ok(art && (art.width ?? 0) >= 90 && (art.height ?? 0) >= 40, `${template.id} ${format} artwork`);
        assert.equal(logo?.type, "logo");
        const decor = blocks.filter((block) => block.type === "frame" || block.type === "pattern_overlay").map((block) => block.key).sort().join(",");
        signatures.add(`${template.style}:${decor}`);
        geometry.add([art.x, art.y, art.width, art.height, qr.x, qr.y, blocks.find((block) => block.key === "title")?.x, blocks.find((block) => block.key === "title")?.y].join(":"));
        const encoded = JSON.stringify(blocks);
        assert.equal(encoded.includes("\"price\""), false);
        assert.equal(encoded.includes("admissionToken"), false);
      }
      assert.equal(signatures.size, SUMMIT_TEMPLATES.length, `${format} layouts are not distinct: ${[...signatures].join(" | ")}`);
      assert.equal(geometry.size, SUMMIT_TEMPLATES.length, `${format} layouts share one geometry`);
    }
  });

  it("uses a different decorative structure on every template", () => {
    for (const format of FORMATS) {
      const seen = new Set<string>();
      for (const id of IDS) {
        const blocks = summitBlocks(id, format, TICKET_FORMATS[format]) ?? [];
        const keys = new Set(blocks.map((block) => block.key));
        for (const key of DECOR[id]) assert.ok(keys.has(key), `${id} ${format} missing ${key}`);
        const signature = DECOR[id].join(",");
        assert.equal(seen.has(signature), false, `${format} repeats ${signature}`);
        seen.add(signature);
      }
    }
  });
});
