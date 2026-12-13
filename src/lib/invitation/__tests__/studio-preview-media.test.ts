import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  resolvePreviewCoverImage,
  resolvePreviewGalleryUrls,
} from "@/lib/invitation/studio-media-utils";
import { getThemeGalleryUrls, getThemeHeroUrl } from "@/lib/invitation/theme-media-assets";
import type { InvitationDesignConfig } from "@/types/invitation-design";

const design: InvitationDesignConfig = {
  layout: "classic-gold",
  colors: {
    primary: "#111111",
    secondary: "#222222",
    accent: "#333333",
    background: "#ffffff",
    text: "#111111",
  },
};

describe("studio preview media", () => {
  it("keeps an empty host gallery and cover empty instead of catalogue stock", () => {
    const stockGallery = getThemeGalleryUrls("classic-gold");
    const stockHero = getThemeHeroUrl("classic-gold");
    assert.ok(stockGallery.length > 0);

    const gallery = resolvePreviewGalleryUrls(design, []);
    const cover = resolvePreviewCoverImage(design, []);

    assert.deepEqual(gallery, []);
    assert.equal(cover, null);
    assert.equal(gallery.some((url) => stockGallery.includes(url)), false);
    assert.notEqual(cover, stockHero);

    const hostPhotos = ["/uploads/ama.jpg", "/uploads/kofi.jpg"];
    assert.deepEqual(resolvePreviewGalleryUrls(design, hostPhotos), hostPhotos);
    assert.equal(
      resolvePreviewCoverImage(design, hostPhotos),
      hostPhotos[0]
    );

    const withHero: InvitationDesignConfig = {
      ...design,
      media: [{ url: "/uploads/hero.jpg", type: "image", role: "hero" }],
    };
    assert.deepEqual(resolvePreviewGalleryUrls(withHero, []), []);
    assert.equal(resolvePreviewCoverImage(withHero, []), "/uploads/hero.jpg");

    // Callers that have not supplied a gallery still receive a sample.
    const sample = resolvePreviewGalleryUrls(design);
    assert.ok(sample.length > 0);
    assert.equal(resolvePreviewCoverImage(design), stockHero);
  });
});
