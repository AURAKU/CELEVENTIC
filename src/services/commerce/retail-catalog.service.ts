import { prisma } from "@/lib/prisma";
import { commerceMerchantService } from "@/services/commerce/merchant.service";

function skuFor(merchantId: string, title: string) {
  const base = title
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, "")
    .slice(0, 12);
  return `CM-${merchantId.slice(-6)}-${base || "ITEM"}-${Date.now().toString(36).toUpperCase()}`;
}

/** COM-2 retail catalog — separate from invitation catalogService and CeleYou production_skus. */
export class CommerceRetailCatalogService {
  async createProduct(
    userId: string,
    input: {
      title: string;
      description?: string;
      category?: string;
      subcategory?: string;
      brand?: string;
      condition?: "NEW" | "USED" | "REFURBISHED";
      basePriceMinor: number;
      currency?: string;
      primaryImageUrl?: string;
      mediaUrls?: string[];
      variant?: {
        title?: string;
        attributes?: Record<string, string>;
        priceMinor?: number;
        initialQty?: number;
        moq?: number;
      };
    }
  ) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) throw new Error("Register as a merchant first");
    await commerceMerchantService.assertCanManage(userId, merchant.id);
    if (input.basePriceMinor < 0 || !Number.isFinite(input.basePriceMinor)) {
      throw new Error("Invalid price");
    }

    const product = await prisma.commerceProduct.create({
      data: {
        merchantId: merchant.id,
        storefrontId: merchant.storefront?.id ?? null,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        category: input.category?.trim() || null,
        subcategory: input.subcategory?.trim() || null,
        brand: input.brand?.trim() || null,
        condition: input.condition ?? "NEW",
        status: "DRAFT",
        currency: input.currency ?? "GHS",
        basePriceMinor: Math.round(input.basePriceMinor),
        primaryImageUrl: input.primaryImageUrl ?? null,
        media: input.mediaUrls?.length
          ? {
              create: input.mediaUrls.slice(0, 12).map((url, i) => ({
                url,
                sortOrder: i,
                isPrimary: i === 0,
                kind: "IMAGE",
              })),
            }
          : undefined,
      },
    });

    const price = input.variant?.priceMinor ?? input.basePriceMinor;
    const variant = await prisma.commerceProductVariant.create({
      data: {
        productId: product.id,
        skuCode: skuFor(merchant.id, input.title),
        title: input.variant?.title ?? "Default",
        attributesJson: JSON.stringify(input.variant?.attributes ?? {}),
        priceMinor: Math.round(price),
        currency: input.currency ?? "GHS",
        moq: input.variant?.moq ?? 1,
        inventory: {
          create: {
            availableQty: Math.max(0, Math.floor(input.variant?.initialQty ?? 0)),
            reservedQty: 0,
            soldQty: 0,
          },
        },
      },
      include: { inventory: true },
    });

    if ((variant.inventory?.availableQty ?? 0) > 0 && variant.inventory) {
      await prisma.commerceInventoryMovement.create({
        data: {
          inventoryId: variant.inventory.id,
          kind: "ADJUST",
          deltaAvailable: variant.inventory.availableQty,
          reason: "Initial stock",
          actorUserId: userId,
        },
      });
    }

    return { product, variant };
  }

  async publishProduct(userId: string, productId: string) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) throw new Error("Merchant required");
    const product = await prisma.commerceProduct.findFirst({
      where: { id: productId, merchantId: merchant.id },
      include: { variants: { include: { inventory: true } } },
    });
    if (!product) throw new Error("Product not found");
    const hasStock = product.variants.some((v) => (v.inventory?.availableQty ?? 0) > 0);
    return prisma.commerceProduct.update({
      where: { id: productId },
      data: {
        status: hasStock ? "PUBLISHED" : "OUT_OF_STOCK",
        publishedAt: new Date(),
      },
    });
  }

  async adjustInventory(
    userId: string,
    variantId: string,
    deltaAvailable: number,
    reason?: string
  ) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) throw new Error("Merchant required");
    const variant = await prisma.commerceProductVariant.findFirst({
      where: { id: variantId, product: { merchantId: merchant.id } },
      include: { inventory: true, product: true },
    });
    if (!variant?.inventory) throw new Error("Variant inventory not found");

    return prisma.$transaction(async (tx) => {
      const inv = await tx.commerceInventory.findUnique({
        where: { id: variant.inventory!.id },
      });
      if (!inv) throw new Error("Inventory missing");
      const next = inv.availableQty + deltaAvailable;
      if (next < 0) throw new Error("Insufficient inventory");
      const updated = await tx.commerceInventory.update({
        where: { id: inv.id },
        data: { availableQty: next },
      });
      await tx.commerceInventoryMovement.create({
        data: {
          inventoryId: inv.id,
          kind: "ADJUST",
          deltaAvailable,
          reason: reason?.slice(0, 200) || "Manual adjustment",
          actorUserId: userId,
        },
      });
      if (next === 0 && variant.product.status === "PUBLISHED") {
        await tx.commerceProduct.update({
          where: { id: variant.productId },
          data: { status: "OUT_OF_STOCK" },
        });
      }
      return updated;
    });
  }

  async addVariant(
    userId: string,
    productId: string,
    input: {
      title: string;
      attributes?: Record<string, string>;
      priceMinor: number;
      initialQty?: number;
      moq?: number;
    }
  ) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) throw new Error("Merchant required");
    const product = await prisma.commerceProduct.findFirst({
      where: { id: productId, merchantId: merchant.id },
    });
    if (!product) throw new Error("Product not found");
    if (input.priceMinor < 0) throw new Error("Invalid price");

    return prisma.commerceProductVariant.create({
      data: {
        productId,
        skuCode: skuFor(merchant.id, `${product.title}-${input.title}`),
        title: input.title.trim(),
        attributesJson: JSON.stringify(input.attributes ?? {}),
        priceMinor: Math.round(input.priceMinor),
        currency: product.currency,
        moq: input.moq ?? 1,
        inventory: {
          create: {
            availableQty: Math.max(0, Math.floor(input.initialQty ?? 0)),
          },
        },
      },
      include: { inventory: true },
    });
  }

  async listMerchantProducts(userId: string, page = 1, pageSize = 20) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) return { items: [], total: 0, page, pageSize };
    const take = Math.min(50, Math.max(1, pageSize));
    const skip = (Math.max(1, page) - 1) * take;
    const where = { merchantId: merchant.id, status: { not: "ARCHIVED" } };
    const [items, total] = await Promise.all([
      prisma.commerceProduct.findMany({
        where,
        include: {
          variants: { include: { inventory: true }, take: 20 },
          media: { orderBy: { sortOrder: "asc" }, take: 6 },
        },
        orderBy: { updatedAt: "desc" },
        skip,
        take,
      }),
      prisma.commerceProduct.count({ where }),
    ]);
    return { items, total, page, pageSize: take };
  }

  async searchPublic(input: {
    q?: string;
    category?: string;
    page?: number;
    pageSize?: number;
    merchantId?: string;
  }) {
    const take = Math.min(48, Math.max(1, input.pageSize ?? 24));
    const page = Math.max(1, input.page ?? 1);
    const skip = (page - 1) * take;
    const q = input.q?.trim();
    const where = {
      status: "PUBLISHED" as const,
      ...(input.category ? { category: input.category } : {}),
      ...(input.merchantId ? { merchantId: input.merchantId } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q } },
              { description: { contains: q } },
              { brand: { contains: q } },
            ],
          }
        : {}),
    };
    const [items, total] = await Promise.all([
      prisma.commerceProduct.findMany({
        where,
        include: {
          merchant: {
            select: {
              displayName: true,
              verificationStatus: true,
              vendor: { select: { isVerified: true } },
            },
          },
          variants: { where: { isActive: true }, include: { inventory: true }, take: 5 },
          media: { orderBy: { sortOrder: "asc" }, take: 1 },
          storefront: { select: { slug: true, name: true } },
        },
        orderBy: { publishedAt: "desc" },
        skip,
        take,
      }),
      prisma.commerceProduct.count({ where }),
    ]);
    return {
      items: items.map((p) => ({
        id: p.id,
        title: p.title,
        category: p.category,
        condition: p.condition,
        currency: p.currency,
        priceMinor: p.variants[0]?.priceMinor ?? p.basePriceMinor,
        imageUrl: p.primaryImageUrl ?? p.media[0]?.url ?? null,
        availability:
          (p.variants[0]?.inventory?.availableQty ?? 0) > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
        seller: {
          name: p.merchant.displayName,
          verified:
            p.merchant.verificationStatus === "VERIFIED" ||
            p.merchant.vendor?.isVerified === true,
          storeSlug: p.storefront?.slug ?? null,
        },
        rating: null as number | null,
      })),
      total,
      page,
      pageSize: take,
    };
  }

  async getPublicProduct(productId: string) {
    const p = await prisma.commerceProduct.findFirst({
      where: { id: productId, status: { in: ["PUBLISHED", "OUT_OF_STOCK"] } },
      include: {
        merchant: {
          select: {
            id: true,
            displayName: true,
            verificationStatus: true,
            vendor: { select: { isVerified: true, slug: true } },
          },
        },
        storefront: { select: { slug: true, name: true } },
        variants: { where: { isActive: true }, include: { inventory: true } },
        media: { orderBy: { sortOrder: "asc" } },
      },
    });
    if (!p) return null;
    return {
      ...p,
      trust: {
        verified:
          p.merchant.verificationStatus === "VERIFIED" ||
          p.merchant.vendor?.isVerified === true,
      },
      checkoutStatus: "COM-4_GATED" as const,
    };
  }

  async addProductMedia(
    userId: string,
    productId: string,
    input: { url: string; kind?: "IMAGE" | "VIDEO"; makePrimary?: boolean }
  ) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) throw new Error("Merchant required");
    const product = await prisma.commerceProduct.findFirst({
      where: { id: productId, merchantId: merchant.id },
      include: { media: true },
    });
    if (!product) throw new Error("Product not found");
    if (!input.url?.trim()) throw new Error("Media URL required");

    const sortOrder = product.media.length;
    const makePrimary = input.makePrimary === true || product.media.length === 0;

    return prisma.$transaction(async (tx) => {
      if (makePrimary) {
        await tx.commerceProductMedia.updateMany({
          where: { productId },
          data: { isPrimary: false },
        });
        await tx.commerceProduct.update({
          where: { id: productId },
          data: { primaryImageUrl: input.url.trim() },
        });
      }
      return tx.commerceProductMedia.create({
        data: {
          productId,
          url: input.url.trim(),
          kind: input.kind ?? "IMAGE",
          sortOrder,
          isPrimary: makePrimary,
        },
      });
    });
  }

  async reorderProductMedia(userId: string, productId: string, orderedMediaIds: string[]) {
    const merchant = await commerceMerchantService.getMine(userId);
    if (!merchant) throw new Error("Merchant required");
    const product = await prisma.commerceProduct.findFirst({
      where: { id: productId, merchantId: merchant.id },
      include: { media: true },
    });
    if (!product) throw new Error("Product not found");
    const owned = new Set(product.media.map((m) => m.id));
    if (orderedMediaIds.length !== product.media.length) {
      throw new Error("Must reorder all media items");
    }
    for (const id of orderedMediaIds) {
      if (!owned.has(id)) throw new Error("Invalid media id");
    }

    await prisma.$transaction(
      orderedMediaIds.map((id, i) =>
        prisma.commerceProductMedia.update({
          where: { id },
          data: { sortOrder: i, isPrimary: i === 0 },
        })
      )
    );
    const primary = await prisma.commerceProductMedia.findFirst({
      where: { productId, sortOrder: 0 },
    });
    if (primary) {
      await prisma.commerceProduct.update({
        where: { id: productId },
        data: { primaryImageUrl: primary.url },
      });
    }
    return this.listMerchantProducts(userId);
  }
}

export const commerceRetailCatalogService = new CommerceRetailCatalogService();
