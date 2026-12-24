import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import {
  discoverEventCta,
  discoverEventHref,
  discoverOfferLabel,
  discoverPriceLabel,
  discoverTicketCta,
  guestPageHref,
  ticketPageHref,
} from "../public-event";
import { toPublicDiscoverEvent } from "../public-event-server";
import { GUEST_ZERO_CATALOG_ADDITIONS } from "@/lib/celeventic-guide/guest-catalog";
import { EXTRA_TRANSLATIONS } from "@/lib/i18n/extra-translations";
import { ZH_MESSAGES } from "@/lib/i18n/zh-messages";

const BASE_ROW = {
  id: "evt_flagship",
  slug: "flagship-store-opening",
  title: "Flagship Store Opening",
  eventType: "PRODUCT_LAUNCH",
  hostName: "Femmora",
  description: null,
  startDate: "2026-08-29T09:00:00.000Z",
  endDate: null,
  venueName: "Femmora GH",
  landmark: "FEMMORA GH",
  city: null,
  region: null,
  country: "GH",
  coverImageUrl: null,
  pricingType: "PAID" as const,
  isFeatured: false,
  status: "PUBLISHED",
};

function t(key: string, params?: Record<string, string | number>) {
  if (key === "discover.from_price") return `From ${params?.amount}`;
  if (key === "discover.get_tickets") return "Get tickets";
  if (key === "discover.get_free_tickets") return "Get free tickets";
  if (key === "discover.sold_out") return "Sold out";
  if (key === "discover.free_entry") return "Free entry";
  if (key === "discover.guest_page") return "Open guest page";
  return key;
}

function listedPaid(overrides: Record<string, unknown> = {}) {
  return {
    price: 80,
    type: "GENERAL",
    soldCount: 2,
    maxQuantity: 100,
    currency: "GHS",
    eligibilityJson: JSON.stringify({ commercial: { visibility: "public" } }),
    inventoryState: "ON_SALE",
    status: "PAID",
    ...overrides,
  };
}

describe("discover public ticket mapping", () => {
  it("lists ON_SALE public tickets on the live checkout path with a From price", () => {
    const event = toPublicDiscoverEvent({ ...BASE_ROW, tickets: [listedPaid()] });
    assert.equal(event.ticketsSelling, true);
    assert.equal(event.hasTickets, true);
    assert.equal(event.ticketsOpen, true);
    assert.equal(event.fromPrice, 80);
    assert.equal(discoverEventHref(event), ticketPageHref(event));
    assert.equal(discoverEventHref(event), "/events/flagship-store-opening");
    assert.equal(discoverEventCta(event), "Get tickets");
    assert.match(String(discoverPriceLabel(event)), /From/);
    assert.match(String(discoverPriceLabel(event)), /80|GHS/);
    assert.equal(discoverTicketCta(event, t), "Get tickets");
    assert.match(String(discoverOfferLabel(event, t)), /From/);
  });

  it("auto-lists tickets with null visibility when the event is already on the billboard", () => {
    const event = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ eligibilityJson: "{}" })],
    });
    assert.equal(event.ticketsSelling, true);
    assert.equal(discoverEventHref(event), "/events/flagship-store-opening");
  });

  it("treats legacy ON_SALE rows without status as listed sales", () => {
    const event = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ status: undefined })],
    });
    assert.equal(event.ticketsSelling, true);
    assert.equal(event.fromPrice, 80);
  });

  it("hides draft inventory that the checkout cannot charge yet", () => {
    const event = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ status: "PENDING", inventoryState: "DRAFT" })],
    });
    assert.equal(event.ticketsSelling, false);
    assert.equal(event.hasTickets, false);
    assert.equal(discoverEventHref(event), guestPageHref(event));
    assert.equal(discoverEventHref(event), "/e/flagship-store-opening");
    assert.equal(discoverOfferLabel(event, t), null);
  });

  it("does not advertise private or unlisted offers on Discover", () => {
    const privateEvent = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ eligibilityJson: JSON.stringify({ commercial: { visibility: "private" } }) })],
    });
    const unlistedEvent = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ eligibilityJson: JSON.stringify({ commercial: { visibility: "unlisted" } }) })],
    });
    assert.equal(privateEvent.ticketsSelling, false);
    assert.equal(unlistedEvent.ticketsSelling, false);
    assert.equal(discoverEventHref(privateEvent), "/e/flagship-store-opening");
    assert.equal(discoverEventHref(unlistedEvent), "/e/flagship-store-opening");
  });

  it("prefers the paid From price when complimentary inventory is also listed", () => {
    const event = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ price: 0, type: "FREE" }), listedPaid({ price: 150 })],
    });
    assert.equal(event.ticketsSelling, true);
    assert.equal(event.fromPrice, 150);
    assert.equal(discoverEventCta(event), "Get tickets");
    assert.match(String(discoverPriceLabel(event)), /150|GHS/);
  });

  it("shows Sold out for listed inventory that can no longer be bought", () => {
    const event = toPublicDiscoverEvent({
      ...BASE_ROW,
      tickets: [listedPaid({ soldCount: 100, maxQuantity: 100, inventoryState: "SOLD_OUT" })],
    });
    assert.equal(event.ticketsSelling, false);
    assert.equal(event.hasTickets, true);
    assert.equal(event.fromPrice, 80);
    assert.equal(discoverEventHref(event), "/e/flagship-store-opening");
    assert.equal(discoverEventCta(event), "Sold out");
    assert.equal(discoverOfferLabel(event, t), "Sold out");
  });

  it("keeps the Prisma select on PAID offer rows so published sales appear automatically", () => {
    const server = readFileSync(new URL("../public-event-server.ts", import.meta.url), "utf8");
    assert.match(server, /status:\s*"PAID"/);
    assert.match(server, /guestId:\s*null/);
    assert.match(server, /classifyPublicDiscoverTicket/);
    const service = readFileSync(new URL("../../../services/discovery/discovery.service.ts", import.meta.url), "utf8");
    assert.match(service, /discovery:v9:/);
  });
});

describe("discover ticket Guide copy", () => {
  it("mentions Get tickets when the host listed public sales in EN/FR/zh", () => {
    const article = GUEST_ZERO_CATALOG_ADDITIONS.find((entry) => entry.slug === "find-public-events");
    assert.ok(article);
    assert.match(article!.body ?? "", /Get tickets/);
    assert.match(article!.body ?? "", /live ticket page/);
    assert.match(article!.steps[4]?.body ?? "", /Get tickets/);
    const body = EXTRA_TRANSLATIONS.find((row) => row.namespace === "guest_article" && row.key === "find_public_events_body");
    assert.equal(body?.enValue, article!.body);
    assert.match(body?.frValue ?? "", /Prendre des billets/);
    assert.match(ZH_MESSAGES["guest_article.find_public_events_body"] ?? "", /购票/);
    assert.match(ZH_MESSAGES["guest_article.find_public_events_step5_body"] ?? "", /购票/);
  });
});
