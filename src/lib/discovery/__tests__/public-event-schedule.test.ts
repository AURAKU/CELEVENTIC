import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { discoverDateParts, discoverEventHref, discoverOfferLabel, ticketPageHref } from "../public-event";
import { resolveDiscoverSchedule, toPublicDiscoverEvent } from "../public-event-server";

const DATE_ONLY = "2026-08-29T00:00:00.000Z";
const CREATED_AT = "2026-08-29T04:58:18.378Z";

const BASE_ROW = {
  id: "evt_flagship",
  slug: "flagship-store-opening",
  title: "Flagship Store Opening",
  eventType: "PRODUCT_LAUNCH",
  hostName: "Femmora",
  description: null,
  startDate: DATE_ONLY,
  endDate: null,
  venueName: "Femmora GH",
  landmark: "FEMMORA GH",
  city: null,
  region: null,
  country: "GH",
  coverImageUrl: null,
  pricingType: "FREE" as const,
  isFeatured: false,
  status: "PUBLISHED",
};

describe("public billboard schedule", () => {
  it("uses the invitation eventTime when Event.startDate is a date-only midnight", () => {
    const schedule = resolveDiscoverSchedule(DATE_ONLY, null, {
      eventDate: DATE_ONLY,
      eventTime: "09:00",
    });
    assert.equal(schedule.startHasClock, true);
    assert.equal(schedule.startDate.toISOString(), "2026-08-29T09:00:00.000Z");

    const parts = discoverDateParts(schedule.startDate.toISOString(), null, {
      locale: "en",
      hasClock: schedule.startHasClock,
    });
    assert.equal(parts.hasClock, true);
    assert.equal(parts.time, "9:00 am");
    assert.notEqual(parts.time, "12:00 am");
  });

  it("does not print 12:00 am when the invitation has only a date", () => {
    const schedule = resolveDiscoverSchedule(DATE_ONLY, null, {
      eventDate: DATE_ONLY,
      eventTime: null,
    });
    assert.equal(schedule.startHasClock, false);
    assert.equal(schedule.startDate.toISOString(), DATE_ONLY);

    const parts = discoverDateParts(schedule.startDate.toISOString(), null, {
      locale: "en",
      hasClock: schedule.startHasClock,
    });
    assert.equal(parts.hasClock, false);
    assert.equal(parts.time.includes("12:00"), false);
    assert.match(parts.time, /29/);
    assert.match(parts.time, /2026/);
  });

  it("keeps a real Event.startDate clock when the invitation has no time", () => {
    const schedule = resolveDiscoverSchedule("2027-03-21T15:00:00.000Z", null, null);
    assert.equal(schedule.startHasClock, true);
    const parts = discoverDateParts(schedule.startDate.toISOString(), null, { hasClock: true });
    assert.equal(parts.time, "3:00 pm");
  });

  it("shows a genuine midnight clock when the host entered 00:00", () => {
    const schedule = resolveDiscoverSchedule(DATE_ONLY, null, {
      eventDate: DATE_ONLY,
      eventTime: "00:00",
    });
    assert.equal(schedule.startHasClock, true);
    const parts = discoverDateParts(schedule.startDate.toISOString(), null, { hasClock: true });
    assert.equal(parts.time, "12:00 am");
  });

  it("never substitutes createdAt for the billboard Time", () => {
    const event = toPublicDiscoverEvent(BASE_ROW, {
      eventDate: DATE_ONLY,
      eventTime: "09:00",
    });
    assert.equal(event.startDate, "2026-08-29T09:00:00.000Z");
    assert.equal(event.startHasClock, true);
    assert.notEqual(event.startDate, CREATED_AT);
    const parts = discoverDateParts(event.startDate, event.endDate, { hasClock: event.startHasClock });
    assert.equal(parts.time, "9:00 am");
  });

  it("uses the Femmora invitation start guests see when Event.startDate is date-only midnight", () => {
    const event = toPublicDiscoverEvent(BASE_ROW, {
      eventDate: DATE_ONLY,
      eventTime: null,
      title: "Flagship Store Opening",
      hostName: "Femmora",
      venueName: "Femmora GH",
      design: {
        layout: "luxury-fashion-flagship",
        experience: {
          fashionHouse: {
            houseName: "FEMMORA",
            startAtIso: "2026-08-29T09:00:00+03:00",
            timeZone: "Africa/Nairobi",
          },
        },
      } as never,
    });
    assert.equal(event.startHasClock, true);
    assert.equal(event.timeZone, "Africa/Nairobi");
    assert.equal(event.startDate, "2026-08-29T06:00:00.000Z");
    assert.notEqual(event.startDate, CREATED_AT);
    const parts = discoverDateParts(event.startDate, event.endDate, {
      locale: "en",
      hasClock: event.startHasClock,
      timeZone: event.timeZone,
    });
    assert.equal(parts.time, "9:00 am");
    assert.equal(parts.time.includes("12:00"), false);
    assert.equal(parts.day, "29");
  });

  it("uses THE FUNERAL invitation eventTime instead of date-only midnight", () => {
    const funeralStart = "2026-09-25T00:00:00.000Z";
    const funeralCreated = "2026-08-22T19:16:15.627Z";
    const event = toPublicDiscoverEvent(
      {
        id: "evt_the_funeral",
        slug: "the-funeral-66RXyg",
        title: "THE FUNERAL",
        eventType: "FUNERAL",
        hostName: "Family",
        description: null,
        startDate: funeralStart,
        endDate: null,
        venueName: "Presbyterian Church Sunyani Chiraa",
        landmark: "Presbyterian Church Sunyani Chiraa",
        city: null,
        region: null,
        country: "GH",
        coverImageUrl: null,
        pricingType: "FREE",
        isFeatured: false,
        status: "PUBLISHED",
      },
      {
        eventDate: funeralStart,
        eventTime: "13:00",
      }
    );
    assert.equal(event.startHasClock, true);
    assert.equal(event.startDate, "2026-09-25T13:00:00.000Z");
    assert.notEqual(event.startDate, funeralCreated);
    assert.notEqual(event.startDate, funeralStart);
    const parts = discoverDateParts(event.startDate, event.endDate, {
      locale: "en",
      hasClock: event.startHasClock,
      timeZone: event.timeZone,
    });
    assert.equal(parts.time, "1:00 pm");
    assert.equal(parts.time.includes("12:00"), false);
  });

  it("formats the scheduled clock with the existing locale tags", () => {
    const iso = "2026-08-29T09:00:00.000Z";
    const french = discoverDateParts(iso, null, { locale: "fr", hasClock: true });
    const chinese = discoverDateParts(iso, null, { locale: "zh", hasClock: true });
    assert.match(french.time, /09:00|9:00/);
    assert.equal(french.time.toLowerCase().includes("am"), false);
    assert.ok(chinese.time.length > 0);
    assert.equal(chinese.time.toLowerCase().includes("am"), false);
  });

  it("sends listed public tickets to the live ticket page with a From price", () => {
    const event = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [
        {
          price: 80,
          type: "GENERAL",
          soldCount: 2,
          maxQuantity: 100,
          currency: "GHS",
          eligibilityJson: JSON.stringify({ commercial: { visibility: "public" } }),
          inventoryState: "ON_SALE",
        },
      ],
    });
    assert.equal(event.ticketsSelling, true);
    assert.equal(event.fromPrice, 80);
    assert.equal(discoverEventHref(event), ticketPageHref(event));
    assert.equal(discoverEventHref(event), "/events/flagship-store-opening");
    const label = discoverOfferLabel(event, (key, params) =>
      key === "discover.from_price" ? `From ${params?.amount}` : key
    );
    assert.match(String(label), /From/);
    assert.match(String(label), /80|GHS/);
  });
});
