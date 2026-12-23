import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PUBLIC_GRID_LIMIT, listWindow, paginatedResult } from "../../pagination";
import { listCataloguePage } from "../catalogue-query";
import type { CatalogTemplate } from "../catalogue";

function template(slug: string, category: CatalogTemplate["category"] = "Wedding"): CatalogTemplate {
  return {
    slug,
    name: slug,
    description: slug,
    category,
    style: "Classic",
    layoutSlug: slug,
    previewGradient: "from-white to-white",
    isPremium: false,
    features: [],
  };
}

describe("public invitation catalogue", () => {
  it("keeps an empty catalogue on page 1 and clamps a page past the end", () => {
    assert.equal(PUBLIC_GRID_LIMIT, 12);
    const emptyWindow = listWindow(4, PUBLIC_GRID_LIMIT, 0);
    const empty = listCataloguePage([], { page: 4 });
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, PUBLIC_GRID_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);
    assert.deepEqual(paginatedResult([], 0, emptyWindow.page, emptyWindow.limit).items, []);

    const wedding = Array.from({ length: 13 }, (_, index) => template(`template-${index + 1}`));
    const past = listCataloguePage([...wedding, template("funeral-aside", "Funeral")], { page: 9 });
    const pastWindow = listWindow(9, PUBLIC_GRID_LIMIT, 13);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 13);
    assert.equal(past.limit, PUBLIC_GRID_LIMIT);
    assert.equal(pastWindow.skip, PUBLIC_GRID_LIMIT);
    assert.deepEqual(
      past.items.map((item) => item.slug),
      ["template-13"]
    );
    assert.equal(past.items.some((item) => item.category === "Funeral"), false);
  });

  it("counts the filtered catalogue before choosing the page", () => {
    const source = readFileSync(new URL("../catalogue-query.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("export function listCataloguePage"));
    const countAt = list.indexOf("const total = matched.length");
    const windowAt = list.indexOf("listWindow(page, PUBLIC_GRID_LIMIT, total)");
    const sliceAt = list.indexOf("matched.slice(window.skip, window.skip + window.limit)");
    assert.ok(countAt >= 0 && windowAt > countAt && sliceAt > windowAt);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    assert.equal(list.includes("email"), false);
    assert.equal(list.includes("token"), false);
    assert.equal(list.includes("password"), false);

    const cursor = source.slice(
      source.indexOf("export function queryCatalog"),
      source.indexOf("export type CatalogueBrowseInput")
    );
    assert.equal(cursor.includes("listWindow"), false);

    const page = readFileSync(
      new URL("../../../app/invitations/catalogue/page.tsx", import.meta.url),
      "utf8"
    );
    assert.match(page, /searchParams: Promise</);
    assert.match(page, /listCataloguePage\(templates,/);
    assert.match(page, /items=\{listed\.items\}/);
    assert.match(page, /page=\{listed\.page\}/);
    assert.match(page, /pages=\{listed\.pages\}/);
    assert.match(page, /total=\{listed\.total\}/);
    assert.match(page, /limit=\{listed\.limit\}/);
    assert.equal(page.includes("templates={templates}"), false);
    const payload = page.slice(page.indexOf("listCataloguePage"));
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("password"), false);
  });

  it("shows an empty catalogue separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../app/invitations/catalogue/catalogue-client.tsx", import.meta.url),
      "utf8"
    );
    assert.match(client, /No templates in this catalogue yet\./);
    assert.match(client, /No templates on this page\./);
    assert.match(client, /No templates match your filters\./);
    assert.match(client, /items\.map/);
    assert.equal(client.includes("paginateList"), false);
    assert.equal(client.includes("getBrowseCatalogTemplates"), false);
    assert.equal(client.includes("visibleCount"), false);
    assert.match(client, /if \(requestedPage === returned\) return/);
    assert.match(client, /setParams\(\{ page: returned <= 1 \? null : String\(returned\) \}, false\)/);
    assert.match(client, /pages > 1/);
    assert.match(client, /Previous/);
    assert.match(client, /Next/);
    const shown = client.slice(
      client.indexOf("No templates in this catalogue yet."),
      client.indexOf("pages > 1")
    );
    assert.equal(shown.includes("email"), false);
    assert.equal(shown.includes("token"), false);
    assert.equal(shown.includes("password"), false);
  });
});
