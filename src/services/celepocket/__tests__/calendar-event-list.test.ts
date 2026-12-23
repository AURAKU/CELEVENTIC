import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { CALENDAR_EVENT_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("celepocket calendar event list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(CALENDAR_EVENT_LIMIT, 8);
    const emptyWindow = listWindow(4, CALENDAR_EVENT_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, CALENDAR_EVENT_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, CALENDAR_EVENT_LIMIT, 9);
    const past = paginatedResult([{ title: "kept" }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, CALENDAR_EVENT_LIMIT);
    assert.equal(pastWindow.skip, CALENDAR_EVENT_LIMIT);
    assert.deepEqual(past.items, [{ title: "kept" }]);
  });

  it("counts events in the view before choosing the page", () => {
    const source = readFileSync(new URL("../calendar.service.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("async listView("), source.indexOf("async cancel("));
    const countAt = list.indexOf("celePocketCalendarEvent.count");
    const windowAt = list.indexOf("listWindow(input.page ?? 1, CALENDAR_EVENT_LIMIT, total)");
    const queryAt = list.indexOf("celePocketCalendarEvent.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ startsAt: "asc" }, \{ id: "asc" }\]/);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    const query = list.slice(queryAt, list.indexOf("return {"));
    assert.equal(query.includes("idempotencyKey"), false);
    assert.equal(query.includes("email"), false);
    assert.equal(query.includes("token"), false);
    assert.equal(query.includes("password"), false);
    assert.equal(list.includes("take: 500"), false);

    const conflicts = source.slice(source.indexOf("async findConflicts("), source.indexOf("async listView("));
    assert.match(conflicts, /take: 20/);
    assert.equal(conflicts.includes("listWindow"), false);
    assert.equal(conflicts.includes("CALENDAR_EVENT_LIMIT"), false);

    const accounts = source.slice(source.indexOf("async listProviderAccounts("));
    assert.equal(accounts.includes("listWindow"), false);
    assert.equal(accounts.includes("CALENDAR_EVENT_LIMIT"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../app/dashboard/celepocket/calendar/calendar-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../../app/api/v2/celepocket/calendar/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(client, /No events in this \{view\} view\./);
    assert.match(client, /No events on this page\./);
    assert.match(client, /\/api\/v2\/celepocket\/calendar\?view=\$\{view\}&page=\$\{page\}/);
    assert.match(client, /setPage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(client, /setPage\(1\)/);
    assert.match(client, /pages > 1/);
    assert.match(client, /Previous/);
    assert.match(client, /Next/);
    const shown = client.slice(client.indexOf("No events in this {view} view."), client.indexOf("Provider accounts"));
    assert.equal(shown.includes("idempotencyKey"), false);
    assert.equal(shown.includes("email"), false);
    assert.equal(shown.includes("token"), false);
    assert.equal(shown.includes("password"), false);

    const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
    assert.match(get, /searchParams\.get\("page"\)/);
    assert.match(get, /page: data\.page/);
    assert.match(get, /pages: data\.pages/);
    assert.match(get, /total: data\.total/);
    assert.match(get, /limit: data\.limit/);
    assert.match(get, /items: data\.items/);
    const payload = get.slice(get.lastIndexOf("return NextResponse.json"));
    assert.equal(payload.includes("idempotencyKey"), false);
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("password"), false);
  });
});
