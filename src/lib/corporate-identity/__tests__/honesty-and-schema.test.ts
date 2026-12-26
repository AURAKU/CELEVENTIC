import { describe, it, afterEach } from "node:test";
import assert from "node:assert/strict";
import { defaultCorporateIdentityDocument } from "@/lib/corporate-identity/defaults";
import {
  createMemoryCorporateIdentityStore,
  setCorporateIdentityStoreForTests,
} from "@/lib/corporate-identity/store";
import { resolveFooterAttribution, toPublicCorporateIdentity } from "@/lib/corporate-identity/public";
import {
  organizationJsonLdFromCorporate,
  personJsonLd,
  profilePageJsonLd,
  webSiteJsonLd,
} from "@/lib/seo/json-ld";
import { PRIVATE_ROBOTS } from "@/lib/seo/metadata";

describe("corporate identity honesty gates", () => {
  afterEach(() => {
    setCorporateIdentityStoreForTests(null);
  });

  it("does not assert AGI/parent ownership in footer when legalRelationshipConfirmed is false", () => {
    const store = createMemoryCorporateIdentityStore();
    setCorporateIdentityStoreForTests(store);
    const pub = toPublicCorporateIdentity();
    const footer = resolveFooterAttribution(pub);
    assert.equal(pub.confirmation.legalRelationshipConfirmed, false);
    assert.equal(footer.mode, "independent");
    assert.equal("parentLegalName" in footer && footer.mode === "parent_confirmed", false);
  });

  it("allows parent attribution only after legalRelationshipConfirmed", () => {
    const base = defaultCorporateIdentityDocument();
    base.confirmation.legalRelationshipConfirmed = true;
    const pub = toPublicCorporateIdentity(base);
    const footer = resolveFooterAttribution(pub);
    assert.equal(footer.mode, "parent_confirmed");
    assert.match(String(footer.parentLegalName), /Aura Group Innovative/);
  });

  it("organization JSON-LD omits parentOrganization when unconfirmed", () => {
    const pub = toPublicCorporateIdentity(defaultCorporateIdentityDocument());
    const org = organizationJsonLdFromCorporate(pub);
    assert.equal("parentOrganization" in org, false);
    assert.equal(org.legalName, "Celeventic");
  });

  it("person JSON-LD excludes jobTitle and private fields when appointments unconfirmed", () => {
    const pub = toPublicCorporateIdentity(defaultCorporateIdentityDocument());
    const founder = pub.founder;
    assert.ok(founder);
    const person = personJsonLd({
      identity: pub,
      profile: {
        fullName: founder.fullName,
        biographyEn: founder.biography.en,
        professionalLinks: founder.professionalLinks,
        profilePath: `/legal/leadership/${founder.slug}`,
        roleTitleEn: founder.roleTitle.en,
      },
    });
    assert.equal("jobTitle" in person, false);
    assert.equal("telephone" in person, false);
    assert.equal("email" in person, false);
    assert.equal("address" in person, false);
    assert.equal("birthDate" in person, false);
    assert.equal("nationality" in person, false);
  });

  it("person JSON-LD may include jobTitle only when appointments confirmed", () => {
    const base = defaultCorporateIdentityDocument();
    base.confirmation.founderAppointmentsConfirmed = true;
    const pub = toPublicCorporateIdentity(base);
    const founder = pub.founder!;
    const person = personJsonLd({
      identity: pub,
      profile: {
        fullName: founder.fullName,
        biographyEn: founder.biography.en,
        professionalLinks: [],
        profilePath: `/legal/leadership/${founder.slug}`,
        roleTitleEn: "Founder of Celeventic",
      },
    });
    assert.equal(person.jobTitle, "Founder of Celeventic");
  });

  it("webSite JSON-LD has no fake ratings", () => {
    const site = webSiteJsonLd();
    assert.equal(site["@type"], "WebSite");
    assert.equal("aggregateRating" in site, false);
  });

  it("profilePage JSON-LD references mainEntity without private fields", () => {
    const pub = toPublicCorporateIdentity(defaultCorporateIdentityDocument());
    const founder = pub.founder!;
    const person = personJsonLd({
      identity: pub,
      profile: {
        fullName: founder.fullName,
        biographyEn: founder.biography.en,
        professionalLinks: [],
        profilePath: `/legal/leadership/${founder.slug}`,
      },
    });
    const page = profilePageJsonLd({
      name: founder.fullName,
      description: founder.biography.en.slice(0, 200),
      path: `/legal/leadership/${founder.slug}`,
      mainEntity: person,
    });
    assert.equal(page["@type"], "ProfilePage");
    assert.equal("telephone" in page, false);
    assert.equal("email" in page, false);
  });

  it("strips unverified professional links from public founder profile", () => {
    const base = defaultCorporateIdentityDocument();
    base.leadership[0].professionalLinks = [
      { id: "1", label: "Draft", url: "https://example.com/draft", verified: false },
      { id: "2", label: "Live", url: "https://example.com/live", verified: true },
    ];
    const pub = toPublicCorporateIdentity(base);
    assert.equal(pub.founder?.professionalLinks.length, 1);
    assert.equal(pub.founder?.professionalLinks[0].url, "https://example.com/live");
  });
});

describe("dashboard privacy indexing", () => {
  it("PRIVATE_WORKSPACE_METADATA keeps dashboard noindex", () => {
    assert.equal(PRIVATE_ROBOTS?.index, false);
  });
});