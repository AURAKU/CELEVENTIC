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
});
