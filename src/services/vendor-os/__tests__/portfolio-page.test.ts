import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { vendorPortfolioWindow } from "../vendor-media.service";

describe("vendor portfolio page", () => {
  it("keeps an empty portfolio on the first page", () => {
    const window = vendorPortfolioWindow(4, 12, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
    assert.equal(window.limit, 12);
  });

  it("clamps a page past the end to the last page", () => {
    const window = vendorPortfolioWindow(9, 12, 13);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 12);
  });

  it("counts active media before taking one capped page", () => {
    const source = readFileSync(new URL("../vendor-media.service.ts", import.meta.url), "utf8");
    const list = source.slice(
      source.indexOf("async listActiveMedia"),
      source.indexOf("async getUsage")
    );
    assert.match(list, /vendorMedia\.count/);
    assert.match(list, /take: window\.limit/);
    assert.match(list, /maxLimit: VENDOR_PORTFOLIO_PAGE_SIZE/);
    assert.equal(list.includes("return prisma.vendorMedia.findMany"), false);
  });

  it("does not attach every portfolio file to a profile or account lookup", () => {
    const profile = readFileSync(new URL("../vendor-profile.service.ts", import.meta.url), "utf8");
    const lookup = profile.slice(profile.indexOf("async getBySlug"), profile.indexOf("async updateProfileImage"));
    assert.match(lookup, /listActiveMedia/);
    assert.equal(lookup.includes("media: true"), false);
    assert.equal(lookup.includes('media: { where: { status: "active" }'), false);
  });
});
