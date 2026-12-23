import { NextResponse } from "next/server";
import { vendorDirectoryService } from "@/services/vendor-os/vendor-directory.service";
import { PUBLIC_GRID_LIMIT } from "@/lib/pagination";
import { toPublicVendorCard } from "@/lib/privacy/public-vendor";

export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const listingParam = p.get("listing");
  const listing = listingParam === "vendors" || listingParam === "venues" ? listingParam : undefined;
  const data = await vendorDirectoryService.search({
    search: p.get("search") ?? undefined,
    category: p.get("category") ?? undefined,
    listing,
    city: p.get("city") ?? undefined,
    region: p.get("region") ?? undefined,
    verified: p.get("verified") === "true",
    featured: p.get("featured") === "true",
    minRating: p.get("minRating") ? Number(p.get("minRating")) : undefined,
    availableDate: p.get("date") ?? undefined,
    sort: (p.get("sort") as "recommended" | "newest" | "rating" | "verified" | "featured") ?? "recommended",
    page: p.get("page") ? Number(p.get("page")) : 1,
    limit: p.get("limit") ? Number(p.get("limit")) : PUBLIC_GRID_LIMIT * 2,
  });
  const categories = await vendorDirectoryService.getCategories();
  return NextResponse.json({
    success: true,
    data: {
      page: data.page,
      pages: data.pages,
      total: data.total,
      limit: data.limit,
      hasMore: data.hasMore,
      items: data.items.map((vendor) => ({
        ...toPublicVendorCard(vendor as unknown as Record<string, unknown>),
        rateCards: vendor.rateCards,
        services: vendor.services,
        categoryAssignments: vendor.categoryAssignments,
        _count: vendor._count,
      })),
      categories,
    },
  });
}
