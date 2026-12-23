import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { listWindow } from "../../../lib/pagination";

describe("inspiration domain policy list", () => {
  it("keeps an empty collection on page 1 and clamps a page past the end", () => {
    const empty = listWindow(4, 20, 0);
    assert.equal(empty.page, 1);
    assert.equal(empty.pages, 1);
    assert.equal(empty.skip, 0);
    const past = listWindow(9, 20, 21);
    assert.equal(past.pages, 2);
    assert.equal(past.page, 2);
    assert.equal(past.skip, 20);
  });

  it("counts domain policies before choosing the page", () => {
    const source = readFileSync(
      new URL("../inspiration-engine.service.ts", import.meta.url),
      "utf8"
    );
    const list = source.slice(
      source.indexOf("async listDomainPolicies"),
      source.indexOf("async upsertDomainPolicy")
    );
    const countAt = list.indexOf("inspirationDomainPolicy.count");
    const windowAt = list.indexOf("listWindow");
    assert.ok(countAt >= 0 && windowAt > countAt);
    assert.match(list, /window\.skip/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /window\.page/);
    assert.equal(list.includes("findMany({ orderBy: { domain: \"asc\" } })"), false);

    const check = source.slice(
      source.indexOf("async checkDomainPolicy"),
      source.indexOf("async checkRateLimit")
    );
    assert.match(check, /policyType: "BANNED"/);
    assert.equal(check.includes("listWindow"), false);
  });

  it("shows an empty collection separately from an empty page and adopts the clamped page", () => {
    const client = readFileSync(
      new URL("../../../app/admin/inspiration/page.tsx", import.meta.url),
      "utf8"
    );
    const route = readFileSync(
      new URL("../../../app/api/admin/inspiration/route.ts", import.meta.url),
      "utf8"
    );
    assert.match(client, /No domain policies yet\./);
    assert.match(client, /No domain policies on this page\./);
    assert.match(client, /view=domains&page=\$\{domainPage\}/);
    assert.match(client, /setDomainPage\(returned\)/);
    assert.match(client, /PaginationBar/);
    assert.match(route, /listDomainPolicies\(page, limit\)/);
  });
});
