import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getPublicSitemapEntries, PRODUCT_SITEMAP_SLUGS } from "@/lib/seo/public-sitemap-paths";

describe("public sitemap paths", () => {
  it("includes homepage and product pages without auth or invite tokens", () => {
    const paths = getPublicSitemapEntries().map((e) => e.path);
    assert.ok(paths.includes("/"));
    assert.ok(paths.includes("/invitations"));
    assert.ok(paths.includes("/products"));
    for (const slug of PRODUCT_SITEMAP_SLUGS) {
      assert.ok(paths.includes(`/products/${slug}`));
    }
    assert.equal(paths.some((p) => p.startsWith("/invite")), false);
    assert.equal(paths.some((p) => p.startsWith("/auth")), false);
  });

  it("assigns lastModified on every entry", () => {
    const entries = getPublicSitemapEntries();
    assert.ok(entries.every((e) => e.lastModified instanceof Date));
  });

  it("includes corporate identity public routes", () => {
    const paths = getPublicSitemapEntries().map((e) => e.path);
    assert.ok(paths.includes("/legal/about"));
    assert.ok(paths.includes("/legal/leadership"));
    assert.ok(paths.includes("/legal/leadership/owuraku-afari"));
    assert.ok(paths.includes("/legal/press"));
  });
});