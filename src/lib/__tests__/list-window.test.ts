import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { listWindow } from "../pagination";

describe("marketplace list window", () => {
  it("keeps an empty collection on the first page", () => {
    const window = listWindow(4, 20, 0);
    assert.equal(window.page, 1);
    assert.equal(window.pages, 1);
    assert.equal(window.skip, 0);
    assert.equal(window.hasMore, false);
  });

  it("clamps a page past the end", () => {
    const window = listWindow(9, 20, 21);
    assert.equal(window.pages, 2);
    assert.equal(window.page, 2);
    assert.equal(window.skip, 20);
    assert.equal(window.hasMore, false);
  });

  it("counts bookings and quotes before choosing the page", () => {
    const bookings = readFileSync(
      new URL("../../services/marketplace/marketplace-booking.service.ts", import.meta.url),
      "utf8"
    );
    const quotes = readFileSync(
      new URL("../../services/marketplace/marketplace-quote.service.ts", import.meta.url),
      "utf8"
    );
    const bookingList = bookings.slice(bookings.indexOf("async listBookings"), bookings.indexOf("async markInProgress"));
    const quoteList = quotes.slice(quotes.indexOf("async listQuotes"), quotes.indexOf("async acceptQuote"));
    assert.match(bookingList, /vendorBooking\.count/);
    assert.match(bookingList, /listWindow/);
    assert.match(quoteList, /vendorQuote\.count/);
    assert.match(quoteList, /listWindow/);
  });

  it("counts published vendor reviews before choosing the page", () => {
    const source = readFileSync(
      new URL("../../services/marketplace/marketplace-review.service.ts", import.meta.url),
      "utf8"
    );
    const list = source.slice(source.indexOf("async listReviews"), source.indexOf("export const marketplaceReviewService"));
    assert.match(list, /vendorReview\.count/);
    assert.match(list, /listWindow/);
    assert.match(list, /status: "published"/);
    assert.equal(list.includes("take: 20"), false);
  });

  it("counts escrow holds before choosing the page", () => {
    const source = readFileSync(
      new URL("../../services/marketplace/marketplace-escrow.service.ts", import.meta.url),
      "utf8"
    );
    const client = readFileSync(
      new URL("../../app/admin/marketplace/escrow/admin-marketplace-escrow-client.tsx", import.meta.url),
      "utf8"
    );
    const list = source.slice(
      source.indexOf("async listHolds"),
      source.indexOf("export const marketplaceEscrowService")
    );
    const countAt = list.indexOf("escrowHold.count");
    const windowAt = list.indexOf("listWindow");
    assert.ok(countAt >= 0 && windowAt > countAt);
    assert.match(list, /window\.skip/);
    assert.match(list, /window\.page/);
    assert.equal(list.includes("skip: (page - 1) * limit"), false);
    assert.match(client, /No escrow holds yet\./);
    assert.match(client, /No escrow holds on this page\./);
    assert.match(client, /json\.data\.page/);
    assert.match(client, /PaginationBar/);
  });

  it("counts active vendor prices before choosing the page", () => {
    const source = readFileSync(
      new URL("../../services/vendor-os/vendor-profile.service.ts", import.meta.url),
      "utf8"
    );
    const list = source.slice(
      source.indexOf("async listActiveRateCards"),
      source.indexOf("async getBySlug")
    );
    assert.match(list, /vendorRateCard\.count/);
    assert.match(list, /listWindow/);
    assert.match(list, /isActive: true/);
    assert.equal(source.includes("rateCards: { where: { isActive: true }, orderBy: { sortOrder: \"asc\" } }"), false);
  });

  it("counts active services and published event references before choosing the page", () => {
    const source = readFileSync(
      new URL("../../services/vendor-os/vendor-profile.service.ts", import.meta.url),
      "utf8"
    );
    const client = readFileSync(
      new URL("../../app/vendors/[slug]/vendor-profile-client.tsx", import.meta.url),
      "utf8"
    );
    const services = source.slice(
      source.indexOf("async listActiveServices"),
      source.indexOf("async listPublishedEventReferences")
    );
    const events = source.slice(
      source.indexOf("async listPublishedEventReferences"),
      source.indexOf("async getBySlug")
    );
    const lookup = source.slice(source.indexOf("async getBySlug"), source.indexOf("async getByUserId"));
    const serviceCount = services.indexOf("vendorService.count");
    const serviceWindow = services.indexOf("listWindow");
    const eventCount = events.indexOf("vendorEventReference.count");
    const eventWindow = events.indexOf("listWindow");
    assert.ok(serviceCount >= 0 && serviceWindow > serviceCount);
    assert.match(services, /isActive: true/);
    assert.match(services, /window\.skip/);
    assert.match(services, /take: window\.limit/);
    assert.ok(eventCount >= 0 && eventWindow > eventCount);
    assert.match(events, /isPublished: true/);
    assert.match(events, /window\.skip/);
    assert.match(events, /take: window\.limit/);
    assert.match(lookup, /listActiveServices/);
    assert.match(lookup, /listPublishedEventReferences/);
    assert.equal(lookup.includes("services: { where: { isActive: true } }"), false);
    assert.equal(
      lookup.includes("eventReferences: { where: { isPublished: true }, orderBy: { sortOrder: \"asc\" } }"),
      false
    );
    assert.match(client, /No services on this page\./);
    assert.match(client, /No events on this page\./);
    assert.match(client, /setServicePage\(Number\(data\.page/);
    assert.match(client, /setEventPage\(Number\(data\.page/);
  });
});
