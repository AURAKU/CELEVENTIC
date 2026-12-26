import type { MetadataRoute } from "next";
import { getAppUrlFromEnv } from "@/lib/app-url";
import { getPublicSitemapEntries } from "@/lib/seo/public-sitemap-paths";

/** Static public URLs only. Event and invitation tokens are never listed. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = getAppUrlFromEnv().replace(/\/$/, "");
  const now = new Date();
  return getPublicSitemapEntries(now).map((entry) => ({
    url: `${base}${entry.path}`,
    lastModified: entry.lastModified ?? now,
    changeFrequency: entry.changeFrequency,
    priority: entry.priority,
  }));
}