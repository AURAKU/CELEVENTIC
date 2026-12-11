import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getBrowseCatalogTemplates, getCatalogTemplate } from "../catalogue";
import { buildLivePreviewProps } from "../demo-preview-data";
import {
  FORBIDDEN_CATALOG_MEDIA_FRAGMENTS,
  getLayoutMediaPack,
} from "@/lib/invitation/layout-media-identity";
import { resolveInvitationMusic } from "@/lib/music/resolve-invitation-music";
import { canonicalBundledMusicFile } from "@/lib/invitation/catalog-music-identity";
import { getDefaultDesignConfig } from "@/lib/invitation-templates";
import { enrichDesignWithExperienceDNA } from "@/lib/experience/experience-engine-v2";

describe("catalogue theme-matched media", () => {
  it("browse previews never use forbidden office/people stock", () => {
    for (const template of getBrowseCatalogTemplates()) {
      const preview = buildLivePreviewProps(template.layoutSlug, template.category, {
        catalogSlug: template.slug,
        features: template.features,
      });
      const urls = [
        preview.event.coverImageUrl,
        ...(preview.galleryUrls ?? []),
        JSON.stringify(preview.design),
      ].join("\n");

      for (const bad of FORBIDDEN_CATALOG_MEDIA_FRAGMENTS) {
        assert.equal(
          urls.includes(bad),
          false,
          `${template.slug} still references forbidden media ${bad}`
        );
      }

      const pack = getLayoutMediaPack(template.layoutSlug, template.slug);
      assert.ok(pack, `missing media pack for ${template.slug}`);
      assert.match(pack.hero, /unsplash|\/templates\/|\/demo-media\//);
    }
  });

  it("browse templates never share a hero still", () => {
    const heroes = new Map<string, string>();
    for (const template of getBrowseCatalogTemplates()) {
      const pack = getLayoutMediaPack(template.layoutSlug, template.slug);
      assert.ok(pack?.hero, `missing hero for ${template.slug}`);
      const prior = heroes.get(pack.hero);
      assert.equal(prior, undefined, `hero ${pack.hero} shared by ${prior} and ${template.slug}`);
      heroes.set(pack.hero, template.slug);
    }
  });

  it("gives the eight formerly still-less templates a unique local hero", () => {
    const slugs = [
      "arch-green",
      "floral-garden",
      "passport-luxe",
      "glass-acrylic",
      "kente-heritage-union",
      "gilded-vows",
      "emerald-promise",
      "kente-court",
    ];
    for (const slug of slugs) {
      const template = getCatalogTemplate(slug);
      assert.ok(template, slug);
      const preview = buildLivePreviewProps(template.layoutSlug, template.category, {
        catalogSlug: slug,
        features: template.features,
      });
      assert.equal(preview.event.coverImageUrl, `/demo-media/${slug}/hero.jpg`);
    }
  });

  it("Onyx & Gold uses a unique ring-box still, not desk stock", () => {
    const preview = buildLivePreviewProps("luxury-rings", "Wedding", {
      catalogSlug: "luxury-rings",
    });
    assert.match(preview.event.coverImageUrl ?? "", /demo-media\/luxury-rings\/hero/);
    assert.equal((preview.event.coverImageUrl ?? "").includes("1454165804606"), false);
  });

  it("browse templates keep a unique recording or stay silent", () => {
    const heard = new Map<string, string>();
    for (const template of getBrowseCatalogTemplates()) {
      const design = enrichDesignWithExperienceDNA(
        getDefaultDesignConfig(template.slug) ?? getDefaultDesignConfig(template.layoutSlug)
      );
      const music = resolveInvitationMusic({ design, catalogSlug: template.slug }).musicSelection;
      if (!music?.url) continue;
      const canon = music.url.includes("/templates/")
        ? music.url
        : canonicalBundledMusicFile(music.url);
      const prior = heard.get(canon);
      assert.equal(prior, undefined, `${template.slug} repeats ${canon}, already used by ${prior}`);
      heard.set(canon, template.slug);
    }
  });

  it("birthday browse templates never share a music file", () => {
    const birthdays = getBrowseCatalogTemplates().filter((t) => t.category === "Birthday");
    assert.ok(birthdays.length >= 5, "expected at least 5 birthday browse templates");
    const files = new Map<string, string>();
    for (const template of birthdays) {
      const design = enrichDesignWithExperienceDNA(
        getDefaultDesignConfig(template.slug) ?? getDefaultDesignConfig(template.layoutSlug)
      );
      const music = resolveInvitationMusic({ design, catalogSlug: template.slug }).musicSelection;
      if (!music?.url) continue;
      const file = canonicalBundledMusicFile(music.url);
      const prior = files.get(file);
      assert.equal(
        prior,
        undefined,
        `birthday music file ${file} shared by ${prior} and ${template.slug}`
      );
      files.set(file, template.slug);
    }
  });
});
