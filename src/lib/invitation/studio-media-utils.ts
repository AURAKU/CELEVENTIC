import type { InvitationDesignConfig, InvitationMediaAsset } from "@/types/invitation-design";
import {
  getThemeGalleryUrls,
  getThemeHeroUrl,
  resolveEventTheme,
  isVideoUrl,
} from "@/lib/invitation/theme-media-assets";

export interface ResolvedBackgroundMedia {
  backgroundImageUrl: string | null;
  backgroundVideoUrl: string | null;
}

export function heroUrlFromDesign(design: InvitationDesignConfig): string | null {
  const hero = design.media?.find((m) => m.role === "hero");
  return hero?.url ?? null;
}

/** The dedicated pre-invite welcome photo. Soft-intro / "BEGIN" gate only. */
export function introAtmosphereUrlFromDesign(design: InvitationDesignConfig): string | null {
  const shot = design.media?.find((m) => m.role === "intro");
  return shot?.url ?? null;
}

export function syncDesignIntroAtmosphere(
  design: InvitationDesignConfig,
  url: string | null
): InvitationDesignConfig {
  const rest = (design.media ?? []).filter((m) => m.role !== "intro");
  if (!url) return { ...design, media: rest.length ? rest : undefined };
  const asset: InvitationMediaAsset = {
    url,
    type: "image",
    role: "intro",
    name: "Pre-invite welcome photo",
  };
  return { ...design, media: [...rest, asset] };
}

export function pageBackgroundFromDesign(design: InvitationDesignConfig): ResolvedBackgroundMedia {
  const page = design.media?.find((m) => m.role === "background");
  if (!page) return { backgroundImageUrl: null, backgroundVideoUrl: null };
  if (page.type === "video") return { backgroundImageUrl: null, backgroundVideoUrl: page.url };
  return { backgroundImageUrl: page.url, backgroundVideoUrl: null };
}

export function resolveBackgroundMedia(
  design: InvitationDesignConfig,
  catalog?: { backgroundImageUrl?: string | null; backgroundVideoUrl?: string | null } | null
): ResolvedBackgroundMedia {
  const userBg = pageBackgroundFromDesign(design);
  if (userBg.backgroundImageUrl || userBg.backgroundVideoUrl) return userBg;
  return {
    backgroundImageUrl: catalog?.backgroundImageUrl ?? null,
    backgroundVideoUrl: catalog?.backgroundVideoUrl ?? null,
  };
}

export function syncDesignMediaHero(
  design: InvitationDesignConfig,
  url: string | null,
  type: "image" | "video" = "image",
  extras?: {
    posterUrl?: string | null;
    thumbnailUrl?: string | null;
    name?: string;
  }
): InvitationDesignConfig {
  const rest = (design.media ?? []).filter((m) => m.role !== "hero");
  if (!url) {
    return {
      ...design,
      media: rest.length ? rest : undefined,
      heroCleared: true,
    };
  }
  const asset: InvitationMediaAsset = {
    url,
    type,
    role: "hero",
    name: extras?.name || (type === "video" ? "Hero video" : "Hero photo"),
    posterUrl: extras?.posterUrl ?? null,
    thumbnailUrl: extras?.thumbnailUrl ?? null,
  };
  return { ...design, media: [asset, ...rest], heroCleared: false };
}

export function syncDesignPageBackground(
  design: InvitationDesignConfig,
  url: string | null,
  type: "image" | "video" = "image"
): InvitationDesignConfig {
  const rest = (design.media ?? []).filter((m) => m.role !== "background");
  if (!url) return { ...design, media: rest.length ? rest : undefined };
  const asset: InvitationMediaAsset = {
    url,
    type,
    role: "background",
    name: type === "video" ? "Page background video" : "Page background image",
  };
  return { ...design, media: [...rest, asset] };
}

export function resolvePreviewCoverImage(
  design: InvitationDesignConfig,
  galleryUrls?: string[] | null
): string | null {
  const hero = heroUrlFromDesign(design);
  if (hero) return hero;
  if (galleryUrls?.[0]) return galleryUrls[0];
  // Studio and the publish preview pass the order gallery. An empty list means
  // the host has no cover yet. Catalogue stock is only for callers that have
  // not supplied a list; publish does not add those URLs.
  if (Array.isArray(galleryUrls)) return null;
  const layout = design.layout ?? "classic-gold";
  const theme = resolveEventTheme(layout);
  return getThemeHeroUrl(layout, theme);
}

export function resolvePreviewGalleryUrls(
  design: InvitationDesignConfig,
  galleryUrls?: string[] | null,
  catalog?: { defaultGalleryUrls?: string[] | null } | null
): string[] {
  const heroUrl = heroUrlFromDesign(design);
  const introUrl = introAtmosphereUrlFromDesign(design);
  const pageBg = pageBackgroundFromDesign(design);
  const reserved = new Set(
    [heroUrl, introUrl, pageBg.backgroundImageUrl, pageBg.backgroundVideoUrl].filter(
      (url): url is string => Boolean(url)
    )
  );

  // An explicit list, including an empty one, is the host gallery. Falling
  // through to catalogue stock made the canvas show photos publish never stores.
  if (Array.isArray(galleryUrls)) {
    return galleryUrls.filter((url) => url && !reserved.has(url));
  }
  const catalogGallery = catalog?.defaultGalleryUrls;
  if (Array.isArray(catalogGallery) && catalogGallery.length) {
    return catalogGallery.filter((url) => url && !reserved.has(url));
  }
  const layout = design.layout ?? "classic-gold";
  const theme = resolveEventTheme(layout);
  const fromMedia = (design.media ?? [])
    .filter((m) => m.role === "reference")
    .map((m) => m.url)
    .filter((url) => url && !reserved.has(url));
  if (fromMedia.length) return fromMedia;
  return getThemeGalleryUrls(layout, theme).filter((url) => !reserved.has(url));
}

export function galleryItemsFromUrls(urls: string[]) {
  return urls.map((url, i) => ({
    id: `g-${i}`,
    url,
    type: (isVideoUrl(url) ? "video" : "image") as "image" | "video",
  }));
}

export { isVideoUrl };
