import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { ADMIN_TABLE_LIMIT, MAX_LIMIT } from "../../../lib/pagination";

describe("ticket order list bounds", () => {
  it("clamps organizer order pages so a runaway limit cannot unbounded-scan TicketOrder", () => {
    assert.ok(MAX_LIMIT <= 100);
    assert.equal(ADMIN_TABLE_LIMIT, 20);

    const source = readFileSync(new URL("../ticket.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("async getEventOrders"),
      source.indexOf("async getEventStats")
    );
    assert.match(list, /safeLimit\s*=\s*Math\.min\(MAX_LIMIT/);
    assert.match(list, /listWindow\(page, safeLimit, total\)/);
    assert.match(list, /prisma\.ticketOrder\.count/);
    assert.match(list, /prisma\.ticketOrder\.findMany/);
    assert.match(list, /skip:\s*window\.skip/);
    assert.match(list, /take:\s*window\.limit/);
    assert.match(list, /paginatedResult\(/);
    assert.equal(list.includes("take: limit"), false);
    assert.equal(/\btake:\s*limit\b/.test(list), false);

    const route = readFileSync(
      new URL("../../../app/api/tickets/orders/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(route, /parsePaginationFromUrl/);
    assert.match(route, /getEventOrders\(eventId, page, limit\)/);
  });
});
