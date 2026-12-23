import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SALES_DATE_LIMIT, listWindow } from "../../../lib/pagination";

describe("sales by date list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(SALES_DATE_LIMIT, 7);
    const empty = listWindow(4, SALES_DATE_LIMIT, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.skip, 0);
    assert.equal(empty.limit, SALES_DATE_LIMIT);
    const past = listWindow(9, SALES_DATE_LIMIT, 8);
    assert.equal(past.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.skip, SALES_DATE_LIMIT);
    assert.equal(past.limit, SALES_DATE_LIMIT);
  });

  it("counts paid sales days before choosing the page", () => {
    const source = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("async getEventStats"), source.indexOf("async purchaseTicket"));
    const countAt = list.indexOf('COUNT(DISTINCT substr("createdAt", 1, 10))');
    const windowAt = list.indexOf("listWindow(datePage, SALES_DATE_LIMIT, dayTotal)");
    const queryAt = list.indexOf("GROUP BY substr(\"createdAt\", 1, 10)");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /LIMIT \$\{dateWindow\.limit\} OFFSET \$\{dateWindow\.skip\}/);
    assert.match(list, /paginatedResult\(dayItems, dayTotal, dateWindow\.page, dateWindow\.limit\)/);
    assert.match(list, /salesByDate,/);
    assert.equal(list.includes("toISOString().slice(0, 10)"), false);
    assert.equal(list.includes("salesByDay"), false);
    const dateQuery = list.slice(countAt, list.indexOf("paginatedResult(dayItems"));
    assert.equal(dateQuery.includes("buyerEmail"), false);
    assert.equal(dateQuery.includes("qrToken"), false);
    assert.equal(dateQuery.includes("retrievalKey"), false);
    const revenueAt = list.indexOf("revenue._sum.totalAmount");
    assert.ok(revenueAt >= 0 && revenueAt < windowAt);
    assert.match(list, /grossSales,/);
    assert.equal(list.includes("dayItems.reduce"), false);
    assert.match(list, /"status" = 'PAID'/);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/dashboard/ticketing-studio-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(new URL("../../../app/api/tickets/stats/route.ts", import.meta.url), "utf8");
    assert.match(client, /t\("dashboard\.tix_no_days"\)/);
    assert.match(client, /t\("dashboard\.tix_no_days_page"\)/);
    assert.match(client, /statsParams\.set\("datePage", String\(salesDayPage\)\)/);
    assert.match(client, /setSalesDayPage\(returnedDate\)/);
    assert.match(client, /salesByDate/);
    assert.match(client, /onPageChange=\{setSalesDayPage\}/);
    assert.match(client, /SALES_DATE_LIMIT/);
    assert.equal(client.includes("salesDayPage * 7"), false);
    assert.equal(client.includes("Date totals cover the latest 500 paid orders."), false);
    assert.match(route, /datePage/);
    assert.match(route, /getEventStats\(eventId, page, limit, datePage, channelPage\)/);
    assert.match(route, /parsePaginationFromUrl/);
  });
});
