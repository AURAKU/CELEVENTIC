import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MEMORIAL_TIMELINE_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("memorial life timeline", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(MEMORIAL_TIMELINE_LIMIT, 8);
    const emptyWindow = listWindow(4, MEMORIAL_TIMELINE_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, MEMORIAL_TIMELINE_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, MEMORIAL_TIMELINE_LIMIT, 9);
    const past = paginatedResult([{ title: "kept" }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, MEMORIAL_TIMELINE_LIMIT);
    assert.equal(pastWindow.skip, MEMORIAL_TIMELINE_LIMIT);
    assert.deepEqual(past.items, [{ title: "kept" }]);
  });

  it("counts milestones before choosing the page", () => {
    const source = readFileSync(new URL("../funeral.service.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("async getTimeline("), source.indexOf("async addLivestream("));
    const countAt = list.indexOf("memorialTimelineEntry.count");
    const windowAt = list.indexOf("listWindow(page, MEMORIAL_TIMELINE_LIMIT, total)");
    const queryAt = list.indexOf("memorialTimelineEntry.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ sortOrder: "asc" }, \{ year: "asc" }, \{ id: "asc" }\]/);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    const query = list.slice(queryAt, list.indexOf("return paginatedResult"));
    assert.equal(query.includes("mediaUrl"), false);
    assert.equal(query.includes("email"), false);
    assert.equal(query.includes("token"), false);
    assert.equal(query.includes("password"), false);

    const section = source.slice(
      source.indexOf('if (section === "timeline")'),
      source.indexOf('if (section === "gallery")')
    );
    assert.match(section, /this\.getTimeline\(event\.id, page\)/);
    assert.equal(section.includes("findMany"), false);

    const archive = source.slice(
      source.indexOf("async publishLegacyArchive("),
      source.indexOf("async addProgramItem(")
    );
    assert.match(archive, /memorialTimelineEntry\.findMany\(\{ where: \{ eventId \} \}\)/);
    assert.equal(archive.includes("listWindow"), false);
    assert.equal(archive.includes("MEMORIAL_TIMELINE_LIMIT"), false);

    const desk = source.slice(source.indexOf("async getDashboardData("));
    assert.equal(desk.includes("getTimeline"), false);
    assert.equal(desk.includes("memorialTimelineEntry.findMany"), false);

    const streams = source.slice(source.indexOf("async getLivestreams("), source.indexOf("async addMediaItem("));
    assert.equal(streams.includes("listWindow"), false);
    const program = source.slice(source.indexOf("async getProgram("), source.indexOf("async getProgramItem("));
    assert.equal(program.includes("listWindow"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const visitor = readFileSync(
      new URL("../../../app/memorial/[slug]/memorial-page-client.tsx", import.meta.url),
      "utf8"
    );
    const desk = readFileSync(
      new URL("../../../app/dashboard/funeral/funeral-portal-client.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../../app/api/funeral/timeline/route.ts", import.meta.url),
      "utf8"
    );

    assert.match(visitor, /Life timeline will appear here\./);
    assert.match(visitor, /No milestones on this page\./);
    assert.match(visitor, /section === "timeline"\) params\.set\("page"/);
    assert.match(visitor, /setTimelinePage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(visitor, /timelinePages > 1/);
    assert.match(visitor, /Previous/);
    assert.match(visitor, /Next/);
    const shown = visitor.slice(
      visitor.indexOf("Life timeline will appear here."),
      visitor.indexOf('tab === "tributes"')
    );
    assert.equal(shown.includes("mediaUrl"), false);
    assert.equal(shown.includes("email"), false);
    assert.equal(shown.includes("token"), false);
    assert.equal(shown.includes("password"), false);

    assert.match(desk, /No timeline milestones yet\./);
    assert.match(desk, /No milestones on this page\./);
    assert.match(desk, /\/api\/funeral\/timeline\?eventId=\$\{encodeURIComponent\(eventId\)\}&page=\$\{timelinePage\}/);
    assert.match(desk, /setTimelinePage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(desk, /timelinePages > 1/);
    assert.match(desk, /Previous/);
    assert.match(desk, /Next/);

    const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
    assert.match(get, /searchParams\.get\("page"\)/);
    assert.match(get, /page: data\.page/);
    assert.match(get, /pages: data\.pages/);
    assert.match(get, /total: data\.total/);
    assert.match(get, /limit: data\.limit/);
    assert.match(get, /items: data\.items/);
    const payload = get.slice(get.lastIndexOf("return NextResponse.json"));
    assert.equal(payload.includes("mediaUrl"), false);
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("password"), false);
  });
});
