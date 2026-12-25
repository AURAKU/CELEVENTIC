import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  catalogueHeroFanTemplates,
  listCollections,
  listPremiumTemplates,
  queryPremiumTemplates,
  selectCatalogueGlance,
} from "@/lib/ticketing-studio/catalog";
import { EXTRA_TRANSLATIONS } from "@/lib/i18n/extra-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

describe("ticket catalogue gallery selection", () => {
  it("keeps published inventory honest at 82 templates and 15 collections", () => {
    const published = listPremiumTemplates().filter((item) => item.publication === "published");
    assert.equal(published.length, 82);
    assert.equal(listCollections().filter((item) => item.publication === "published").length, 15);
  });

  it("pages the glanceable gallery at 24 looks without inventing templates", () => {
    const page = queryPremiumTemplates({ publication: "published", limit: 24, page: 1 });
    assert.equal(page.limit, 24);
    assert.equal(page.items.length, 24);
    assert.equal(page.total, 82);
    assert.equal(page.pages, 4);
    assert.ok(page.items.every((item) => item.publication === "published"));
  });

  it("leads the glance rail with published Atelier flagships then other collections", () => {
    const glance = selectCatalogueGlance(12);
    assert.equal(glance.length, 12);
    assert.ok(glance.every((item) => item.publication === "published"));
    assert.ok(glance.filter((item) => item.collectionId === "atelier").length >= 6);
    assert.equal(glance[0]?.collectionId, "atelier");
    const otherCollections = new Set(
      glance.filter((item) => item.collectionId !== "atelier").map((item) => item.collectionId)
    );
    assert.ok(otherCollections.size >= 4);
  });

  it("only fans published Atelier looks in the hero", () => {
    const fan = catalogueHeroFanTemplates();
    assert.equal(fan.length, 3);
    assert.deepEqual(
      fan.map((item) => item.id),
      ["atelier-headliner-billboard", "atelier-editorial-vip", "atelier-carnival-ink"]
    );
    assert.ok(fan.every((item) => item.publication === "published" && item.collectionId === "atelier"));
  });

  it("locks gallery CSS classes and EN/FR/zh catalogue copy", () => {
    const css = readFileSync("src/components/ticketing-studio/ticket-catalogue.module.css", "utf8");
    for (const className of [
      ".hero",
      ".toolbar",
      ".railWrap",
      ".rail",
      ".railCard",
      ".grid",
      ".card",
      ".stage",
      ".blurb",
      ".formats",
      ".use",
      ".preview",
      ".save",
      ".empty",
      ".pager",
    ]) {
      assert.match(css, new RegExp(`\\${className}\\b`));
    }
    const keys = [
      "cat_title",
      "cat_intro",
      "cat_glance",
      "cat_step_choose",
      "cat_step_customize",
      "cat_step_sell",
      "cat_glance_hint",
      "cat_results",
      "cat_showing",
      "cat_open_preview_aria",
    ];
    for (const key of keys) {
      const row = EXTRA_TRANSLATIONS.find((item) => item.namespace === "ticketing" && item.key === key);
      assert.ok(row?.enValue, `missing EN ${key}`);
      assert.ok(row?.frValue, `missing FR ${key}`);
      assert.ok(ZH_MESSAGES[`ticketing.${key}`]?.trim(), `missing zh ticketing.${key}`);
    }
  });

  it("locks glance rail, dense grid, Use/Preview hrefs, and honest Atelier copy", () => {
    const client = readFileSync("src/components/ticketing-studio/ticket-catalogue-client.tsx", "utf8");
    assert.match(client, /glanceOpen = view === "all" && !q && !collectionId && !category/);
    assert.match(client, /styles\.railWrap/);
    assert.match(client, /data-ticket-catalogue-rail/);
    assert.match(client, /t\("ticketing\.cat_glance"\)/);
    assert.match(client, /styles\.grid/);
    assert.match(client, /data-ticket-catalogue-grid/);
    assert.match(client, /styles\.blurb/);
    assert.match(client, /styles\.formats/);
    assert.match(client, /\/tickets\/catalogue\/preview/);
    assert.match(client, /\/dashboard\/tickets\/preview/);
    assert.match(client, /\/dashboard\/ticketing\/studio\?template=/);
    assert.match(client, /\/auth\/login\?callbackUrl=/);
    assert.match(client, /collectionId === "elite"/);
    assert.match(client, /ticketing\.atelier_review_note/);
    assert.equal(client.includes("sm:grid-cols-2"), false);
    assert.equal(client.includes("xl:grid-cols-3"), false);
    assert.equal(client.includes("Loading templates…"), false);
    assert.equal(client.includes("Atelier flagships included"), false);
  });
});
