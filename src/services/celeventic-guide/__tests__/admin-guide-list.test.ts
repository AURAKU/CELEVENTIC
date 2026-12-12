import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { ADMIN_TABLE_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("admin guide list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(ADMIN_TABLE_LIMIT, 20);
    const emptyWindow = listWindow(4, ADMIN_TABLE_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, ADMIN_TABLE_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, ADMIN_TABLE_LIMIT, 21);
    const past = paginatedResult([{ title: "kept" }], 21, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 21);
    assert.equal(past.limit, ADMIN_TABLE_LIMIT);
    assert.equal(pastWindow.skip, ADMIN_TABLE_LIMIT);
    assert.deepEqual(past.items, [{ title: "kept" }]);
  });

  it("counts guides before choosing the page", () => {
    const source = readFileSync(new URL("../guide.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listAdminGuides"),
      source.indexOf("export async function getAdminGuide")
    );
    const countAt = list.indexOf("helpGuide.count");
    const windowAt = list.indexOf("listWindow(page, safeLimit, total)");
    const queryAt = list.indexOf("helpGuide.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ sortOrder: "asc" }, \{ updatedAt: "desc" }, \{ id: "asc" }\]/);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    assert.equal(list.includes("include: { steps:"), false);
    const query = list.slice(queryAt, list.indexOf("return paginatedResult"));
    assert.equal(query.includes("email"), false);
    assert.equal(query.includes("token"), false);
    assert.equal(query.includes("password"), false);

    const published = source.slice(
      source.indexOf("export async function listPublicGuides"),
      source.indexOf("export async function getPublicGuideBySlug")
    );
    assert.equal(published.includes("listWindow"), false);

    const one = source.slice(
      source.indexOf("export async function getAdminGuide"),
      source.indexOf("export async function createAdminGuide")
    );
    assert.equal(one.includes("listWindow"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../app/admin/guides/admin-guides-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../../app/api/admin/guides/route.ts", import.meta.url),
      "utf8"
    );

    assert.match(client, /No guides yet\./);
    assert.match(client, /No guides on this page\./);
    assert.match(client, /\/api\/admin\/guides\?page=\$\{page\}/);
    assert.match(client, /setGuides\(items\)/);
    assert.equal(client.includes("data.guides"), false);
    assert.match(client, /setPage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(client, /setPage\(1\)/);
    assert.match(client, /pages > 1/);
    assert.match(client, /Previous/);
    assert.match(client, /Next/);
    const shown = client.slice(client.indexOf("No guides yet."), client.indexOf("pages > 1"));
    assert.equal(shown.includes("email"), false);
    assert.equal(shown.includes("token"), false);
    assert.equal(shown.includes("password"), false);

    const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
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
