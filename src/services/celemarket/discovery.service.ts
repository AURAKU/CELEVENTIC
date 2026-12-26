import { prisma } from "@/lib/prisma";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";
import { vendorDirectoryService } from "@/services/vendor-os/vendor-directory.service";
import { toPublicVendorCard } from "@/lib/privacy/public-vendor";
import { listPublicCatalogue } from "@/services/celeyou-hardware/commerce.service";
import type { CeleMarketDiscoveryMode } from "@/lib/ecosystem/celemarket-identity";
import type { DiscoveryItem, DiscoveryQuery } from "@/lib/celemarket/types";

function modeForProduct(category: string | null | undefined): CeleMarketDiscoveryMode {
  const value = (category ?? "").toLowerCase();
  if (value.includes("rent")) return "RENT";
  if (value.includes("wholesale")) return "WHOLESALE";
  if (value.includes("digital") || value.includes("template")) return "SHOP";
  return "SHOP";
}

function modeForVendor(listing: { category?: string | null; vendorType?: string | null }): CeleMarketDiscoveryMode {
  const blob = `${listing.category ?? ""} ${listing.vendorType ?? ""}`.toLowerCase();
  if (blob.includes("venue")) return "RESERVE";
  if (blob.includes("rent")) return "RENT";
  if (blob.includes("hire") || blob.includes("staff") || blob.includes("personnel")) return "HIRE";
  return "BOOK";
}

async function safe<T>(fn: () => Promise<T>, fallback: T): Promise<T> {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

export async function searchCeleMarketDiscovery(query: DiscoveryQuery) {
  const mode = query.mode && query.mode !== "ALL" ? query.mode : "ALL";
  const q = query.q?.trim() || undefined;
  const page = Math.max(1, query.page ?? 1);
  const items: DiscoveryItem[] = [];

  const wantShop = mode === "ALL" || mode === "SHOP" || mode === "WHOLESALE" || mode === "RENT";
  const wantVendors = mode === "ALL" || mode === "BOOK" || mode === "HIRE" || mode === "RESERVE" || mode === "RENT";
  const wantHardware = mode === "ALL" || mode === "SHOP";

  if (wantShop) {
    const catalog = await safe(
      () =>
        commerceRetailCatalogService.searchPublic({
          q,
          category: query.category,
          page,
          pageSize: 24,
        }),
      { items: [], total: 0, page, pageSize: 24 }
    );
    for (const product of catalog.items as Array<{
      id: string;
      title: string;
      category?: string | null;
      priceMinor: number;
      currency: string;
      imageUrl: string | null;
      availability: string;
      seller: { name: string; verified: boolean; storeSlug: string | null };
    }>) {
      const productMode = modeForProduct(product.category);
      if (mode !== "ALL" && productMode !== mode && !(mode === "WHOLESALE" && productMode === "SHOP")) {
        continue;
      }
      items.push({
        id: `product:${product.id}`,
        kind: "product",
        mode: mode === "WHOLESALE" ? "WHOLESALE" : productMode,
        title: product.title,
        subtitle: product.seller.name,
        href: `/shop/products/${product.id}`,
        priceMinor: product.priceMinor,
        currency: product.currency,
        availability: product.availability,
        verified: product.seller.verified,
        merchantKey: product.seller.storeSlug || product.seller.name,
        merchantName: product.seller.name,
        imageUrl: product.imageUrl,
        city: null,
      });
    }
  }

  if (wantHardware) {
    const hardware = await safe(
      async () => listPublicCatalogue({ q: q ?? null, category: query.category ?? null }),
      { products: [], categories: [], deliveryMethods: [], honesty: { fabricatedStock: false, liveFindMy: false, liveCourierGps: false, liveMoney: false } }
    );
    for (const product of hardware.products.slice(0, 24)) {
      items.push({
        id: `hardware:${product.id}`,
        kind: "hardware",
        mode: "SHOP",
        title: product.name,
        subtitle: "Official CeleYou Store",
        href: `/celeyou/shop/${product.slug}`,
        priceMinor: product.retailPriceMinor ?? null,
        currency: "GHS",
        availability: product.availability,
        verified: true,
        merchantKey: "celeyou-official",
        merchantName: "Official CeleYou Store",
        imageUrl: product.photoUrls?.[0] ?? null,
        city: null,
      });
    }
  }

  if (wantVendors) {
    const listing = mode === "RESERVE" ? "venues" : mode === "BOOK" || mode === "HIRE" ? "vendors" : undefined;
    const directory = await safe(
      () =>
        vendorDirectoryService.search({
          search: q,
          category: query.category,
          listing,
          city: query.city,
          page,
          limit: 24,
          sort: "recommended",
        }),
      { items: [], total: 0, page, pages: 1, limit: 24, hasMore: false }
    );
    for (const raw of directory.items) {
      const vendor = toPublicVendorCard(raw as unknown as Record<string, unknown>);
      const vendorMode = modeForVendor(vendor);
      if (mode !== "ALL" && vendorMode !== mode && !(mode === "RENT" && vendorMode === "BOOK")) continue;
      items.push({
        id: `vendor:${vendor.id}`,
        kind: vendorMode === "RESERVE" ? "venue" : "vendor",
        mode: vendorMode,
        title: vendor.businessName,
        subtitle: [vendor.category, vendor.city].filter(Boolean).join(" · ") || "Event professional",
        href: `/vendors/${vendor.slug}`,
        priceMinor: null,
        currency: null,
        availability: vendor.isActive ? "listed" : "inactive",
        verified: vendor.isVerified,
        merchantKey: vendor.slug,
        merchantName: vendor.businessName,
        imageUrl: vendor.profileImage,
        city: vendor.city,
      });
    }
  }

  const storefronts = await safe(
    () =>
      prisma.commerceStorefront.findMany({
        where: {
          publishStatus: "PUBLISHED",
          ...(q ? { OR: [{ name: { contains: q } }, { tagline: { contains: q } }] } : {}),
        },
        take: 12,
        orderBy: { publishedAt: "desc" },
        select: { slug: true, name: true, tagline: true, category: true, logoUrl: true },
      }),
    []
  );

  if (mode === "ALL" || mode === "SHOP") {
    for (const store of storefronts) {
      items.push({
        id: `store:${store.slug}`,
        kind: "storefront",
        mode: "SHOP",
        title: store.name,
        subtitle: store.tagline || store.category || "Storefront",
        href: `/store/${store.slug}`,
        priceMinor: null,
        currency: null,
        availability: "published",
        verified: false,
        merchantKey: store.slug,
        merchantName: store.name,
        imageUrl: store.logoUrl,
        city: null,
      });
    }
  }

  return {
    items,
    page,
    honesty: {
      liveMoney: false,
      fabricatedStock: false,
      liveCourierGps: false,
      liveStreaming: false,
      escrow: false,
    },
    sources: {
      retail: "/api/commerce/products",
      hardware: "/api/celeyou/hardware/catalogue",
      vendors: "/api/vendor-os/directory",
      storefronts: "/api/commerce/storefronts",
    },
  };
}
