import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { PUBLIC_GRID_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

const DIRECTORY_PAGE_SIZE = PUBLIC_GRID_LIMIT * 2;

describe("public marketplace vendor directory", () => {
  it("keeps an empty directory on page 1 and clamps a page past the end", () => {
    assert.equal(PUBLIC_GRID_LIMIT, 12);
    assert.equal(DIRECTORY_PAGE_SIZE, 24);

    const emptyWindow = listWindow(4, DIRECTORY_PAGE_SIZE, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, DIRECTORY_PAGE_SIZE);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, DIRECTORY_PAGE_SIZE, 25);
    const past = paginatedResult([{ businessName: "kept" }], 25, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 25);
    assert.equal(past.limit, DIRECTORY_PAGE_SIZE);
    assert.equal(pastWindow.skip, DIRECTORY_PAGE_SIZE);
    assert.deepEqual(past.items, [{ businessName: "kept" }]);
  });

  it("counts active vendors before choosing the directory page", () => {
    const source = readFileSync(new URL("../vendor-directory.service.ts", import.meta.url), "utf8");
    const search = source.slice(source.indexOf("async search"), source.indexOf("async getCategories"));
    const availabilityAt = search.indexOf("vendorAvailability.findMany");
    const countAt = search.indexOf("prisma.vendor.count");
    const windowAt = search.indexOf("listWindow(filters.page ?? 1, directoryPageLimit(filters.limit), total)");
    const queryAt = search.indexOf("prisma.vendor.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.ok(availabilityAt >= 0 && availabilityAt < countAt, "availableDate must narrow the query before count");
    assert.match(search, /id: \{ notIn: blocked \}/);
    assert.equal(search.includes("vendors.filter"), false);
    assert.match(source, /const DIRECTORY_PAGE_SIZE = PUBLIC_GRID_LIMIT \* 2/);
    assert.match(source, /const DIRECTORY_LIMIT_CAP = 48/);
    assert.match(search, /skip: window\.skip/);
    assert.match(search, /take: window\.limit/);
    assert.match(search, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    assert.equal(search.includes("Promise.all"), false);
    assert.equal(search.includes("Math.ceil(total / limit)"), false);
    assert.equal(search.includes("skip: (page - 1)"), false);
    assert.equal(search.includes("listWindow(page, PUBLIC_GRID_LIMIT, total)"), false);
    assert.equal(search.includes("email"), false);
    assert.equal(search.includes("phone"), false);
    assert.equal(search.includes("token"), false);
    assert.equal(search.includes("password"), false);
    assert.equal(search.includes("retrieval"), false);

    const categories = source.slice(source.indexOf("async getCategories"));
    assert.equal(categories.includes("listWindow"), false);
  });

  it("builds an inclusive UTC day window for availableDate and rejects invalid input", async () => {
    const { availableDayBounds } = await import("../vendor-directory.service");
    const day = availableDayBounds("2026-12-20");
    assert.ok(day);
    assert.equal(day.start.toISOString(), "2026-12-20T00:00:00.000Z");
    assert.equal(day.end.toISOString(), "2026-12-20T23:59:59.999Z");
    assert.equal(availableDayBounds(""), null);
    assert.equal(availableDayBounds("not-a-date"), null);
  });

  it("returns one clamped page and keeps an empty page distinct from an empty directory", () => {
    const client = readFileSync(
      new URL("../../../app/marketplace/marketplace-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../../app/api/vendor-os/directory/route.ts", import.meta.url),
      "utf8"
    );
    const messages = readFileSync(
      new URL("../../../lib/i18n/extra-translations.ts", import.meta.url),
      "utf8"
    );

    assert.match(client, /usePagination\(PUBLIC_GRID_LIMIT \* 2\)/);
    assert.match(client, /Array\.isArray\(d\.data\.items\)/);
    assert.equal(client.includes("d.data.vendors"), false);
    assert.match(client, /const returnedPage = Number\(d\.data\.page\)/);
    assert.match(client, /Number\.isFinite\(returnedPage\) && returnedPage !== page/);
    assert.match(client, /setPage\(returnedPage\)/);
    assert.match(client, /vendors\.length === 0 && total === 0/);
    assert.match(client, /MarketplaceMatchBoard/);
    assert.match(client, /t\("marketplace\.empty_page"\)/);
    assert.match(messages, /key: "empty_page", enValue: "No vendors on this page\."/);
    assert.equal((client.match(/<PaginationBar/g) ?? []).length, 1);
    assert.match(client, /pages > 1 \? \([\s\S]*<PaginationBar/);
    assert.match(client, /limit=\{PUBLIC_GRID_LIMIT \* 2\}/);

    const directory = client.slice(
      client.indexOf("vendors.length === 0 && total === 0"),
      client.indexOf("marketplace.empty_page")
    );
    assert.match(directory, /MarketplaceMatchBoard/);
    assert.equal(directory.includes("PaginationBar"), false);
    assert.equal(directory.includes("empty_page"), false);
    assert.equal(directory.includes("email"), false);
    assert.equal(directory.includes("phone"), false);
    assert.equal(directory.includes("token"), false);
    assert.equal(directory.includes("password"), false);

    const get = route.slice(route.indexOf("export async function GET"));
    assert.match(get, /PUBLIC_GRID_LIMIT \* 2/);
    assert.equal(/limit: PUBLIC_GRID_LIMIT(?! \*)/.test(get), false);
    const payload = get.slice(get.lastIndexOf("return NextResponse.json"));
    assert.match(payload, /page: data\.page/);
    assert.match(payload, /pages: data\.pages/);
    assert.match(payload, /total: data\.total/);
    assert.match(payload, /limit: data\.limit/);
    assert.match(payload, /hasMore: data\.hasMore/);
    assert.match(payload, /items: data\.items\.map/);
    assert.match(payload, /toPublicVendorCard/);
    assert.equal(payload.includes("...data"), false);
    assert.equal(payload.includes("vendors:"), false);
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("phone"), false);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("password"), false);
    assert.equal(payload.includes("retrieval"), false);
  });
});
