import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PROMO_LIST_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("promo code list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(PROMO_LIST_LIMIT, 8);
    const emptyWindow = listWindow(4, PROMO_LIST_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, PROMO_LIST_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, PROMO_LIST_LIMIT, 9);
    const past = paginatedResult(["kept"], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, PROMO_LIST_LIMIT);
    assert.equal(pastWindow.skip, PROMO_LIST_LIMIT);
    assert.deepEqual(past.items, ["kept"]);
  });

  it("counts promo codes before choosing the page", () => {
    const source = readFileSync(new URL("../../../lib/tickets/promo-storage.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listTicketPromoPage"),
      source.indexOf("export async function createTicketPromo")
    );
    const ensureAt = list.indexOf("ensureTicketPromosImported");
    const countAt = list.indexOf("prisma.ticketPromo.count");
    const windowAt = list.indexOf("listWindow(page, PROMO_LIST_LIMIT, total)");
    const queryAt = list.indexOf("prisma.ticketPromo.findMany");
    assert.ok(ensureAt >= 0 && countAt > ensureAt && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /paginatedResult\(rows\.map\(toRecord\), total, window\.page, window\.limit\)/);
    assert.equal(list.includes("listTicketPromos("), false);
    const query = list.slice(queryAt, list.indexOf("paginatedResult"));
    assert.equal(query.includes("buyerEmail"), false);
    assert.equal(query.includes("qrToken"), false);
    assert.equal(query.includes("retrievalKey"), false);

    const ensureFn = source.slice(
      source.indexOf("export async function ensureTicketPromosImported"),
      source.indexOf("export async function listTicketPromos")
    );
    assert.match(ensureFn, /prisma\.ticketPromo\.count/);
    assert.match(ensureFn, /importLegacyTicketPromos/);

    const fullList = source.slice(
      source.indexOf("export async function listTicketPromos"),
      source.indexOf("export async function listTicketPromoPage")
    );
    assert.match(fullList, /take:\s*500/);

    const service = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const purchase = service.slice(
      service.indexOf("private async purchaseTicketOnce"),
      service.indexOf("async confirmPurchase")
    );
    assert.match(purchase, /await ensureTicketPromosImported\(ticketMeta\.eventId\)/);
    assert.equal(purchase.includes("listTicketPromos("), false);
    assert.equal(purchase.includes("listTicketPromoPage"), false);
    assert.equal(purchase.includes("listWindow"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/dashboard/ticketing-studio-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(new URL("../../../app/api/tickets/promos/route.ts", import.meta.url), "utf8");
    assert.match(client, /t\("dashboard\.tix_no_promos"\)/);
    assert.match(client, /t\("dashboard\.tix_no_promos_page"\)/);
    assert.match(client, /promoParams\.set\("page", String\(promoPage\)\)/);
    assert.match(client, /setPromoPage\(returnedPromo\)/);
    assert.match(client, /onPageChange=\{setPromoPage\}/);
    assert.match(client, /PROMO_LIST_LIMIT/);
    assert.match(client, /fetch\(`\/api\/tickets\/promos\?\$\{promoParams\}`\)/);
    assert.equal(client.includes("useClientPagination(promos"), false);
    assert.match(route, /parsePaginationFromUrl/);
    assert.match(route, /listTicketPromoPage\(eventId, page\)/);
    assert.equal(route.includes("listTicketPromos("), false);
  });
});
