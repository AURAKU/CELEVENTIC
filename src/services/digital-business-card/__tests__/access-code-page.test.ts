import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { celeCardAccessCodeWindow } from "../celecard-access.service";

describe("CeleYou access code page", () => {
  it("keeps an empty card on the first page", () => {
    const window = celeCardAccessCodeWindow(3, 20, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
  });

  it("clamps a page past the end", () => {
    const window = celeCardAccessCodeWindow(9, 20, 21);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 20);
  });

  it("pages the owner list and leaves guest code matching able to see every live code", () => {
    const source = readFileSync(new URL("../celecard-access.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listCeleCardAccessCodes"),
      source.indexOf("export async function revokeCeleCardAccessCode")
    );
    const unlock = source.slice(
      source.indexOf("export async function unlockCeleCardWithCode"),
      source.indexOf("export async function issueCeleCardGrant")
    );
    assert.match(list, /smartCardAccessCode\.count/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /coveredComplete: liveTotal <= coverRows\.length/);
    assert.equal(list.includes("take: window.limit") && list.includes("orderBy: { createdAt: \"desc\" },\n  })"), false);
    assert.equal(unlock.includes(".findMany("), true);
    assert.equal(unlock.includes("take:"), false);
  });

  it("pages access requests instead of stopping at the newest 80", () => {
    const source = readFileSync(new URL("../celecard-access.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("export async function listCeleCardAccessRequests"),
      source.indexOf("export async function decideCeleCardAccessRequest")
    );
    assert.match(list, /smartCardAccessRequest\.count/);
    assert.match(list, /take: window\.limit/);
    assert.equal(list.includes("take: 80"), false);
  });
});
