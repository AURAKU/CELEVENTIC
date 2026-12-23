import { prisma } from "@/lib/prisma";

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60);
}

async function uniqueStoreSlug(base: string): Promise<string> {
  const slug = slugify(base) || `store-${Date.now().toString(36)}`;
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? slug : `${slug}-${i + 1}`;
    const exists = await prisma.commerceStorefront.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!exists) return candidate;
  }
  return `${slug}-${Date.now().toString(36)}`;
}

export class CommerceMerchantService {
  async getMine(userId: string) {
    return prisma.commerceMerchant.findFirst({
      where: { userId },
      include: {
        storefront: true,
        vendor: {
          select: {
            id: true,
            businessName: true,
            isVerified: true,
            verificationStatus: true,
            slug: true,
          },
        },
        staff: { take: 20 },
      },
      orderBy: { createdAt: "asc" },
    });
  }

  async register(
    userId: string,
    input: {
      displayName: string;
      merchantKind?: "INDIVIDUAL" | "BUSINESS";
      legalName?: string;
      businessCategory?: string;
      contactEmail?: string;
      contactPhone?: string;
      linkExistingVendor?: boolean;
    }
  ) {
    const existing = await this.getMine(userId);
    if (existing) return existing;

    let vendorId: string | null = null;
    if (input.linkExistingVendor !== false) {
      const vendor = await prisma.vendor.findFirst({
        where: { userId },
        orderBy: { createdAt: "asc" },
        select: { id: true, businessName: true, isVerified: true, verificationStatus: true },
      });
      if (vendor) {
        vendorId = vendor.id;
      }
    }

    const verificationStatus = "NOT_VERIFIED";

    const merchant = await prisma.commerceMerchant.create({
      data: {
        userId,
        vendorId,
        displayName: input.displayName.trim(),
        merchantKind: input.merchantKind ?? "INDIVIDUAL",
        legalName: input.legalName?.trim() || null,
        businessCategory: input.businessCategory?.trim() || null,
        contactEmail: input.contactEmail?.trim() || null,
        contactPhone: input.contactPhone?.trim() || null,
        verificationStatus,
        status: "DRAFT",
        staff: {
          create: { userId, role: "OWNER" },
        },
      },
      include: { storefront: true, staff: true, vendor: true },
    });

    return merchant;
  }

  async upsertStorefront(
    userId: string,
    input: {
      name: string;
      tagline?: string;
      description?: string;
      category?: string;
      logoUrl?: string | null;
      bannerUrl?: string | null;
      slug?: string;
      contactPrefs?: Record<string, unknown>;
      policies?: Record<string, unknown>;
      publish?: boolean;
    }
  ) {
    const merchant = await this.getMine(userId);
    if (!merchant) throw new Error("Register as a merchant first");
    await this.assertCanManage(userId, merchant.id);

    // Never trust client "verified" claims — derive from records
    const trustVerified =
      merchant.verificationStatus === "VERIFIED" ||
      merchant.vendor?.isVerified === true;

    if (merchant.status === "SUSPENDED") {
      throw new Error("Merchant is suspended");
    }

    const createSlug =
      typeof input.slug === "string" && input.slug.trim()
        ? await uniqueStoreSlug(input.slug)
        : merchant.storefront?.slug ?? (await uniqueStoreSlug(input.name));

    const storefront = await prisma.commerceStorefront.upsert({
      where: { merchantId: merchant.id },
      create: {
        merchantId: merchant.id,
        slug: createSlug,
        name: input.name.trim(),
        tagline: input.tagline?.trim() || null,
        description: input.description?.trim() || null,
        category: input.category?.trim() || null,
        logoUrl: input.logoUrl ?? null,
        bannerUrl: input.bannerUrl ?? null,
        contactPrefsJson: JSON.stringify(input.contactPrefs ?? {}),
        policiesJson: JSON.stringify(input.policies ?? {}),
        publishStatus: input.publish ? "PUBLISHED" : "DRAFT",
        publishedAt: input.publish ? new Date() : null,
      },
      update: {
        ...(input.name ? { name: input.name.trim() } : {}),
        ...(input.tagline !== undefined ? { tagline: input.tagline?.trim() || null } : {}),
        ...(input.description !== undefined
          ? { description: input.description?.trim() || null }
          : {}),
        ...(input.category !== undefined ? { category: input.category?.trim() || null } : {}),
        ...(input.logoUrl !== undefined ? { logoUrl: input.logoUrl } : {}),
        ...(input.bannerUrl !== undefined ? { bannerUrl: input.bannerUrl } : {}),
        ...(input.contactPrefs
          ? { contactPrefsJson: JSON.stringify(input.contactPrefs) }
          : {}),
        ...(input.policies ? { policiesJson: JSON.stringify(input.policies) } : {}),
        ...(input.publish === true
          ? { publishStatus: "PUBLISHED", publishedAt: new Date() }
          : {}),
        ...(input.publish === false ? { publishStatus: "DRAFT" } : {}),
      },
    });

    if (input.publish) {
      await prisma.commerceMerchant.update({
        where: { id: merchant.id },
        data: { status: "ACTIVE" },
      });
    }

    return {
      storefront,
      trust: {
        verified: trustVerified,
        verificationStatus: merchant.verificationStatus,
        source: merchant.vendor?.isVerified ? "vendor_record" : "merchant_record",
      },
    };
  }

  async getPublicStorefront(slug: string) {
    const store = await prisma.commerceStorefront.findUnique({
      where: { slug },
      include: {
        merchant: {
          include: {
            vendor: {
              select: {
                id: true,
                slug: true,
                isVerified: true,
                verificationStatus: true,
                rating: true,
                reviewCount: true,
              },
            },
          },
        },
      },
    });
    if (!store || store.publishStatus !== "PUBLISHED") return null;
    if (store.merchant.status === "SUSPENDED") return null;

    const verified =
      store.merchant.verificationStatus === "VERIFIED" ||
      store.merchant.vendor?.isVerified === true;

    const products = await prisma.commerceProduct.findMany({
      where: {
        merchantId: store.merchantId,
        status: "PUBLISHED",
        OR: [{ storefrontId: store.id }, { storefrontId: null }],
      },
      orderBy: { publishedAt: "desc" },
      take: 48,
      include: {
        variants: { where: { isActive: true }, include: { inventory: true }, take: 1 },
        media: { orderBy: { sortOrder: "asc" }, take: 1 },
      },
    });

    return {
      slug: store.slug,
      name: store.name,
      tagline: store.tagline,
      description: store.description,
      category: store.category,
      logoUrl: store.logoUrl,
      bannerUrl: store.bannerUrl,
      policies: JSON.parse(store.policiesJson || "{}"),
      contactPrefs: JSON.parse(store.contactPrefsJson || "{}"),
      trust: {
        verified,
        // Never invent ratings — only surface vendor ratings when linked
        rating: store.merchant.vendor ? Number(store.merchant.vendor.rating) : null,
        reviewCount: store.merchant.vendor?.reviewCount ?? null,
      },
      merchant: {
        id: store.merchant.id,
        displayName: store.merchant.displayName,
        merchantKind: store.merchant.merchantKind,
        vendorSlug: store.merchant.vendor?.slug ?? null,
      },
      products: products.map((p) => ({
        id: p.id,
        title: p.title,
        currency: p.currency,
        priceMinor: p.variants[0]?.priceMinor ?? p.basePriceMinor,
        imageUrl: p.primaryImageUrl ?? p.media[0]?.url ?? null,
        availability:
          (p.variants[0]?.inventory?.availableQty ?? 0) > 0 ? "IN_STOCK" : "OUT_OF_STOCK",
      })),
      catalogStatus: "COM-2_ACTIVE" as const,
    };
  }

  async assertCanManage(userId: string, merchantId: string) {
    const staff = await prisma.commerceStoreStaff.findUnique({
      where: { merchantId_userId: { merchantId, userId } },
    });
    if (!staff || (staff.role !== "OWNER" && staff.role !== "MANAGER")) {
      const merchant = await prisma.commerceMerchant.findFirst({
        where: { id: merchantId, userId },
      });
      if (!merchant) throw new Error("Not authorized to manage this store");
    }
  }

  async addStaff(actorId: string, merchantId: string, userId: string, role: "MANAGER" | "STAFF") {
    await this.assertCanManage(actorId, merchantId);
    return prisma.commerceStoreStaff.upsert({
      where: { merchantId_userId: { merchantId, userId } },
      create: { merchantId, userId, role },
      update: { role },
    });
  }

  async adminSetVerification(
    merchantId: string,
    status: "NOT_VERIFIED" | "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED"
  ) {
    return prisma.commerceMerchant.update({
      where: { id: merchantId },
      data: { verificationStatus: status },
    });
  }

  async adminSuspendStore(merchantId: string) {
    await prisma.$transaction([
      prisma.commerceMerchant.update({
        where: { id: merchantId },
        data: { status: "SUSPENDED", verificationStatus: "SUSPENDED" },
      }),
      prisma.commerceStorefront.updateMany({
        where: { merchantId },
        data: { publishStatus: "SUSPENDED" },
      }),
    ]);
    return { ok: true as const };
  }
}

export const commerceMerchantService = new CommerceMerchantService();
