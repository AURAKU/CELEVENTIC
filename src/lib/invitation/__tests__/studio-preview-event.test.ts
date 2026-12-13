import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolveDeceasedName } from "@/lib/invite-blueprints/funeral-invitation-copy";
import {
  resolveStudioPreviewEvent,
  studioOrderPreviewEvent,
} from "@/lib/invitation/studio-preview-event";
import { formatInvitationDateParts } from "@/lib/invitation-templates";
import type { InvitationEventData } from "@/types/invitation-design";

/** Catalogue sample the studio preview used to spread under a blank order. */
const catalogue: InvitationEventData = {
  title: "The Wedding of Amara & Kwame",
  hostName: "Amara Mensah & Kwame Osei",
  description: "We joyfully invite you to witness and celebrate our union.",
  startDate: "Monday, June 14, 2027 at 4:00 PM",
  startDateRaw: "2027-06-14T16:00:00.000Z",
  venueName: "Royal Palm Events Centre",
  landmark: "East Legon, Accra",
  mapsLink: "https://maps.google.com",
  contactPhone: "+233 20 000 0000",
  dressCode: "Formal · Earth tones welcome",
  coverImageUrl: "https://images.unsplash.com/catalogue-cover",
};

describe("studio preview event", () => {
  it("keeps a blank host date and venue blank instead of the catalogue sample", () => {
    // Studio and the publish preview pass nulls, and "TBD" when the order has no day.
    const blank = resolveStudioPreviewEvent(
      {
        title: "Ama & Kofi",
        hostName: "Ama",
        description: null,
        startDate: "TBD",
        startDateRaw: undefined,
        venueName: null,
        landmark: null,
        mapsLink: null,
        contactPhone: null,
        dressCode: null,
      },
      catalogue,
      null
    );

    assert.equal(blank.title, "Ama & Kofi");
    assert.equal(blank.hostName, "Ama");
    assert.equal(blank.description, null);
    assert.equal(blank.venueName, null);
    assert.equal(blank.landmark, null);
    assert.equal(blank.mapsLink, null);
    assert.equal(blank.contactPhone, null);
    assert.equal(blank.dressCode, null);
    assert.equal(blank.startDate, "TBD");
    assert.equal(blank.startDateRaw, undefined);
    assert.equal(blank.coverImageUrl, null);
    assert.notEqual(blank.venueName, catalogue.venueName);
    assert.notEqual(blank.startDateRaw, catalogue.startDateRaw);

    const parts = formatInvitationDateParts(blank.startDateRaw ?? blank.startDate);
    assert.equal(parts.formatted, "TBD");
    assert.equal(parts.day, "TBD");
    assert.equal(parts.month, "");
    assert.notEqual(parts.year, 2027);

    const filled = resolveStudioPreviewEvent(
      {
        title: "Ama & Kofi",
        hostName: "Ama",
        description: "Our story",
        startDate: "Saturday, August 15, 2026",
        startDateRaw: "2026-08-15T14:30:00.000Z",
        venueName: "Labadi Beach",
        landmark: "Accra",
        mapsLink: "https://maps.example/labadi",
        contactPhone: "+233 24 000 0000",
        dressCode: "White",
      },
      catalogue,
      "/uploads/hero.jpg"
    );
    assert.equal(filled.venueName, "Labadi Beach");
    assert.equal(filled.description, "Our story");
    assert.equal(filled.startDateRaw, "2026-08-15T14:30:00.000Z");
    assert.equal(filled.coverImageUrl, "/uploads/hero.jpg");
    const filledParts = formatInvitationDateParts(filled.startDateRaw ?? filled.startDate);
    assert.equal(filledParts.day, 15);
    assert.equal(filledParts.month, "August");
    assert.equal(filledParts.year, 2026);

    const omitted = resolveStudioPreviewEvent({}, catalogue, "/catalogue-cover.jpg");
    assert.equal(omitted.venueName, catalogue.venueName);
    assert.equal(omitted.startDateRaw, catalogue.startDateRaw);
    assert.equal(omitted.description, catalogue.description);
    assert.equal(omitted.coverImageUrl, "/catalogue-cover.jpg");
  });

  it("keeps the host memorial name and does not fill a blank from the catalogue", () => {
    const funeralSample: InvitationEventData = {
      ...catalogue,
      deceasedName: "The Danso Family",
    };

    const named = resolveStudioPreviewEvent(
      studioOrderPreviewEvent({
        eventTitle: "In Loving Memory of Ama Mensah",
        hostName: "The Mensah Family",
        story: null,
        eventDate: null,
        venueName: null,
        landmark: null,
        mapsLink: null,
        contactPhone: null,
        dressCode: null,
        deceasedName: "Ama Mensah",
      }),
      funeralSample,
      null
    );
    assert.equal(named.deceasedName, "Ama Mensah");
    assert.equal(resolveDeceasedName(named), "Ama Mensah");
    assert.equal(named.venueName, null);
    assert.equal(named.startDate, "TBD");
    assert.equal(named.startDateRaw, undefined);

    const blank = resolveStudioPreviewEvent(
      studioOrderPreviewEvent({
        eventTitle: "Memorial",
        hostName: "The Mensah Family",
        story: null,
        eventDate: null,
        venueName: null,
        deceasedName: null,
      }),
      funeralSample,
      null
    );
    assert.equal(blank.deceasedName, null);
    assert.notEqual(resolveDeceasedName(blank, "Ama Mensah Memorial"), "The Danso Family");

    const omitted = resolveStudioPreviewEvent({}, funeralSample, null);
    assert.equal(omitted.deceasedName, "The Danso Family");

    const studio = readFileSync(
      new URL("../../../app/invitations/create/[orderId]/studio/page.tsx", import.meta.url),
      "utf8"
    );
    const preview = readFileSync(
      new URL("../../../app/invitations/create/[orderId]/preview/page.tsx", import.meta.url),
      "utf8"
    );
    assert.match(studio, /studioOrderPreviewEvent\(/);
    assert.match(preview, /studioOrderPreviewEvent\(/);
    assert.match(studio, /deceasedName: \(order\.deceasedName/);
    assert.match(preview, /deceasedName: \(order\.deceasedName/);
  });
});
