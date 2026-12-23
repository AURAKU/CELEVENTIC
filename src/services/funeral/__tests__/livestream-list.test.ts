import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { MEMORIAL_LIVESTREAM_LIMIT, listWindow, paginatedResult } from "../../../lib/pagination";

describe("memorial livestream list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    assert.equal(MEMORIAL_LIVESTREAM_LIMIT, 8);
    const emptyWindow = listWindow(4, MEMORIAL_LIVESTREAM_LIMIT, 0);
    const empty = paginatedResult([], 0, emptyWindow.page, emptyWindow.limit);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.total, 0);
    assert.equal(empty.limit, MEMORIAL_LIVESTREAM_LIMIT);
    assert.deepEqual(empty.items, []);
    assert.equal(emptyWindow.skip, 0);

    const pastWindow = listWindow(9, MEMORIAL_LIVESTREAM_LIMIT, 9);
    const past = paginatedResult([{ title: "kept" }], 9, pastWindow.page, pastWindow.limit);
    assert.equal(pastWindow.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.pages, 2);
    assert.equal(past.total, 9);
    assert.equal(past.limit, MEMORIAL_LIVESTREAM_LIMIT);
    assert.equal(pastWindow.skip, MEMORIAL_LIVESTREAM_LIMIT);
    assert.deepEqual(past.items, [{ title: "kept" }]);
  });

  it("counts streams before choosing the page", () => {
    const source = readFileSync(new URL("../funeral.service.ts", import.meta.url), "utf8");
    const list = source.slice(source.indexOf("async getLivestreams("), source.indexOf("async addMediaItem("));
    const countAt = list.indexOf("memorialLivestream.count");
    const windowAt = list.indexOf("listWindow(page, MEMORIAL_LIVESTREAM_LIMIT, total)");
    const queryAt = list.indexOf("memorialLivestream.findMany");
    assert.ok(countAt >= 0 && windowAt > countAt && queryAt > windowAt);
    assert.match(list, /skip: window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /orderBy: \[{ isLive: "desc" }, \{ sortOrder: "asc" }, \{ id: "asc" }\]/);
    assert.match(list, /paginatedResult\(items, total, window\.page, window\.limit\)/);
    const query = list.slice(queryAt, list.indexOf("return paginatedResult"));
    assert.equal(query.includes("email"), false);
    assert.equal(query.includes("token"), false);
    assert.equal(query.includes("password"), false);

    const sectionStart = source.indexOf('if (section === "livestreams" || section === "livestream")');
    const section = source.slice(sectionStart, source.indexOf("return base;", sectionStart));
    assert.match(section, /this\.getLivestreams\(event\.id, page\)/);
    assert.equal(section.includes("findMany"), false);

    const archive = source.slice(
      source.indexOf("async publishLegacyArchive("),
      source.indexOf("async addProgramItem(")
    );
    assert.equal(archive.includes("memorialLivestream"), false);
    assert.equal(archive.includes("listWindow"), false);
    assert.equal(archive.includes("MEMORIAL_LIVESTREAM_LIMIT"), false);

    const desk = source.slice(source.indexOf("async getDashboardData("));
    assert.equal(desk.includes("getLivestreams"), false);
    assert.equal(desk.includes("memorialLivestream.findMany"), false);

    const program = source.slice(source.indexOf("async getProgram("), source.indexOf("async getProgramItem("));
    assert.equal(program.includes("listWindow"), false);
    const family = source.slice(
      source.indexOf("async getFamilyMembers("),
      source.indexOf("async publishLegacyArchive(")
    );
    assert.equal(family.includes("listWindow"), false);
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
      new URL("../../../app/api/funeral/livestreams/route.ts", import.meta.url),
      "utf8"
    );

    assert.match(visitor, /Livestream details will be shared by the family\./);
    assert.match(visitor, /No livestreams on this page\./);
    assert.match(visitor, /section === "livestream"\) params\.set\("page"/);
    assert.match(visitor, /load\("livestream", 1, livestreamPage\)/);
    assert.match(visitor, /setLivestreamPage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(visitor, /livestreamPages > 1/);
    assert.match(visitor, /Previous/);
    assert.match(visitor, /Next/);
    const shown = visitor.slice(
      visitor.indexOf("Livestream details will be shared by the family."),
      visitor.indexOf("Created with")
    );
    assert.equal(shown.includes("email"), false);
    assert.equal(shown.includes("token"), false);
    assert.equal(shown.includes("password"), false);

    assert.match(desk, /No livestreams added yet\./);
    assert.match(desk, /No livestreams on this page\./);
    assert.match(desk, /\/api\/funeral\/livestreams\?eventId=\$\{encodeURIComponent\(eventId\)\}&page=\$\{livestreamPage\}/);
    assert.match(desk, /setLivestreams\(d\.data\.items \?\? \[\]\)/);
    assert.equal(desk.includes("d.data.livestreams"), false);
    assert.match(desk, /setLivestreamPage\(\(current\) => \(current === returned \? current : returned\)\)/);
    assert.match(desk, /setLivestreamPage\(1\)/);
    assert.match(desk, /livestreamPages > 1/);
    assert.match(desk, /Previous/);
    assert.match(desk, /Next/);
    const deskShown = desk.slice(desk.indexOf("No livestreams added yet."), desk.indexOf('value="legacy"'));
    assert.equal(deskShown.includes("email"), false);
    assert.equal(deskShown.includes("token"), false);
    assert.equal(deskShown.includes("password"), false);

    const get = route.slice(route.indexOf("export async function GET"), route.indexOf("export async function POST"));
    assert.match(get, /searchParams\.get\("page"\)/);
    assert.match(get, /page: data\.page/);
    assert.match(get, /pages: data\.pages/);
    assert.match(get, /total: data\.total/);
    assert.match(get, /limit: data\.limit/);
    assert.match(get, /items: data\.items/);
    const payload = get.slice(get.lastIndexOf("return NextResponse.json"));
    assert.equal(payload.includes("email"), false);
    assert.equal(payload.includes("token"), false);
    assert.equal(payload.includes("password"), false);
  });
});
