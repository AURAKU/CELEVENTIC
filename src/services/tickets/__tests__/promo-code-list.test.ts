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
    const countAt = list.indexOf("prisma.ticketPromo.count");
    const importAt = list.indexOf("importLegacyTicketPromos");
    const windowAt = list.indexOf("listWindow(page, PROMO_LIST_LIMIT, total)");
    const queryAt = list.indexOf("prisma.ticketPromo.findMany");
    assert.ok(countAt >= 0 && importAt > countAt && windowAt > importAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /paginatedResult\(rows\.map\(toRecord\), total, window\.page, window\.limit\)/);
    assert.equal(list.includes("listTicketPromos("), false);
    const query = list.slice(queryAt, list.indexOf("paginatedResult"));
    assert.equal(query.includes("buyerEmail"), false);
    assert.equal(query.includes("qrToken"), false);
    assert.equal(query.includes("retrievalKey"), false);

    const service = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const purchase = service.slice(
      service.indexOf("private async purchaseTicketOnce"),
      service.indexOf("async confirmPurchase")
    );
    assert.match(purchase, /await listTicketPromos\(ticketMeta\.eventId\)/);
    assert.equal(purchase.includes("listTicketPromoPage"), false);
    assert.equal(purchase.includes("listWindow"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/dashboard/ticketing-studio-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(new URL("../../../app/api/tickets/promos/route.ts", import.meta.url), "utf8");
    assert.match(client, /No promo codes yet\./);
    assert.match(client, /No promo codes on this page\./);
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
