import type { Metadata } from "next";
import {
  SEO_DEFAULT_OG_IMAGE_PATH,
  SEO_HOME_DESCRIPTION,
  SEO_HOME_TITLE,
  SEO_SITE_NAME,
  absoluteCanonical,
} from "@/lib/seo/constants";
import { CANONICAL_PUBLIC_ORIGIN } from "@/lib/app-url";

export const PRIVATE_ROBOTS: Metadata["robots"] = {
  index: false,
  follow: false,
  googleBot: { index: false, follow: false },
};

export const PRIVATE_WORKSPACE_METADATA: Metadata = {
  robots: PRIVATE_ROBOTS,
};

export type PublicPageMetaInput = {
  /** Document title without template suffix when `absoluteTitle` is true. */
  title: string;
  description: string;
  /** Path starting with `/` — becomes absolute canonical on www.celeventic.com */
  canonicalPath: string;
  /** Use exact title (homepage-style) instead of `%s | Celeventic`. */
  absoluteTitle?: boolean;
  ogImagePath?: string;
  ogType?: "website" | "article";
  noIndex?: boolean;
};

export function buildPublicPageMetadata(input: PublicPageMetaInput): Metadata {
  const canonical = absoluteCanonical(input.canonicalPath);
  const ogImage = input.ogImagePath ?? SEO_DEFAULT_OG_IMAGE_PATH;
  const absoluteOg = ogImage.startsWith("http") ? ogImage : `${CANONICAL_PUBLIC_ORIGIN}${ogImage}`;

  const titleConfig: Metadata["title"] = input.absoluteTitle
    ? { absolute: input.title }
    : input.title;

  return {
    title: titleConfig,
    description: input.description,
    alternates: {
      canonical: input.canonicalPath,
      languages: {
        en: canonical,
        fr: canonical,
        "zh-CN": canonical,
        "x-default": canonical,
      },
    },
    openGraph: {
      title: input.title,
      description: input.description,
      url: canonical,
      siteName: SEO_SITE_NAME,
      type: input.ogType ?? "website",
      locale: "en_GB",
      alternateLocale: ["fr_FR", "zh_CN"],
      images: [{ url: absoluteOg, alt: input.title }],
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: [absoluteOg],
    },
    robots: input.noIndex ? PRIVATE_ROBOTS : { index: true, follow: true },
  };
}

/** Root layout defaults when a page does not override title/description. */
export function rootLayoutMetadata(): Metadata {
  return {
    metadataBase: new URL(CANONICAL_PUBLIC_ORIGIN),
    title: {
      default: SEO_HOME_TITLE,
      template: `%s | ${SEO_SITE_NAME}`,
    },
    description: SEO_HOME_DESCRIPTION,
    applicationName: SEO_SITE_NAME,
    authors: [{ name: SEO_SITE_NAME }],
    creator: SEO_SITE_NAME,
    publisher: SEO_SITE_NAME,
    formatDetection: { email: false, address: false, telephone: false },
    openGraph: {
      siteName: SEO_SITE_NAME,
      locale: "en_GB",
      type: "website",
      images: [{ url: SEO_DEFAULT_OG_IMAGE_PATH }],
    },
  };
}