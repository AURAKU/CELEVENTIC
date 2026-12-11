import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import { CINEMA_TEMPLATES, cinemaBlocks, cinemaContrastSurface } from "@/lib/ticketing-studio/catalog/cinema";
import { QR_EDGE_INSET, QR_MIN_SIZE, TICKET_FORMATS, type TicketFormat } from "@/lib/ticketing-studio/model";

const FORMATS = Object.keys(TICKET_FORMATS) as TicketFormat[];
const LOCKED = ["{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}", "{{qr_credential}}"];
const IDS = ["cinema-premiere-marquee", "cinema-noir-aisle", "cinema-festival-reel", "cinema-balcony", "cinema-matinee"];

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

describe("cinema ticket layouts", () => {
  it("exports five versioned cinema templates without consulting the catalog index", () => {
    assert.deepEqual(CINEMA_TEMPLATES.map((template) => template.id), IDS);
    assert.equal(new Set(CINEMA_TEMPLATES.map((template) => template.style)).size, IDS.length);
    for (const template of CINEMA_TEMPLATES) {
      assert.equal(template.version, 1);
      assert.equal(template.collectionId, "cinema");
      assert.equal(template.category, "Cinema");
      assert.deepEqual(template.formats, ["portrait", "landscape", "compact"]);
      assert.equal(template.accessibility.minBodyPx, 12);
      assert.equal(template.marketplace.payments, "not-in-this-phase");
      assert.equal(cinemaBlocks(template.id, "portrait", TICKET_FORMATS.portrait)?.length ? true : false, true);
    }
    assert.equal(cinemaBlocks("cinema-unlisted", "portrait", TICKET_FORMATS.portrait), null);
  });

  it("keeps every format distinct, locked, in bounds, and free of payment data", () => {
    for (const format of FORMATS) {
      const canvas = TICKET_FORMATS[format];
      const signatures = new Set<string>();
      for (const template of CINEMA_TEMPLATES) {
        const blocks = cinemaBlocks(template.id, format, canvas);
        assert.ok(blocks, `${template.id} ${format}`);
        assert.ok(blocks!.length > 0 && blocks!.length <= 80, `${template.id} ${format} block count`);
        assert.equal(new Set(blocks!.map((block) => block.id)).size, blocks!.length, `${template.id} ${format} duplicate ids`);
        assert.equal(new Set(blocks!.map((block) => block.key)).size, blocks!.length, `${template.id} ${format} duplicate keys`);
        const variables = blocks!.map((block) => block.variable).filter(Boolean);
        for (const variable of LOCKED) assert.ok(variables.includes(variable), `${template.id} ${format} missing ${variable}`);
        for (const block of blocks!) {
          if (LOCKED.includes(block.variable ?? "")) assert.equal(block.locked, true, `${template.id} ${format} ${block.key}`);
          assert.equal(/price|admission/i.test(block.key), false, `${template.id} ${block.key}`);
        }
        const qr = blocks!.find((block) => block.type === "qr");
        assert.ok(qr);
        assert.equal(qr?.locked, true);
        assert.equal(qr?.variable, "{{qr_credential}}");
        assert.equal(qr?.content, undefined);
        const qrBox = box(qr!);
        assert.ok((qr?.size ?? 0) >= QR_MIN_SIZE);
        assert.ok(qrBox.x >= QR_EDGE_INSET && qrBox.y >= QR_EDGE_INSET);
        assert.ok(qrBox.x + qrBox.w <= canvas.width - QR_EDGE_INSET);
        assert.ok(qrBox.y + qrBox.h <= canvas.height - QR_EDGE_INSET);
        const plate = blocks!.find((block) => block.key === "plate");
        assert.equal(plate?.color, "#ffffff");
        const plateBox = box(plate!);
        assert.ok(plateBox.x <= qrBox.x - 8 && plateBox.y <= qrBox.y - 8);
        assert.ok(plateBox.x + plateBox.w >= qrBox.x + qrBox.w + 8);
        assert.ok(plateBox.y + plateBox.h >= qrBox.y + qrBox.h + 8);
        const quiet = { x: qrBox.x - 8, y: qrBox.y - 8, w: qrBox.w + 16, h: qrBox.h + 16 };
        for (const block of blocks!) {
          if (!["text", "image", "logo"].includes(block.type)) continue;
          const region = box(block);
          assert.equal(overlaps(region, quiet), false, `${template.id} ${format} ${block.key} overlaps the QR`);
          assert.ok(region.x >= -1, `${template.id} ${format} ${block.key} leaves the left edge`);
          assert.ok(region.y >= -1, `${template.id} ${format} ${block.key} leaves the top edge`);
          assert.ok(region.x + region.w <= canvas.width + 1, `${template.id} ${format} ${block.key} leaves the right edge`);
          assert.ok(region.y + region.h <= canvas.height + 1, `${template.id} ${format} ${block.key} leaves the bottom edge`);
          if (block.type === "text") {
            const surface = cinemaContrastSurface(template.id, format, block.key) ?? template.contrast.find((item) => item.blockKey === block.key)?.surface;
            assert.ok(surface, `${template.id} ${format} ${block.key} has no contrast surface`);
            assert.ok((contrastRatio(block.color ?? "#000000", surface!) ?? 0) >= 4.5, `${template.id} ${format} ${block.key} contrast ${block.color} on ${surface}`);
            assert.ok((block.fontSize ?? 0) >= template.accessibility.minBodyPx, `${template.id} ${format} ${block.key} font`);
          }
        }
        const art = blocks!.find((block) => block.key === "artwork");
        const logo = blocks!.find((block) => block.key === "sponsor");
        assert.equal(art?.type, "image");
        assert.ok((art?.width ?? 0) >= 90 && (art?.height ?? 0) >= 40);
        assert.equal(logo?.type, "logo");
        const decor = blocks!.filter((block) => block.type === "frame" || block.type === "pattern_overlay").map((block) => block.key).sort().join(",");
        const titleBlock = blocks!.find((block) => block.key === "title");
        signatures.add(`${decor}|${titleBlock?.y}|${art?.x}|${qrBox.x}|${titleBlock?.align ?? "left"}`);
        const encoded = JSON.stringify(blocks);
        assert.equal(encoded.includes("\"price\""), false);
        assert.equal(encoded.includes("admissionToken"), false);
      }
      assert.equal(signatures.size, CINEMA_TEMPLATES.length, `${format} layouts are not distinct: ${[...signatures].join(" || ")}`);
    }
  });

  it("uses a different decorative structure on every template", () => {
    const expected: Record<string, string[]> = {
      "cinema-premiere-marquee": ["canopy", "bulb-0", "carpet", "footlight"],
      "cinema-noir-aisle": ["aisle", "blind-0", "still"],
      "cinema-festival-reel": ["sprocket-0", "film-gate", "leader-0", "countdown-0"],
      "cinema-balcony": ["curtain-left", "curtain-right", "swag", "rail", "post-0"],
      "cinema-matinee": ["sunband", "ray-0", "perforation-0", "stub"],
    };
    for (const format of FORMATS) {
      const seen = new Set<string>();
      for (const id of IDS) {
        const blocks = cinemaBlocks(id, format, TICKET_FORMATS[format]) ?? [];
        const keys = new Set(blocks.map((block) => block.key));
        for (const key of expected[id]) assert.ok(keys.has(key), `${id} ${format} missing ${key}`);
        const signature = expected[id].join(",");
        assert.equal(seen.has(signature), false);
        seen.add(signature);
      }
    }
  });
});
