import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import {
  PHASE1_OPEN_LIMITS,
  TICKET_COLLECTIONS,
  listPremiumTemplates,
  premiumContrastSurface,
  queryPremiumTemplates,
} from "@/lib/ticketing-studio/catalog";
import { readTemplatePrefs, rememberTemplate, toggleFavorite, writeTemplatePrefs } from "@/lib/ticketing-studio/catalog/prefs";
import {
  QR_EDGE_INSET,
  QR_MIN_SIZE,
  TICKET_DESIGN_KIND,
  TICKET_FORMATS,
  TICKET_TEMPLATES,
  changeFormat,
  createTicketSnapshot,
  patchBlock,
  readTicketDesignDocument,
  type TicketFormat,
} from "@/lib/ticketing-studio/model";

const FORMATS = Object.keys(TICKET_FORMATS) as TicketFormat[];
const LOCKED = ["{{event_title}}", "{{ticket_holder}}", "{{venue}}", "{{event_date}}", "{{entry_gate}}", "{{section}}", "{{row}}", "{{seat}}", "{{ticket_class}}", "{{qr_credential}}"];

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

describe("premium template catalog", () => {
  it("publishes the first collection without pretending the other eleven are designed", () => {
    assert.equal(TICKET_COLLECTIONS.length, 12);
    assert.deepEqual(TICKET_COLLECTIONS.map((collection) => collection.id), [
      "elite", "live", "arena", "cinema", "festival", "signature", "summit", "theatre", "nightlife", "expo", "community", "future",
    ]);
    assert.equal(TICKET_COLLECTIONS.filter((collection) => collection.publication === "published").length, 1);
    const published = listPremiumTemplates().filter((template) => template.publication === "published");
    assert.equal(published.length, 5);
    assert.ok(published.every((template) => template.collectionId === "elite" && template.version === 1));
    assert.ok(published.every((template) => template.marketplace.payments === "not-in-this-phase" && template.marketplace.eligible));
    assert.deepEqual(PHASE1_OPEN_LIMITS.map((item) => item.status), ["open", "open", "open", "open", "open", "open"]);
  });

  it("pages, searches, and leaves unfinished collections empty", () => {
    const first = queryPremiumTemplates({ limit: 2, page: 1 });
    assert.equal(first.items.length, 2);
    assert.equal(first.pages, 3);
    assert.equal(first.hasMore, true);
    const last = queryPremiumTemplates({ limit: 2, page: 3 });
    assert.equal(last.items.length, 1);
    assert.equal(last.hasMore, false);
    assert.equal(queryPremiumTemplates({ collectionId: "live" }).total, 0);
    assert.equal(queryPremiumTemplates({ category: "Concert" }).total, 0);
    assert.equal(queryPremiumTemplates({ query: "ivory salon" }).items[0]?.id, "elite-ivory-salon");
    assert.equal(queryPremiumTemplates({ publication: "archived" }).total, 0);
  });

  it("renders five distinct protected layouts in every format", () => {
    const templates = listPremiumTemplates();
    for (const format of FORMATS) {
      const signatures = new Set<string>();
      for (const template of templates) {
        const snapshot = createTicketSnapshot(template.id, format);
        assert.equal(snapshot.templateKind, template.id);
        assert.equal(snapshot.schema.template_id, template.id);
        assert.equal(snapshot.schema.templateVersion, 1);
        assert.equal(snapshot.schema.canvas.width, TICKET_FORMATS[format].width);
        assert.equal(snapshot.schema.canvas.height, TICKET_FORMATS[format].height);
        assert.equal(snapshot.schema.blocks.length <= 80, true);
        const variables = snapshot.schema.blocks.map((block) => block.variable).filter(Boolean);
        for (const variable of LOCKED) assert.ok(variables.includes(variable), `${template.id} ${format} missing ${variable}`);
        const qr = snapshot.schema.blocks.find((block) => block.type === "qr");
        assert.ok(qr);
        assert.equal(qr?.locked, true);
        assert.equal(qr?.variable, "{{qr_credential}}");
        assert.equal(qr?.content, undefined);
        const qrBox = box(qr!);
        assert.ok((qr?.size ?? 0) >= QR_MIN_SIZE);
        assert.ok(qrBox.x >= QR_EDGE_INSET && qrBox.y >= QR_EDGE_INSET);
        assert.ok(qrBox.x + qrBox.w <= snapshot.schema.canvas.width - QR_EDGE_INSET);
        assert.ok(qrBox.y + qrBox.h <= snapshot.schema.canvas.height - QR_EDGE_INSET);
        const plate = snapshot.schema.blocks.find((block) => block.key === "plate");
        assert.ok(plate);
        const plateBox = box(plate!);
        assert.ok(plateBox.x <= qrBox.x - 8 && plateBox.y <= qrBox.y - 8);
        assert.ok(plateBox.x + plateBox.w >= qrBox.x + qrBox.w + 8);
        assert.ok(plateBox.y + plateBox.h >= qrBox.y + qrBox.h + 8);
        for (const block of snapshot.schema.blocks) {
          if (!["text", "image", "logo"].includes(block.type)) continue;
          const region = box(block);
          assert.equal(overlaps(region, { ...qrBox, x: qrBox.x - 8, y: qrBox.y - 8, w: qrBox.w + 16, h: qrBox.h + 16 }), false, `${template.id} ${format} ${block.key} overlaps the QR`);
          assert.ok(region.x >= -1, `${template.id} ${format} ${block.key} leaves the left edge`);
          assert.ok(region.y >= -1, `${template.id} ${format} ${block.key} leaves the top edge`);
          assert.ok(region.x + region.w <= snapshot.schema.canvas.width + 1, `${template.id} ${format} ${block.key} leaves the right edge`);
          assert.ok(region.y + region.h <= snapshot.schema.canvas.height + 1, `${template.id} ${format} ${block.key} leaves the bottom edge`);
          if (block.type === "text") {
            const surface = premiumContrastSurface(template.id, format, block.key) ?? template.contrast.find((item) => item.blockKey === block.key)?.surface;
            assert.ok(surface, `${template.id} ${format} ${block.key} has no contrast surface`);
            assert.ok((contrastRatio(block.color ?? "#000000", surface!) ?? 0) >= 4.5, `${template.id} ${format} ${block.key} contrast`);
            assert.ok((block.fontSize ?? 0) >= template.accessibility.minBodyPx);
          }
        }
        const artwork = snapshot.schema.blocks.find((block) => block.key === "artwork");
        const sponsor = snapshot.schema.blocks.find((block) => block.key === "sponsor");
        assert.ok(artwork && (artwork.width ?? 0) >= 90 && (artwork.height ?? 0) >= 40);
        assert.equal(artwork?.type, "image");
        assert.equal(sponsor?.type, "logo");
        const decor = snapshot.schema.blocks.filter((block) => block.type === "frame" || block.type === "pattern_overlay").map((block) => block.key).sort().join(",");
        signatures.add(`${template.style}:${decor}`);
        const encoded = JSON.stringify(snapshot);
        assert.equal(encoded.includes("\"price\""), false);
        assert.equal(encoded.includes("admissionToken"), false);
      }
      assert.equal(signatures.size, templates.length, `${format} layouts are not distinct: ${[...signatures].join(" | ")}`);
    }
  });

  it("keeps premium documents editable without accepting payment or admission data", () => {
    const snapshot = createTicketSnapshot("elite-noir-crest", "landscape");
    const withArt = patchBlock(snapshot, `${snapshot.templateKind}-artwork`, { content: "/uploads/synthetic-art.jpg" });
    const withSponsor = patchBlock(withArt, `${withArt.templateKind}-sponsor`, { content: "/uploads/synthetic-sponsor.jpg" });
    const converted = changeFormat(withSponsor, "compact");
    assert.equal(converted.templateKind, "elite-noir-crest");
    assert.equal(converted.format, "compact");
    assert.equal(converted.schema.blocks.find((block) => block.key === "artwork")?.content, "/uploads/synthetic-art.jpg");
    assert.equal(converted.schema.blocks.find((block) => block.key === "sponsor")?.content, "/uploads/synthetic-sponsor.jpg");
    assert.notEqual(converted.schema.blocks.find((block) => block.key === "artwork")?.y, withSponsor.schema.blocks.find((block) => block.key === "artwork")?.y);
    const document = readTicketDesignDocument({
      kind: TICKET_DESIGN_KIND,
      name: "Noir Crest",
      snapshot: converted,
      versions: [],
      updatedAt: "2026-12-10T00:00:00.000Z",
    });
    assert.equal(document.snapshot.schema.blocks.find((block) => block.type === "qr")?.variable, "{{qr_credential}}");
    assert.throws(() => readTicketDesignDocument({ ...document, price: 80 }), /pricing, ownership, or admission/);
    assert.throws(() => readTicketDesignDocument({
      kind: TICKET_DESIGN_KIND,
      name: "Broken",
      snapshot: { ...converted, schema: { ...converted.schema, blocks: [{ id: "bad" }] } },
      versions: [],
      updatedAt: "2026-12-10T00:00:00.000Z",
    }), /block is invalid/);
  });

  it("remembers favorites without storing unknown templates", () => {
    const memory = new Map<string, string>();
    const storage = {
      getItem: (key: string) => memory.get(key) ?? null,
      setItem: (key: string, value: string) => { memory.set(key, value); },
    };
    const allowed = listPremiumTemplates().map((template) => template.id);
    let prefs = readTemplatePrefs(storage, allowed);
    prefs = toggleFavorite(prefs, "elite-ivory-salon");
    prefs = rememberTemplate(prefs, "elite-gilded-rail");
    prefs = rememberTemplate({ ...prefs, favorites: [...prefs.favorites, "not-a-template"] }, "elite-noir-crest");
    const stored = writeTemplatePrefs(storage, prefs, allowed);
    assert.deepEqual(stored.favorites, ["elite-ivory-salon"]);
    assert.deepEqual(stored.recent, ["elite-noir-crest", "elite-gilded-rail"]);
    assert.deepEqual(readTemplatePrefs(storage, allowed), stored);
  });

  it("keeps the original starter templates available", () => {
    for (const template of TICKET_TEMPLATES) {
      const snapshot = createTicketSnapshot(template.id, "landscape");
      assert.equal(snapshot.schema.style, "ticket-studio");
      assert.equal(snapshot.schema.blocks.find((block) => block.type === "qr")?.variable, "{{qr_credential}}");
    }
  });
});
