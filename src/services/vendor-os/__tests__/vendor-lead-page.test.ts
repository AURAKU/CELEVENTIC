import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { vendorLeadListWindow } from "../vendor-lead.service";

describe("vendor enquiry page", () => {
  it("keeps an empty inbox on the first page", () => {
    const window = vendorLeadListWindow(3, 20, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
    assert.equal(window.hasMore, false);
  });

  it("clamps a page past the end", () => {
    const window = vendorLeadListWindow(9, 20, 21);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 20);
    assert.equal(window.hasMore, false);
  });

  it("counts enquiries before choosing the page", () => {
    const source = readFileSync(new URL("../vendor-lead.service.ts", import.meta.url), "utf8");
    const vendor = source.slice(
      source.indexOf("async getVendorLeads"),
      source.indexOf("async updateLeadStatus")
    );
    const organizer = source.slice(
      source.indexOf("async getOrganizerLeads"),
      source.indexOf("export const vendorLeadService")
    );
    assert.match(vendor, /vendorLead\.count/);
    assert.match(vendor, /vendorLeadListWindow/);
    assert.match(organizer, /vendorLead\.count/);
    assert.match(organizer, /vendorLeadListWindow/);
  });
});
