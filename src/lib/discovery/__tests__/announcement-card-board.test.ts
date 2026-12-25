import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

function source(relativeFromThisFile: string) {
  return readFileSync(new URL(relativeFromThisFile, import.meta.url), "utf8");
}

describe("discover board announcement cards", () => {
  const card = source("../../../components/discover/announcement-card.tsx");
  const css = source("../../../components/discover/billboard.module.css");
  const client = source("../../../app/discover/discover-events-client.tsx");

  it("keeps invitation Time, place, type, and guest-page behavior", () => {
    assert.match(card, /hasClock:\s*event\.startHasClock/);
    assert.match(card, /timeZone:\s*event\.timeZone/);
    assert.match(card, /discoverPlaceLabel\(event\)/);
    assert.match(card, /localizeEventTypeLabel/);
    assert.match(card, /guestPageHref\(event\)/);
    assert.match(card, /ticketPageHref\(event\)/);
    assert.match(card, /event\.ticketsSelling/);
    assert.match(card, /discoverOfferLabel/);
    assert.match(card, /discoverTicketCta/);
    assert.match(card, /ticketPageHref\(event\)/);
    assert.match(client, /discoverOfferLabel/);
    assert.match(client, /event\.ticketsSelling/);
    assert.match(card, /discover\.time_label/);
    assert.match(card, /discover\.location_label/);
    assert.match(card, /discover\.guest_page/);
    assert.match(card, /discover\.detail_fallback/);
    assert.equal(card.includes("Open guest page"), false);
    assert.equal(card.includes("12:00 am"), false);
    assert.equal(card.includes("lucide-react"), false);
  });

  it("uses platform poster/cover without inventing images", () => {
    assert.match(card, /EventPosterArt/);
    assert.match(card, /event\.coverImageUrl \? resolvePublicMediaUrl\(event\.coverImageUrl\)/);
    assert.match(card, /styles\.rise/);
    assert.match(card, /styles\.announcement/);
    assert.match(css, /\.announcementDate/);
    assert.match(css, /#0[Bb]8[Aa]83/);
    assert.match(css, /#e8c27a/i);
    assert.match(css, /#0f172a/);
    assert.match(css, /border-radius:\s*1\.5rem/);
    assert.equal(css.includes("material"), false);
  });

  it("keeps the two-column board grid and does not restore CITY", () => {
    assert.match(client, /id="public-events"/);
    assert.match(client, /lg:grid-cols-2/);
    assert.match(client, /<AnnouncementCard/);
    assert.match(client, /discoverTicketCta/);
    assert.match(client, /ticketPageHref\(event\)/);
    assert.equal(client.includes("billboard-city"), false);
    assert.equal(client.includes("cityInput"), false);
    assert.equal(client.includes('params.set("city"'), false);
  });

  it("makes Get tickets the primary board and hero action when the host is selling", () => {
    assert.match(card, /data-tickets-selling/);
    assert.match(card, /styles\.announcementPrice/);
    assert.match(card, /styles\.announcementPrimary/);
    assert.match(css, /\.announcementPrice/);
    assert.match(client, /data-tickets-selling/);
    assert.match(client, /ticketPageHref\(event\)/);
    assert.match(client, /guestPageHref\(event\)/);
    assert.equal(client.includes("initializePayment"), false);
    assert.equal(card.includes("initializePayment"), false);
  });
});
