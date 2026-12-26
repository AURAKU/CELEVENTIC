import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  eventJsonLd,
  organizationJsonLd,
  organizationJsonLdFromCorporate,
  softwareApplicationJsonLd,
} from "@/lib/seo/json-ld";
import { toPublicCorporateIdentity } from "@/lib/corporate-identity/public";
import { defaultCorporateIdentityDocument } from "@/lib/corporate-identity/defaults";

describe("JSON-LD builders", () => {
  it("organization schema has no aggregateRating", () => {
    const org = organizationJsonLd();
    assert.equal(org["@type"], "Organization");
    assert.equal("aggregateRating" in org, false);
  });

  it("organization schema does not invent parent org without confirmation", () => {
    const pub = toPublicCorporateIdentity(defaultCorporateIdentityDocument());
    const org = organizationJsonLdFromCorporate(pub);
    assert.equal("parentOrganization" in org, false);
    assert.equal("aggregateRating" in org, false);
  });

  it("event schema uses supplied fields only", () => {
    const event = eventJsonLd({
      name: "Sample Gala",
      description: "Hosted on Celeventic",
      startDate: "2026-06-01T18:00:00.000Z",
      url: "https://www.celeventic.com/e/sample-gala",
      city: "Accra",
    });
    assert.equal(event["@type"], "Event");
    assert.equal(event.name, "Sample Gala");
    assert.equal("aggregateRating" in event, false);
    assert.equal("review" in event, false);
  });

  it("software application offer is honest zero-floor, not a fake review", () => {
    const app = softwareApplicationJsonLd({
      name: "Celeventic",
      description: "Event platform",
      path: "/products/eventos",
    });
    assert.equal(app["@type"], "SoftwareApplication");
    const offers = app.offers as { price?: string };
    assert.equal(offers.price, "0");
    assert.equal("aggregateRating" in app, false);
  });
});