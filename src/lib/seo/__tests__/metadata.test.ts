import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildPublicPageMetadata, PRIVATE_ROBOTS } from "@/lib/seo/metadata";
import { SEO_HOME_DESCRIPTION, SEO_HOME_TITLE, absoluteCanonical } from "@/lib/seo/constants";

describe("buildPublicPageMetadata", () => {
  it("sets absolute homepage title and canonical www origin", () => {
    const meta = buildPublicPageMetadata({
      title: SEO_HOME_TITLE,
      description: SEO_HOME_DESCRIPTION,
      canonicalPath: "/",
      absoluteTitle: true,
    });
    assert.equal((meta.title as { absolute?: string }).absolute, SEO_HOME_TITLE);
    assert.equal(meta.alternates?.canonical, "/");
    assert.equal(absoluteCanonical("/"), "https://www.celeventic.com/");
    assert.match(String(meta.openGraph?.url), /www\.celeventic\.com/);
  });

  it("marks private workspace robots as noindex", () => {
    assert.equal(PRIVATE_ROBOTS?.index, false);
    assert.equal(PRIVATE_ROBOTS?.follow, false);
  });
});