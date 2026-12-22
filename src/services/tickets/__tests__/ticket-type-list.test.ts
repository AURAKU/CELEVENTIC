import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { TICKET_TYPE_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("ticket type list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(TICKET_TYPE_LIMIT, 8);
    const emptyWindow = listWindow(4, TICKET_TYPE_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, TICKET_TYPE_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, TICKET_TYPE_LIMIT, 9);
    const past = paginatedResult([{ id: "kept" }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, TICKET_TYPE_LIMIT);
    assert.equal(pastWindow.skip, TICKET_TYPE_LIMIT);
    assert.deepEqual(past.items, [{ id: "kept" }]);
  });

  it("counts ticket types before choosing the page", () => {
    const source = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("async getEventTicketPage"),
      source.indexOf("async publishTicket")
    );
    const countAt = list.indexOf("prisma.ticket.count");
    const windowAt = list.indexOf("listWindow(page, TICKET_TYPE_LIMIT, total)");
    const queryAt = list.indexOf("prisma.ticket.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ price: "asc" }, { id: "asc" }\]/);
    assert.match(list, /price: ticket\.price\.toString\(\)/);
    assert.match(list, /paginatedResult\(/);
    const query = list.slice(queryAt, list.indexOf("paginatedResult"));
    assert.equal(query.includes("qrToken"), false);
    assert.equal(query.includes("retrievalKey"), false);
    assert.equal(query.includes("buyerEmail"), false);
    assert.equal(query.includes("email"), false);

    const purchase = source.slice(
      source.indexOf("private async purchaseTicketOnce"),
      source.indexOf("async confirmPurchase")
    );
    assert.equal(purchase.includes("getEventTicketPage"), false);
    assert.equal(purchase.includes("TICKET_TYPE_LIMIT"), false);
    const publicList = source.slice(
      source.indexOf("async getPublicEventTickets"),
      source.indexOf("async getEventOrders")
    );
    assert.equal(publicList.includes("listWindow"), false);
    assert.equal(publicList.includes("TICKET_TYPE_LIMIT"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/dashboard/ticketing-studio-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(new URL("../../../app/api/tickets/route.ts", import.meta.url), "utf8");
    const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
    assert.match(client, /t\("dashboard\.tix_none"\)/);
    assert.match(client, /t\("dashboard\.tix_none_page"\)/);
    assert.match(client, /ticketParams\.set\("page", String\(ticketPage\)\)/);
    assert.match(client, /setTicketPage\(returnedTicket\)/);
    assert.match(client, /onPageChange=\{setTicketPage\}/);
    assert.match(client, /TICKET_TYPE_LIMIT/);
    assert.match(client, /fetch\(`\/api\/tickets\?\$\{ticketParams\}`\)/);
    assert.equal(client.includes("useClientPagination(tickets"), false);
    assert.match(get, /parsePaginationFromUrl/);
    assert.match(get, /getEventTicketPage\(eventId, page\)/);
    assert.equal(get.includes("getEventTickets("), false);
  });
});
