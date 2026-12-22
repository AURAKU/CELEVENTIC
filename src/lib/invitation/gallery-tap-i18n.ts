import type { SlideshowStyleId } from "@/lib/invitation/slideshow-styles";
import { getGalleryTapHint } from "@/lib/invitation/slideshow-styles";

type Translate = (key: string, params?: Record<string, string | number>) => string;

const STYLE_KEYS: Partial<Record<SlideshowStyleId, string>> = {
  "swipe-story": "invite.gallery_tap_swipe",
  "polaroid-stack": "invite.gallery_tap_polaroid",
  "magazine-collage": "invite.gallery_tap_magazine",
  "floating-memories": "invite.gallery_tap_floating",
  "luxury-frame": "invite.gallery_tap_luxury",
  "fullscreen-video": "invite.gallery_tap_video",
};

export function localizeGalleryTapHint(style: SlideshowStyleId | "linen", t: Translate): string {
  if (style === "linen") return t("invite.gallery_tap_linen");
  const key = STYLE_KEYS[style];
  return key ? t(key) : t("invite.gallery_tap_default");
}

export function galleryTapI18nKeys(): string[] {
  return [
    "invite.gallery_tap_linen",
    "invite.gallery_tap_default",
    ...Object.values(STYLE_KEYS),
  ];
}

export function galleryTapEnglishFallback(style: SlideshowStyleId): string {
  return getGalleryTapHint(style);
}
