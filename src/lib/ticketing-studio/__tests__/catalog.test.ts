import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { contrastRatio } from "@/lib/event-guide/theme";
import type { TemplateBlock } from "@/types/template-engine";
import {
  ELITE_VISUAL_REVIEW,
  PHASE1_OPEN_LIMITS,
  TICKET_COLLECTIONS,
  listPremiumTemplates,
  premiumContrastSurface,
  queryPremiumTemplates,
} from "@/lib/ticketing-studio/catalog";
import { COLLECTION_MODULES } from "@/lib/ticketing-studio/catalog/registry";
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
  it("publishes wedding and general admission with the other collections", () => {
    assert.equal(TICKET_COLLECTIONS.length, 15);
    assert.deepEqual(TICKET_COLLECTIONS.map((collection) => collection.id), [
      "atelier", "elite", "live", "arena", "cinema", "festival", "signature", "summit", "theatre", "nightlife", "expo", "community", "future", "vows", "gate",
    ]);
    assert.deepEqual(COLLECTION_MODULES.map((collection) => collection.collectionId), [
      "atelier", "elite", "live", "arena", "cinema", "festival", "signature", "summit", "theatre", "nightlife", "expo", "community", "future", "vows", "gate",
    ]);
    assert.deepEqual(
      TICKET_COLLECTIONS.filter((collection) => collection.publication === "published").map((collection) => collection.id),
      ["atelier", "elite", "live", "arena", "cinema", "festival", "signature", "summit", "theatre", "nightlife", "expo", "community", "future", "vows", "gate"],
    );
    assert.deepEqual(
      TICKET_COLLECTIONS.filter((collection) => collection.publication === "draft").map((collection) => collection.id),
      [],
    );
    const published = listPremiumTemplates().filter((template) => template.publication === "published");
    assert.equal(published.length, COLLECTION_MODULES.reduce((count, collection) => count + collection.templates.length, 0));
    assert.equal(published.length, 82);
    assert.equal(published.filter((template) => template.collectionId === "atelier").length, 12);
    for (const collectionId of ["elite", "live", "arena", "cinema", "festival", "signature", "summit", "theatre", "nightlife", "expo", "community", "future", "vows", "gate"]) {
      assert.equal(published.filter((template) => template.collectionId === collectionId).length, 5);
    }
    assert.equal(published.length * 3, 246);
    assert.ok(published.every((template) => template.version === 1));
    assert.ok(published.every((template) => template.marketplace.payments === "not-in-this-phase" && template.marketplace.eligible));
    assert.deepEqual(PHASE1_OPEN_LIMITS.map((item) => item.status), ["open", "open", "open", "open", "open", "resolved"]);
    assert.equal(ELITE_VISUAL_REVIEW.status, "open");
  });

  it("pages and searches the published catalog", () => {
    const first = queryPremiumTemplates({ limit: 4, page: 1 });
    assert.equal(first.items.length, 4);
    assert.equal(first.total, 82);
    assert.equal(first.pages, 21);
    assert.equal(first.hasMore, true);
    const last = queryPremiumTemplates({ limit: 4, page: 21 });
    assert.equal(last.items.length, 2);
    assert.equal(last.hasMore, false);
    assert.equal(queryPremiumTemplates({ collectionId: "atelier" }).total, 12);
    assert.equal(queryPremiumTemplates({ collectionId: "live" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "arena" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "cinema" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "festival" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "signature" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "summit" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "theatre" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "nightlife" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "expo" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "community" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "future" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "vows" }).total, 5);
    assert.equal(queryPremiumTemplates({ collectionId: "gate" }).total, 5);
    assert.ok(queryPremiumTemplates({ category: "Concert" }).total >= 8);
    assert.ok(queryPremiumTemplates({ category: "Cinema" }).total >= 6);
    assert.ok(queryPremiumTemplates({ category: "Festival" }).total >= 7);
    assert.ok(queryPremiumTemplates({ category: "Celebration" }).total >= 5);
    assert.ok(queryPremiumTemplates({ category: "Conference" }).total >= 6);
    assert.ok(queryPremiumTemplates({ category: "Theatre" }).total >= 5);
    assert.ok(queryPremiumTemplates({ category: "Nightlife" }).total >= 5);
    assert.ok(queryPremiumTemplates({ category: "Exhibition" }).total >= 6);
    assert.ok(queryPremiumTemplates({ category: "Community" }).total >= 5);
    assert.ok(queryPremiumTemplates({ category: "Technology" }).total >= 5);
    assert.ok(queryPremiumTemplates({ category: "Wedding" }).total >= 5);
    assert.ok(queryPremiumTemplates({ category: "General admission" }).total >= 5);
    assert.equal(queryPremiumTemplates({ query: "headliner billboard" }).items[0]?.id, "atelier-headliner-billboard");
    assert.equal(queryPremiumTemplates({ query: "ivory salon" }).items[0]?.id, "elite-ivory-salon");
    assert.equal(queryPremiumTemplates({ query: "neon pulse" }).items[0]?.id, "live-neon-pulse");
    assert.equal(queryPremiumTemplates({ query: "final whistle" }).items[0]?.id, "arena-final-whistle");
    assert.equal(queryPremiumTemplates({ query: "premiere marquee" }).items[0]?.id, "cinema-premiere-marquee");
    assert.equal(queryPremiumTemplates({ query: "solstice field" }).items[0]?.id, "festival-solstice-field");
    assert.equal(queryPremiumTemplates({ query: "gala crest" }).items[0]?.id, "signature-gala-crest");
    assert.equal(queryPremiumTemplates({ query: "closing session" }).items[0]?.id, "summit-closing-session");
    assert.equal(queryPremiumTemplates({ query: "playbill" }).items[0]?.id, "theatre-playbill");
    assert.equal(queryPremiumTemplates({ query: "afterhours" }).items[0]?.id, "nightlife-afterhours");
    assert.equal(queryPremiumTemplates({ query: "grand pavilion" }).items[0]?.id, "expo-grand-pavilion");
    assert.equal(queryPremiumTemplates({ query: "town green" }).items[0]?.id, "community-town-green");
    assert.equal(queryPremiumTemplates({ query: "launchpad" }).items[0]?.id, "future-launchpad");
    assert.equal(queryPremiumTemplates({ query: "ivory aisle" }).items[0]?.id, "vows-ivory-aisle");
    assert.equal(queryPremiumTemplates({ query: "open lawn" }).items[0]?.id, "gate-open-lawn");
    assert.equal(queryPremiumTemplates({ publication: "archived" }).total, 0);
    const gallery = queryPremiumTemplates({ limit: 24, page: 1 });
    assert.equal(gallery.items.length, 24);
    assert.equal(gallery.pages, 4);
    assert.equal(gallery.hasMore, true);
  });

  it("keeps sporting templates free of a hardcoded sport", () => {
    for (const template of listPremiumTemplates().filter((item) => item.collectionId === "arena")) {
      for (const format of FORMATS) {
        const snapshot = createTicketSnapshot(template.id, format);
        for (const key of ["home", "away", "competition"]) {
          const block = snapshot.schema.blocks.find((item) => item.key === key);
          assert.ok(block, `${template.id} ${format} ${key}`);
          assert.notEqual(block?.locked, true);
          assert.equal(block?.variable, undefined);
          assert.match(block?.content ?? "", /Home team|Away team|Competition/);
        }
        const encoded = JSON.stringify(snapshot.schema.blocks);
        assert.doesNotMatch(encoded, /football|basketball|tennis|boxing|athletics/i);
      }
    }
  });

  it("renders every published layout in every format", () => {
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
        const titleBlock = snapshot.schema.blocks.find((block) => block.key === "title");
        signatures.add(`${decor}|${titleBlock?.y}|${artwork?.x}|${qrBox.x}|${titleBlock?.align ?? "left"}`);
        if (template.id === "live-neon-pulse" || template.id === "live-sonic-wave") {
          assert.ok(snapshot.schema.blocks.some((block) => block.motion === "glow"));
        }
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
