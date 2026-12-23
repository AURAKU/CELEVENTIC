import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PUBLIC_GRID_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("public guide directory", () => {
  it("keeps an empty directory on page 1 and clamps a page past the end", () => {
    assert.equal(PUBLIC_GRID_LIMIT, 12);
    const emptyWindow = listWindow(4, PUBLIC_GRID_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, PUBLIC_GRID_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, PUBLIC_GRID_LIMIT, 13);
    const past = paginatedResult([{ title: "kept" }], 13, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 13);
    assert.equal(past.limit, PUBLIC_GRID_LIMIT);
    assert.equal(pastWindow.skip, PUBLIC_GRID_LIMIT);
    assert.deepEqual(past.items, [{ title: "kept" }]);
  });

  it("counts published guides before choosing the directory page", () => {
    const source = readFileSync(new URL("../guide.service.ts", import.meta.url), "utf8");
    const visibility = source.slice(
      source.indexOf("function publicGuideWhere"),
      source.indexOf("function publicGuideSearchWhere")
    );
    assert.match(visibility, /status: "PUBLISHED"/);
    assert.match(visibility, /adminOnly: false/);
    const presence = source.slice(
      source.indexOf("async function catalogCardsAbsentFromDatabase"),
      source.indexOf("async function loadPublicGuidePage")
    );
    assert.match(presence, /slug: \{ in: catalogSlugs \}/);
    assert.match(presence, /take: catalogSlugs\.length/);
    assert.equal(presence.includes("status:"), false);
    const cardSelect = source.slice(
      source.indexOf("const publicGuideCardSelect"),
      source.indexOf("async function catalogCardsAbsentFromDatabase")
    );
    assert.match(cardSelect, /_count: \{ select: \{ steps: true \} \}/);
    assert.match(cardSelect, /thumbnailUrl: true/);
    assert.equal(cardSelect.includes("body: true"), false);
    const list = source.slice(
      source.indexOf("async function loadPublicGuidePage"),
      source.indexOf("export async function listPublicGuideCategories")
    );
    const countAt = list.indexOf("helpGuide.count");
    const windowAt = list.indexOf("listWindow(page, PUBLIC_GRID_LIMIT, total)");
    const queryAt = list.indexOf("helpGuide.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[\{ featured: "desc" \}, \{ sortOrder: "asc" \}, \{ title: "asc" \}, \{ id: "asc" \}\]/);
    assert.match(list, /select: publicGuideCardSelect/);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    assert.equal(list.includes("include: { steps:"), false);
    assert.equal(list.includes("ADMIN_TABLE_LIMIT"), false);
    const query = list.slice(queryAt, list.indexOf("return paginatedResult"));
    assert.equal(query.includes("email"), false);
    assert.equal(query.includes("token"), false);
    assert.equal(query.includes("password"), false);
    assert.equal(query.includes("body:"), false);
    assert.equal(list.includes("merged.slice"), false);

    const detail = source.slice(
      source.indexOf("export async function getPublicGuideBySlug"),
      source.indexOf("async function searchPublicGuidePage")
    );
    assert.equal(detail.includes("listWindow"), false);

    const search = source.slice(
      source.indexOf("async function searchPublicGuidePage"),
      source.indexOf("export async function getRelatedPublicGuides")
    );
    assert.match(search, /publicGuideWhere\(opts\)/);
    assert.match(search, /publicGuideSearchWhere/);
    assert.match(search, /loadPublicGuidePage\(opts, where, page\)/);
    assert.equal(search.includes("helpGuide.findMany"), false);
    assert.equal(search.includes("merged.slice"), false);
    assert.equal(search.includes("include: { steps:"), false);
    assert.equal(search.includes("body:"), false);

    const admin = source.slice(
      source.indexOf("export async function listAdminGuides"),
      source.indexOf("export async function getAdminGuide")
    );
    assert.match(admin, /ADMIN_TABLE_LIMIT/);
    assert.equal(admin.includes("PUBLIC_GRID_LIMIT"), false);
  });

  it("shows an empty directory separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/celeventic-guide/guide-home-client.tsx", import.meta.url),
      "utf8"
    );
    const home = readFileSync(
      new URL("../../../components/celeventic-guide/celeventic-guide-home.tsx", import.meta.url),
      "utf8"
    );
    const page = readFileSync(new URL("../../../app/guide/page.tsx", import.meta.url), "utf8");
    const route = readFileSync(new URL("../../../app/api/guides/search/route.ts", import.meta.url), "utf8");

    assert.match(client, /guide\.empty_directory/);
    assert.match(client, /guide\.empty_page/);
    assert.match(client, /guide\.load_error/);
    assert.match(client, /role="alert"/);
    assert.match(client, /history\.replaceState/);
    assert.match(client, /\/api\/guides\/search\?page=\$\{page\}&limit=\$\{PUBLIC_GRID_LIMIT\}/);
    assert.match(client, /filters\.set\("locale", locale\)/);
    assert.match(client, /setGuides\(items\)/);
    assert.equal(client.includes("data.guides"), false);
    assert.equal(client.includes(".slice((page - 1)"), false);
    assert.match(client, /setPage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(client, /setPage\(1\)/);
    assert.match(client, /pages > 1/);
    assert.match(client, /invite\.previous/);
    assert.match(client, /common\.next/);
    const shown = client.slice(client.indexOf("guide.empty_directory"), client.indexOf("pages > 1"));
    assert.equal(shown.includes("email"), false);
    assert.equal(shown.includes("token"), false);
    assert.equal(shown.includes("password"), false);

    assert.match(home, /countUnseededPublicCatalogGuides/);
    assert.match(home, /unseeded > 0/);
    assert.match(home, /directory\.items\.map/);
    assert.match(home, /initialPage=\{directory\.page\}/);
    assert.match(home, /initialQuery=/);
    assert.match(home, /initialCategory=/);
    assert.match(page, /searchParams: Promise<\{ page\?: string; q\?: string; role\?: string; category\?: string; topic\?: string \}>/);
    assert.match(page, /<CeleventicGuideHome page=\{page\} q=\{q\} role=\{role\} category=\{category \?\? topic\} \/>/);

    const get = route.slice(route.indexOf("export async function GET"));
    assert.match(get, /searchParams\.get\("page"\)/);
    assert.match(get, /data\.total === 0/);
    assert.match(get, /page: data\.page/);
    assert.match(get, /pages: data\.pages/);
    assert.match(get, /total: data\.total/);
    assert.match(get, /limit: data\.limit/);
    assert.match(get, /items: data\.items/);
    const payload = get.slice(get.lastIndexOf("return NextResponse.json"));
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("password"), false);
  });
});
