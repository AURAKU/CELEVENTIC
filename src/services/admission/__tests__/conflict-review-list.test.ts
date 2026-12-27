import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONFLICT_REVIEW_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("conflict review list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(CONFLICT_REVIEW_LIMIT, 8);
    const emptyWindow = listWindow(4, CONFLICT_REVIEW_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, CONFLICT_REVIEW_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, CONFLICT_REVIEW_LIMIT, 9);
    const past = paginatedResult([{ id: "kept" }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, CONFLICT_REVIEW_LIMIT);
    assert.equal(pastWindow.skip, CONFLICT_REVIEW_LIMIT);
    assert.deepEqual(past.items, [{ id: "kept" }]);
  });

  it("counts review passes before choosing the page", () => {
    const source = readFileSync(new URL("../offline-admission.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listConflictPage"),
      source.indexOf("export async function listConflicts")
    );
    const countAt = list.indexOf("prisma.guestPass.count");
    const windowAt = list.indexOf("listWindow(page, CONFLICT_REVIEW_LIMIT, total)");
    const queryAt = list.indexOf("prisma.guestPass.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ updatedAt: "desc" }, \{ id: "asc" }\]/);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    const query = list.slice(queryAt, list.indexOf("paginatedResult"));
    assert.equal(query.includes("tokenHash"), false);
    assert.equal(query.includes("tokenNonce"), false);
    assert.equal(query.includes("tokenPrefix"), false);
    assert.equal(query.includes("retrievalKey"), false);
    assert.equal(query.includes("qrToken"), false);
    assert.equal(query.includes("email"), false);

    const reconcile = source.slice(
      source.indexOf("export async function reconcileOfflineAdmissions"),
      source.indexOf("async function recordOffline")
    );
    assert.equal(reconcile.includes("listWindow"), false);
    assert.equal(reconcile.includes("listConflictPage"), false);

    const resolve = source.slice(source.indexOf("export async function resolveConflict"));
    assert.match(resolve, /applyPassAdmission/);
    assert.equal(resolve.includes("listWindow"), false);
    assert.equal(resolve.includes("listConflictPage"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/admission/admission-conflict-review.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../../app/api/admission/conflicts/route.ts", import.meta.url),
      "utf8"
    );
    const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
    assert.match(client, /qr_admission\.review_empty/);
    assert.match(client, /qr_admission\.review_empty_page/);
    const copy = readFileSync(new URL("../../../lib/i18n/extra-translations.ts", import.meta.url), "utf8");
    assert.match(copy, /key: "review_empty", enValue: "No scans waiting for review\."/);
    assert.match(copy, /key: "review_empty_page", enValue: "No scans on this page\."/);
    assert.match(client, /page: String\(nextPage\)/);
    assert.match(client, /setPage\(returnedPage\)/);
    assert.match(client, /onPageChange=\{setPage\}/);
    assert.match(client, /CONFLICT_REVIEW_LIMIT/);
    assert.match(client, /fetch\(`\/api\/admission\/conflicts\?\$\{params\}`/);
    assert.equal(client.includes("tokenHash"), false);
    assert.equal(client.includes("retrievalKey"), false);
    assert.equal(client.includes("qrToken"), false);
    assert.equal(client.includes("email"), false);
    assert.match(get, /parsePaginationFromUrl/);
    assert.match(get, /listConflictPage\(eventId, page\)/);
    assert.equal(get.includes("listConflicts("), false);
  });
});
