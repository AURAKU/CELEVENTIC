import { prisma } from "@/lib/prisma";

/** COM-3 — saved products / wishlists. Server-authoritative; per-user isolation. */
export class CommerceWishlistService {
  async ensureDefaultCollection(userId: string) {
    const existing = await prisma.commerceWishlistCollection.findFirst({
      where: { userId, kind: "DEFAULT" },
    });
    if (existing) return existing;
    return prisma.commerceWishlistCollection.create({
      data: { userId, name: "Saved", kind: "DEFAULT" },
    });
  }

  async saveProduct(userId: string, productId: string, collectionId?: string) {
    const product = await prisma.commerceProduct.findFirst({
      where: { id: productId, status: { in: ["PUBLISHED", "OUT_OF_STOCK"] } },
    });
    if (!product) throw new Error("Product not available to save");

    let collId = collectionId;
    if (collId) {
      const owned = await prisma.commerceWishlistCollection.findFirst({
        where: { id: collId, userId },
      });
      if (!owned) throw new Error("Collection not found");
    } else {
      collId = (await this.ensureDefaultCollection(userId)).id;
    }

    return prisma.commerceSavedProduct.upsert({
      where: { userId_productId: { userId, productId } },
      create: { userId, productId, collectionId: collId },
      update: { collectionId: collId },
    });
  }

  async removeProduct(userId: string, productId: string) {
    await prisma.commerceSavedProduct.deleteMany({ where: { userId, productId } });
    return { removed: true };
  }

  async isSaved(userId: string, productId: string) {
    const row = await prisma.commerceSavedProduct.findUnique({
      where: { userId_productId: { userId, productId } },
    });
    return Boolean(row);
  }

  async listSaved(
    userId: string,
    input?: { page?: number; pageSize?: number; collectionId?: string }
  ) {
    const page = Math.max(1, input?.page ?? 1);
    const pageSize = Math.min(48, Math.max(1, input?.pageSize ?? 24));
    const where = {
      userId,
      ...(input?.collectionId ? { collectionId: input.collectionId } : {}),
    };
    const [total, rows] = await Promise.all([
      prisma.commerceSavedProduct.count({ where }),
      prisma.commerceSavedProduct.findMany({
        where,
        orderBy: { createdAt: "desc" },
        skip: (page - 1) * pageSize,
        take: pageSize,
        include: {
          product: {
            include: {
              variants: { where: { isActive: true }, include: { inventory: true }, take: 1 },
              media: { orderBy: { sortOrder: "asc" }, take: 1 },
              merchant: { select: { displayName: true, verificationStatus: true } },
            },
          },
        },
      }),
    ]);

    return {
      page,
      pageSize,
      total,
      items: rows
        .filter((r) => r.product.status === "PUBLISHED" || r.product.status === "OUT_OF_STOCK")
        .map((r) => ({
          savedId: r.id,
          savedAt: r.createdAt.toISOString(),
          collectionId: r.collectionId,
          product: {
            id: r.product.id,
            title: r.product.title,
            status: r.product.status,
            currency: r.product.currency,
            priceMinor: r.product.variants[0]?.priceMinor ?? r.product.basePriceMinor,
            imageUrl: r.product.primaryImageUrl ?? r.product.media[0]?.url ?? null,
            availability:
              (r.product.variants[0]?.inventory?.availableQty ?? 0) > 0
                ? "IN_STOCK"
                : "OUT_OF_STOCK",
            seller: r.product.merchant.displayName,
          },
        })),
    };
  }

  async createCollection(userId: string, name: string) {
    const trimmed = name.trim().slice(0, 80);
    if (trimmed.length < 1) throw new Error("Collection name required");
    return prisma.commerceWishlistCollection.create({
      data: { userId, name: trimmed, kind: "CUSTOM" },
    });
  }

  async listCollections(userId: string) {
    await this.ensureDefaultCollection(userId);
    return prisma.commerceWishlistCollection.findMany({
      where: { userId },
      orderBy: { createdAt: "asc" },
      include: { _count: { select: { items: true } } },
    });
  }
}

export const commerceWishlistService = new CommerceWishlistService();
