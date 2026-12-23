import { prisma } from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
import { PUBLIC_GRID_LIMIT, listWindow, paginatedResult } from "@/lib/pagination";
import { DEFAULT_VENDOR_CATEGORIES } from "@/lib/vendor-os/constants";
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

    // Availability must narrow the query before count/skip/take so page totals stay honest.
    if (filters.availableDate) {
      const day = availableDayBounds(filters.availableDate);
      if (day) {
        const unavailable = await prisma.vendorAvailability.findMany({
          where: {
            date: { gte: day.start, lte: day.end },
            status: { in: ["FULLY_BOOKED", "UNAVAILABLE", "VACATION"] },
          },
          select: { vendorId: true },
        });
        const blocked = [...new Set(unavailable.map((row) => row.vendorId))];
        if (blocked.length) and.push({ id: { notIn: blocked } });
      }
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
    const items = await prisma.vendor.findMany({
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

/** Legacy `vendors.category` strings (e.g. catering) vs taxonomy slugs (caterers). */
const LEGACY_CATEGORY_ALIASES: Record<string, string[]> = {
  caterers: ["catering", "caterer"],
  venues: ["venue"],
  photographers: ["photographer", "photo"],
  videographers: ["videographer", "video"],
  decorators: ["decorator", "decor"],
  florists: ["florist", "flowers"],
  djs: ["dj"],
  mcs: ["mc", "emcee"],
};

/** Category chip or landing filter: the vendor's category text or an assigned category. */
export function categoryMatch(category: string): Prisma.VendorWhereInput {
  const trimmed = category.trim();
  const slug = trimmed.toLowerCase().replace(/\s+/g, "-");
  const known = DEFAULT_VENDOR_CATEGORIES.find(
    (row) => row.slug === slug || row.name.toLowerCase() === trimmed.toLowerCase()
  );
  const legacyTerms = new Set<string>([trimmed, slug]);
  if (known) {
    legacyTerms.add(known.slug);
    legacyTerms.add(known.name);
    for (const alias of LEGACY_CATEGORY_ALIASES[known.slug] ?? []) legacyTerms.add(alias);
  }
  const categoryOr: Prisma.VendorWhereInput[] = [];
  for (const term of legacyTerms) {
    if (term) categoryOr.push({ category: { contains: term } });
  }
  categoryOr.push({
    categoryAssignments: {
      some: {
        category: {
          OR: [
            { slug },
            { name: { contains: trimmed } },
            ...(known ? [{ slug: known.slug }, { name: known.name }] : []),
          ],
        },
      },
    },
  });
  return { OR: categoryOr };
}

/** Inclusive UTC day window for an availability date string. Invalid input returns null. */
export function availableDayBounds(raw: string): { start: Date; end: Date } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) return null;
  const start = new Date(parsed);
  start.setUTCHours(0, 0, 0, 0);
  const end = new Date(parsed);
  end.setUTCHours(23, 59, 59, 999);
  return { start, end };
}
