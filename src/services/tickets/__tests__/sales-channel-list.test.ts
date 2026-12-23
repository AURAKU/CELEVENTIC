import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { SALES_CHANNEL_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("promoter channel list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(SALES_CHANNEL_LIMIT, 8);
    const emptyWindow = listWindow(4, SALES_CHANNEL_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, SALES_CHANNEL_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, SALES_CHANNEL_LIMIT, 9);
    const past = paginatedResult([{ channel: "direct", orders: 1 }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, SALES_CHANNEL_LIMIT);
    assert.equal(pastWindow.skip, SALES_CHANNEL_LIMIT);
    assert.deepEqual(past.items, [{ channel: "direct", orders: 1 }]);
    assert.equal("commission" in past, false);
  });

  it("counts promoter channels before choosing the page", () => {
    const source = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("async getEventStats"), source.indexOf("async purchaseTicket"));
    const countAt = list.indexOf("COUNT(DISTINCT CASE");
    const windowAt = list.indexOf("listWindow(channelPage, SALES_CHANNEL_LIMIT, channelTotal)");
    const queryAt = list.indexOf("LIMIT ${channelWindow.limit} OFFSET ${channelWindow.skip}");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /THEN 'direct'/);
    assert.match(list, /ORDER BY orders DESC, channel COLLATE NOCASE ASC/);
    assert.match(list, /paginatedResult\(channelItems, channelTotal, channelWindow\.page, channelWindow\.limit\)/);
    assert.match(list, /salesByChannel,/);
    assert.equal(list.includes("salesChannelsFromOrders"), false);
    const channelQuery = list.slice(countAt, list.indexOf("paginatedResult(channelItems"));
    assert.equal(channelQuery.includes("buyerEmail"), false);
    assert.equal(channelQuery.includes("qrToken"), false);
    assert.equal(channelQuery.includes("retrievalKey"), false);
    assert.equal(channelQuery.includes("commission"), false);
    const purchase = source.slice(source.indexOf("private async purchaseTicketOnce"), source.indexOf("async confirmPurchase"));
    assert.equal(purchase.includes("channelWindow"), false);
    assert.equal(purchase.includes("SALES_CHANNEL_LIMIT"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../components/dashboard/ticketing-studio-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(new URL("../../../app/api/tickets/stats/route.ts", import.meta.url), "utf8");
    assert.match(client, /t\("dashboard\.tix_no_channels"\)/);
    assert.match(client, /t\("dashboard\.tix_no_channels_page"\)/);
    assert.match(client, /statsParams\.set\("channelPage", String\(channelPage\)\)/);
    assert.match(client, /setChannelPage\(returnedChannel\)/);
    assert.match(client, /salesByChannel/);
    assert.match(client, /onPageChange=\{setChannelPage\}/);
    assert.match(client, /SALES_CHANNEL_LIMIT/);
    assert.equal(client.includes("commandCenter.salesChannels"), false);
    assert.equal(client.includes("Channel counts cover the latest 500 paid orders."), false);
    assert.equal(client.includes("commission"), false);
    assert.match(route, /channelPage/);
    assert.match(route, /getEventStats\(eventId, page, limit, datePage, channelPage\)/);
    assert.match(route, /parsePaginationFromUrl/);
  });
});
