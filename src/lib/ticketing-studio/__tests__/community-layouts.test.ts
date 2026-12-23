import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import { QR_EDGE_INSET, QR_MIN_SIZE, TICKET_FORMATS, type TicketFormat } from "@/lib/ticketing-studio/model";
import {
  COMMUNITY_TEMPLATES,
  communityBlocks,
  communityContrastSurface,
  communityModule,
} from "@/lib/ticketing-studio/catalog/community";

const FORMATS = Object.keys(TICKET_FORMATS) as TicketFormat[];
const LOCKED = ["{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}", "{{qr_credential}}"];
const IDS = ["community-school-day", "community-charity-fair", "community-cultural-night", "community-town-green", "community-benefit"];
const FORBIDDEN = ["\"price\"", "admissionToken", "ticketOrderId", "ledgerId", "paymentId", "ownerId", "inventoryId"];

const STRUCTURE: Record<string, string[]> = {
  "community-school-day": ["bell", "pencil", "ribbon", "rule", "slate"],
  "community-charity-fair": ["bunting", "canopy", "finial", "pole-left", "pole-right", "stall"],
  "community-cultural-night": ["hem", "lantern", "plinth", "tassel", "textile"],
  "community-town-green": ["bench", "lawn", "path", "sky", "sun"],
  "community-benefit": ["candle", "menu", "napkin", "placecard", "runner"],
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

function insideShape(region: { x: number; y: number; w: number; h: number }, block: TemplateBlock) {
  const shape = box(block);
  const corners = [
    [region.x, region.y],
    [region.x + region.w, region.y],
    [region.x, region.y + region.h],
    [region.x + region.w, region.y + region.h],
  ];
  if (block.variant === "circle") {
    const cx = shape.x + shape.w / 2;
    const cy = shape.y + shape.h / 2;
    const rx = shape.w / 2;
    const ry = shape.h / 2;
    return corners.every(([px, py]) => {
      const nx = (px - cx) / rx;
      const ny = (py - cy) / ry;
      return nx * nx + ny * ny <= 1.02;
    });
  }
  return corners.every(([px, py]) => px >= shape.x - 1 && py >= shape.y - 1 && px <= shape.x + shape.w + 1 && py <= shape.y + shape.h + 1);
}

function actualSurface(blocks: TemplateBlock[], region: { x: number; y: number; w: number; h: number }, background: string) {
  const covers = blocks
    .map((block, index) => ({ block, index }))
    .filter(({ block }) => block.type === "pattern_overlay" && block.key !== "plate" && insideShape(region, block));
  if (covers.length === 0) return background;
  covers.sort((a, b) => (a.block.zIndex ?? 1) - (b.block.zIndex ?? 1) || a.index - b.index);
  return covers[covers.length - 1].block.color ?? background;
}

describe("community ticket layouts", () => {
  it("exports the community module without catalog registration", () => {
    assert.equal(communityModule.collectionId, "community");
    assert.equal(communityModule.templates, COMMUNITY_TEMPLATES);
    assert.equal(communityModule.blocks, communityBlocks);
    assert.equal(communityModule.contrastSurface, communityContrastSurface);
    assert.deepEqual(COMMUNITY_TEMPLATES.map((template) => template.id), IDS);
    assert.equal(new Set(COMMUNITY_TEMPLATES.map((template) => template.style)).size, IDS.length);
    assert.equal(communityBlocks("community-unlisted", "portrait", TICKET_FORMATS.portrait), null);
    assert.equal(communityContrastSurface("community-unlisted", "portrait", "title"), null);
    for (const template of COMMUNITY_TEMPLATES) {
      assert.equal(template.version, 1);
      assert.equal(template.collectionId, "community");
      assert.equal(template.category, "Community");
      assert.equal(template.publication, "published");
      assert.equal(template.accessibility.minBodyPx, 12);
      assert.deepEqual(template.formats, ["portrait", "landscape", "compact"]);
      assert.equal(template.marketplace.eligible, true);
      assert.equal(template.marketplace.payments, "not-in-this-phase");
      assert.ok(communityBlocks(template.id, "portrait", TICKET_FORMATS.portrait)?.length);
    }
  });

  it("keeps every format distinct, locked, in bounds, and free of payment data", () => {
    for (const format of FORMATS) {
      const canvas = TICKET_FORMATS[format];
      const signatures = new Set<string>();
      const geometry = new Set<string>();
      for (const template of COMMUNITY_TEMPLATES) {
        const blocks = communityModule.blocks(template.id, format, canvas);
        assert.ok(blocks, `${template.id} ${format}`);
        assert.ok(blocks.length > 0 && blocks.length <= 80, `${template.id} ${format} block count`);
        assert.equal(new Set(blocks.map((block) => block.id)).size, blocks.length, `${template.id} ${format} duplicate ids`);
        assert.equal(new Set(blocks.map((block) => block.key)).size, blocks.length, `${template.id} ${format} duplicate keys`);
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
        assert.equal(plate.color, "#fffdf8");
        const plateBox = box(plate);
        assert.ok(plateBox.x <= qrBox.x - 8 && plateBox.y <= qrBox.y - 8, `${template.id} ${format} plate padding`);
        assert.ok(plateBox.x + plateBox.w >= qrBox.x + qrBox.w + 8 && plateBox.y + plateBox.h >= qrBox.y + qrBox.h + 8);
        const quiet = { x: qrBox.x - 8, y: qrBox.y - 8, w: qrBox.w + 16, h: qrBox.h + 16 };
        for (const block of blocks) {
          const region = box(block);
          assert.ok(region.x >= -1, `${template.id} ${format} ${block.key} leaves the left edge`);
          assert.ok(region.y >= -1, `${template.id} ${format} ${block.key} leaves the top edge`);
          assert.ok(region.x + region.w <= canvas.width + 1, `${template.id} ${format} ${block.key} leaves the right edge`);
          assert.ok(region.y + region.h <= canvas.height + 1, `${template.id} ${format} ${block.key} leaves the bottom edge`);
          if (!["text", "image", "logo"].includes(block.type)) continue;
          assert.equal(overlaps(region, quiet), false, `${template.id} ${format} ${block.key} overlaps the QR`);
          if (block.type === "text") {
            const surface = communityContrastSurface(template.id, format, block.key) ?? template.contrast.find((item) => item.blockKey === block.key)?.surface;
            assert.ok(surface, `${template.id} ${format} ${block.key} has no contrast surface`);
            assert.equal(actualSurface(blocks, region, template.tokens.background), surface, `${template.id} ${format} ${block.key} sits on the wrong surface`);
            assert.ok((contrastRatio(block.color ?? "#000000", surface) ?? 0) >= 4.5, `${template.id} ${format} ${block.key} contrast ${block.color} on ${surface}`);
            assert.ok((block.fontSize ?? 0) >= template.accessibility.minBodyPx, `${template.id} ${format} ${block.key} font`);
            for (const art of blocks.filter((item) => item.type === "image" || item.type === "logo")) {
              assert.equal(overlaps(region, box(art)), false, `${template.id} ${format} ${block.key} overlaps ${art.key}`);
            }
          }
        }
        const art = blocks.find((block) => block.key === "artwork");
        const logo = blocks.find((block) => block.key === "sponsor");
        assert.equal(art?.type, "image");
        assert.equal(art?.content, undefined);
        assert.ok((art?.width ?? 0) >= 90 && (art?.height ?? 0) >= 40);
        assert.equal(logo?.type, "logo");
        assert.equal(logo?.content, undefined);
        const titleBlock = blocks.find((block) => block.key === "title");
        const decor = blocks.filter((block) => block.type === "frame" || block.type === "pattern_overlay").map((block) => block.key).sort().join(",");
        signatures.add(decor);
        geometry.add([art?.x, art?.y, art?.width, art?.height, qr.x, qr.y, titleBlock?.x, titleBlock?.y, titleBlock?.align ?? "left"].join(":"));
        const encoded = JSON.stringify({ template, blocks });
        for (const token of FORBIDDEN) assert.equal(encoded.includes(token), false, `${template.id} ${format} includes ${token}`);
      }
      assert.equal(signatures.size, COMMUNITY_TEMPLATES.length, `${format} decorative signatures are not distinct: ${[...signatures].join(" | ")}`);
      assert.equal(geometry.size, COMMUNITY_TEMPLATES.length, `${format} layouts share one geometry`);
    }
  });

  it("uses a different decorative structure on every template", () => {
    const seen = new Set<string>();
    for (const id of IDS) {
      const signature = STRUCTURE[id].join(",");
      assert.equal(seen.has(signature), false, signature);
      seen.add(signature);
      for (const format of FORMATS) {
        const blocks = communityBlocks(id, format, TICKET_FORMATS[format]) ?? [];
        const keys = new Set(blocks.map((block) => block.key));
        for (const key of STRUCTURE[id]) assert.ok(keys.has(key), `${id} ${format} missing ${key}`);
      }
    }
  });
});
