import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import { THEATRE_TEMPLATES, theatreBlocks, theatreContrastSurface, theatreModule } from "@/lib/ticketing-studio/catalog/theatre";

const QR_MIN_SIZE = 96;
const QR_EDGE_INSET = 16;
const FORMATS = {
  portrait: { width: 720, height: 1280 },
  landscape: { width: 1280, height: 720 },
  compact: { width: 800, height: 400 },
} as const;
type FormatId = keyof typeof FORMATS;

const LOCKED = ["{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}", "{{qr_credential}}"];
const IDS = ["theatre-proscenium", "theatre-velvet-house", "theatre-box-seat", "theatre-footlights", "theatre-playbill"];
const FORBIDDEN = ["price", "admissionToken", "ticketOrderId", "ledgerId", "paymentId", "ownerId", "inventory"];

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

describe("theatre ticket layouts", () => {
  it("exports five versioned theatre templates without consulting the catalog index", () => {
    assert.equal(theatreModule.collectionId, "theatre");
    assert.equal(theatreModule.templates, THEATRE_TEMPLATES);
    assert.equal(theatreModule.blocks, theatreBlocks);
    assert.equal(theatreModule.contrastSurface, theatreContrastSurface);
    assert.deepEqual(THEATRE_TEMPLATES.map((template) => template.id), IDS);
    assert.equal(new Set(THEATRE_TEMPLATES.map((template) => template.style)).size, IDS.length);
    for (const template of THEATRE_TEMPLATES) {
      assert.equal(template.version, 1);
      assert.equal(template.collectionId, "theatre");
      assert.equal(template.category, "Theatre");
      assert.equal(template.publication, "published");
      assert.deepEqual(template.formats, ["portrait", "landscape", "compact"]);
      assert.equal(template.accessibility.minBodyPx, 12);
      assert.equal(template.marketplace.eligible, true);
      assert.equal(template.marketplace.payments, "not-in-this-phase");
      assert.equal(theatreBlocks(template.id, "portrait", FORMATS.portrait)?.length ? true : false, true);
    }
    assert.equal(theatreBlocks("theatre-unlisted", "portrait", FORMATS.portrait), null);
    assert.equal(THEATRE_TEMPLATES.find((template) => template.id === "theatre-playbill")?.accessibility.contrast, "dark-on-light");
  });

  it("keeps every format distinct, locked, in bounds, and free of payment data", () => {
    for (const format of Object.keys(FORMATS) as FormatId[]) {
      const canvas = FORMATS[format];
      const signatures = new Set<string>();
      for (const template of THEATRE_TEMPLATES) {
        const blocks = theatreBlocks(template.id, format, canvas);
        assert.ok(blocks, `${template.id} ${format}`);
        assert.ok(blocks!.length > 0 && blocks!.length <= 80, `${template.id} ${format} block count`);
        assert.equal(new Set(blocks!.map((block) => block.id)).size, blocks!.length, `${template.id} ${format} duplicate ids`);
        assert.equal(new Set(blocks!.map((block) => block.key)).size, blocks!.length, `${template.id} ${format} duplicate keys`);
        const variables = blocks!.map((block) => block.variable).filter(Boolean);
        for (const variable of LOCKED) assert.ok(variables.includes(variable), `${template.id} ${format} missing ${variable}`);
        for (const block of blocks!) {
          if (LOCKED.includes(block.variable ?? "")) assert.equal(block.locked, true, `${template.id} ${format} ${block.key}`);
          assert.equal(/price|admission|ticketOrderId|ledgerId|paymentId|ownerId|inventory/i.test(block.key), false, `${template.id} ${block.key}`);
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
        assert.equal(plate?.color, "#fffdf8");
        const plateBox = box(plate!);
        assert.ok(plateBox.x <= qrBox.x - 8 && plateBox.y <= qrBox.y - 8);
        assert.ok(plateBox.x + plateBox.w >= qrBox.x + qrBox.w + 8);
        assert.ok(plateBox.y + plateBox.h >= qrBox.y + qrBox.h + 8);
        const quiet = { x: qrBox.x - 8, y: qrBox.y - 8, w: qrBox.w + 16, h: qrBox.h + 16 };
        for (const block of blocks!) {
          const region = box(block);
          assert.ok(region.x >= -1, `${template.id} ${format} ${block.key} leaves the left edge`);
          assert.ok(region.y >= -1, `${template.id} ${format} ${block.key} leaves the top edge`);
          assert.ok(region.x + region.w <= canvas.width + 1, `${template.id} ${format} ${block.key} leaves the right edge`);
          assert.ok(region.y + region.h <= canvas.height + 1, `${template.id} ${format} ${block.key} leaves the bottom edge`);
          if (!["text", "image", "logo"].includes(block.type)) continue;
          assert.equal(overlaps(region, quiet), false, `${template.id} ${format} ${block.key} overlaps the QR`);
          if (block.type === "text") {
            const surface = theatreContrastSurface(template.id, format, block.key) ?? template.contrast.find((item) => item.blockKey === block.key)?.surface;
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
        for (const key of FORBIDDEN) assert.equal(encoded.includes(key === "price" ? "\"price\"" : key), false, `${template.id} ${format} includes ${key}`);
      }
      assert.equal(signatures.size, THEATRE_TEMPLATES.length, `${format} layouts are not distinct: ${[...signatures].join(" || ")}`);
    }
  });

  it("uses a different decorative structure on every template", () => {
    const expected: Record<string, string[]> = {
      "theatre-proscenium": ["valance", "arch", "curtain-left", "curtain-right", "apron"],
      "theatre-velvet-house": ["gallery", "aisle", "rail", "seat-0", "seat-4"],
      "theatre-box-seat": ["box", "box-rail", "sconce", "plaque"],
      "theatre-footlights": ["border", "stage-floor", "footlight-0", "footlight-5"],
      "theatre-playbill": ["masthead", "rule-top", "rule-mid", "still-mat", "colophon"],
    };
    for (const format of Object.keys(FORMATS) as FormatId[]) {
      const seen = new Set<string>();
      for (const id of IDS) {
        const blocks = theatreBlocks(id, format, FORMATS[format]) ?? [];
        const keys = new Set(blocks.map((block) => block.key));
        for (const key of expected[id]) assert.ok(keys.has(key), `${id} ${format} missing ${key}`);
        const signature = expected[id].join(",");
        assert.equal(seen.has(signature), false);
        seen.add(signature);
      }
    }
  });
});
