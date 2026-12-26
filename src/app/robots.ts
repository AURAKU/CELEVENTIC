import type { MetadataRoute } from "next";
import { getAppUrlFromEnv } from "@/lib/app-url";

/** Private workspaces, APIs, and invitation tokens must not be indexed. */
export default function robots(): MetadataRoute.Robots {
  const base = getAppUrlFromEnv();
  return {
    rules: [
      {
        userAgent: "*",
        allow: ["/", "/api/digital-business-cards/public/"],
        disallow: [
          "/dashboard",
          "/admin",
          "/api/",
          "/auth/",
          "/invite/",
          "/e/",
          "/seat/",
          "/event-seat/",
          "/event-guide/",
          "/event-help/",
          "/event-menu/",
          "/event-programme/",
          "/event-venue/",
          "/join/",
          "/pay/",
          "/gift/",
          "/memory/",
          "/memorybook/",
          "/memory-upload/",
          "/studio/memorybook",
          "/palm/",
          "/scan/palm",
          "/dev/",
          "/card/",
          "/c/",
          "/n/",
          "/qr/",
          "/admission/",
          "/tap/",
          "/vendor-pass/",
          "/thank-you/",
          "/tickets/guest",
          "/tickets/my",
          "/tickets/orders",
          "/tickets/checkout",
        ],
      },
    ],
    sitemap: `${base.replace(/\/$/, "")}/sitemap.xml`,
    host: "www.celeventic.com",
  };
}