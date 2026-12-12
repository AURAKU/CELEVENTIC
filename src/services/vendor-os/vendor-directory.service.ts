import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { PUBLIC_GRID_LIMIT, listWindow, paginatedResult } from "@/lib/pagination";
import { seedVendorOs } from "@/services/vendor-os/vendor-os-seed.service";

/** Public marketplace page size. Callers may ask for less, never more than the existing cap. */
const DIRECTORY_PAGE_SIZE = PUBLIC_GRID_LIMIT * 2;
const DIRECTORY_LIMIT_CAP = 48;

function directoryPageLimit(requested?: number) {
  const raw = Number.isFinite(requested) ? Math.floor(requested as number) : DIRECTORY_PAGE_SIZE;
  return Math.min(DIRECTORY_LIMIT_CAP, Math.max(1, raw || DIRECTORY_PAGE_SIZE));
}

export interface DirectoryFilters {
  search?: string;
  category?: string;
  /** vendors excludes venue listings. venues keeps venue listings only. */
  listing?: "vendors" | "venues";
  city?: string;
  region?: string;
  verified?: boolean;
  featured?: boolean;
  minRating?: number;
  priceMin?: number;
  priceMax?: number;
  availableDate?: string;
  sort?: "recommended" | "newest" | "rating" | "verified" | "featured";
  page?: number;
  limit?: number;
}

export class VendorDirectoryService {
  async search(filters: DirectoryFilters = {}) {
    await seedVendorOs();

    const and: Prisma.VendorWhereInput[] = [];
    if (filters.category) and.push(categoryMatch(filters.category));
    if (filters.listing === "venues") and.push(venueListingMatch());
    if (filters.listing === "vendors") and.push({ NOT: venueListingMatch() });
    if (filters.search) {
      and.push({
        OR: [
          { businessName: { contains: filters.search } },
          { bio: { contains: filters.search } },
          { city: { contains: filters.search } },
        ],
      });
    }

    const where: Prisma.VendorWhereInput = {
      isActive: true,
      status: "ACTIVE",
      ...(filters.city ? { city: { contains: filters.city } } : {}),
      ...(filters.region ? { region: { contains: filters.region } } : {}),
      ...(filters.verified ? { isVerified: true } : {}),
      ...(filters.featured ? { isFeatured: true } : {}),
      ...(filters.minRating ? { rating: { gte: filters.minRating } } : {}),
      ...(and.length ? { AND: and } : {}),
    };

    let orderBy: Prisma.VendorOrderByWithRelationInput[] = [{ isFeatured: "desc" }, { rating: "desc" }];
    if (filters.sort === "newest") orderBy = [{ createdAt: "desc" }];
    if (filters.sort === "rating") orderBy = [{ rating: "desc" }];
    if (filters.sort === "verified") orderBy = [{ isVerified: "desc" }, { rating: "desc" }];
    if (filters.sort === "featured") orderBy = [{ isFeatured: "desc" }, { rating: "desc" }];

    const total = await prisma.vendor.count({ where });
    const window = listWindow(filters.page ?? 1, directoryPageLimit(filters.limit), total);
    const vendors = await prisma.vendor.findMany({
      where,
      include: {
        rateCards: { where: { isActive: true }, take: 1 },
        services: { where: { isActive: true }, take: 1 },
        categoryAssignments: { include: { category: true } },
        _count: { select: { reviews: true } },
      },
      orderBy,
      skip: window.skip,
      take: window.limit,
    });

    let items = vendors;
    if (filters.availableDate) {
      const date = new Date(filters.availableDate);
      const unavailable = await prisma.vendorAvailability.findMany({
        where: {
          date: { gte: new Date(date.setHours(0, 0, 0, 0)), lte: new Date(date.setHours(23, 59, 59, 999)) },
          status: { in: ["FULLY_BOOKED", "UNAVAILABLE", "VACATION"] },
        },
        select: { vendorId: true },
      });
      const blocked = new Set(unavailable.map((u) => u.vendorId));
      items = vendors.filter((v) => !blocked.has(v.id));
    }

    return paginatedResult(items, total, window.page, window.limit);
  }

  async getCategories() {
    return prisma.vendorCategory.findMany({ where: { isActive: true }, orderBy: { sortOrder: "asc" } });
  }
}

export const vendorDirectoryService = new VendorDirectoryService();

/** A venue listing is a venue owner, a venue category string, or the Venues assignment. */
export function venueListingMatch(): Prisma.VendorWhereInput {
  return {
    OR: [
      { vendorType: "venue_owner" },
      { category: { contains: "venue" } },
      {
        categoryAssignments: {
          some: { category: { OR: [{ slug: "venues" }, { name: { contains: "Venue" } }] } },
        },
      },
    ],
  };
}

/** Category chip or landing filter: the vendor's category text or an assigned category. */
export function categoryMatch(category: string): Prisma.VendorWhereInput {
  const slug = category.trim().toLowerCase().replace(/\s+/g, "-");
  return {
    OR: [
      { category: { contains: category } },
      {
        categoryAssignments: {
          some: { category: { OR: [{ name: { contains: category } }, { slug: { contains: slug } }] } },
        },
      },
    ],
  };
}
