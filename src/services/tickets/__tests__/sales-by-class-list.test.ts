import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { listWindow } from "../../../lib/pagination";
import { buildTicketCommandCenter, remainingTicketInventory } from "../../../lib/tickets/command-center";

describe("sales by class list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    const empty = listWindow(4, 20, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.skip, 0);
    const past = listWindow(9, 20, 21);
    assert.equal(past.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.skip, 20);
    assert.equal(past.limit, 20);
  });

  it("sums remaining seats across every class, including classes outside the page", () => {
    assert.equal(remainingTicketInventory([]), 0);
    assert.equal(
      remainingTicketInventory([
        { maxQuantity: 10, soldCount: 12, count: 2 },
        { maxQuantity: 5, soldCount: 1, count: 1 },
      ]),
      4
    );
    assert.equal(
      remainingTicketInventory([
        { maxQuantity: 10, soldCount: 2, count: 1 },
        { maxQuantity: null, soldCount: 0, count: 1 },
      ]),
      null
    );

    const snapshot = buildTicketCommandCenter({
      grossSales: 0,
      refundedSales: 0,
      discountAmount: 0,
      pendingPaymentAmount: 0,
      pendingPaymentCount: 0,
      cancelledOrderCount: 0,
      expiredOrderCount: 0,
      successfulCollections: 0,
      refundRequiredCases: 0,
      issuedAdmissions: 0,
      activeReservations: 0,
      checkedInGuests: 0,
      remainingInventory: 40,
      classPerformance: [{ name: "Gate", offerClass: "GENERAL_ADMISSION", sold: 1, capacity: 2, remaining: 1 }],
      salesOverTime: [],
      gateActivity: [],
      salesChannels: [],
      salesChannelsComplete: true,
      issuedAdmissionsComplete: true,
    });
    assert.equal(snapshot.remainingInventory, 40);
    assert.equal(snapshot.fees, null);
    assert.equal("commission" in snapshot, false);
  });

  it("counts ticket classes before choosing the page", () => {
    const source = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("async getEventStats"), source.indexOf("async purchaseTicket"));
    const countAt = list.indexOf("prisma.ticket.count");
    const windowAt = list.indexOf("listWindow");
    const queryAt = list.indexOf("prisma.ticket.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /paginatedResult\(classItems, ticketTotal, window\.page, window\.limit\)/);
    assert.equal(list.includes('findMany({ where: { eventId, status: { not: "CANCELLED" } } })'), false);
    const classQuery = list.slice(queryAt, list.indexOf("prisma.ticketOrder.findMany"));
    assert.equal(classQuery.includes("qrToken"), false);
    assert.match(classQuery, /offerClass: true/);
    assert.match(list, /remainingInventory/);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/dashboard/ticketing-studio-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(new URL("../../../app/api/tickets/stats/route.ts", import.meta.url), "utf8");
    assert.match(client, /t\("dashboard\.tix_no_classes"\)/);
    assert.match(client, /t\("dashboard\.tix_no_classes_page"\)/);
    assert.match(client, /\/api\/tickets\/stats\?\$\{statsParams\}/);
    assert.match(client, /setClassPage\(returned\)/);
    assert.match(client, /salesByClass/);
    assert.match(client, /onPageChange=\{setClassPage\}/);
    assert.match(route, /getEventStats\(eventId, page, limit/);
    assert.match(route, /parsePaginationFromUrl/);
  });
});
