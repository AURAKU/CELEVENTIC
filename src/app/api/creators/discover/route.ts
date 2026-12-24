import { NextResponse } from "next/server";
import { creatorServices } from "@/services/creators";
import { parsePaginationFromUrl, PUBLIC_GRID_LIMIT } from "@/lib/pagination";

export async function GET(req: Request) {
  const url = new URL(req.url);
  const { page, limit } = parsePaginationFromUrl(req.url, { limit: PUBLIC_GRID_LIMIT });
  const data = await creatorServices.store.listTemplates({
    catalogueOnly: true,
    productType: url.searchParams.get("productType") ?? undefined,
    category: url.searchParams.get("category") ?? undefined,
    search: url.searchParams.get("q") ?? undefined,
    featured: url.searchParams.get("featured") === "true",
    page,
    limit,
  });
  return NextResponse.json({
    success: true,
    data: {
      items: data.items.map((row) => ({
        id: row.id,
        slug: row.slug,
        name: row.name,
        category: row.category,
        style: row.style,
        productType: row.productType,
        licenseType: row.licenseType,
        priceMinor: row.priceMinor,
        currency: row.currency,
        isFeatured: row.isFeatured,
        originOfficial: row.originOfficial,
        thumbnailUrl: row.thumbnailUrl,
        canvas: row.canvas,
        blocks: row.blocks,
      })),
      total: data.total,
      page,
      limit,
    },
  });
}
