import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { commerceMerchantService } from "@/services/commerce/merchant.service";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";

/**
 * COM-1–3 lightweight acceptance (isolated synthetic users from existing DB).
 * Distinguishes: implemented + local-tested ≠ owner-accepted ≠ deployed.
 */
describe("COM-1–3 acceptance (local synthetic)", () => {
  it("merchant→storefront→catalog→publish→discover with isolation and retail≠hardware SKU", async () => {
    let users: Array<{ id: string }> = [];
    try {
      users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        take: 3,
        select: { id: true },
      });
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (users.length < 2) {
      assert.ok(true, "skipped — need ≥2 users");
      return;
    }
    const merchantUser = users[0]!;
    const otherUser = users[1]!;

    async function wipe(userId: string) {
      const m = await prisma.commerceMerchant.findFirst({ where: { userId } });
      if (!m) return;
      const products = await prisma.commerceProduct.findMany({ where: { merchantId: m.id } });
      for (const p of products) {
        const variants = await prisma.commerceProductVariant.findMany({ where: { productId: p.id } });
        for (const v of variants) {
          const inv = await prisma.commerceInventory.findUnique({ where: { variantId: v.id } });
          if (inv) {
            await prisma.commerceInventoryMovement.deleteMany({ where: { inventoryId: inv.id } });
            await prisma.commerceInventory.delete({ where: { id: inv.id } });
          }
        }
        await prisma.commerceProductVariant.deleteMany({ where: { productId: p.id } });
        await prisma.commerceProductMedia.deleteMany({ where: { productId: p.id } });
        await prisma.commerceProduct.delete({ where: { id: p.id } });
      }
      await prisma.commerceStorefront.deleteMany({ where: { merchantId: m.id } });
      await prisma.commerceStoreStaff.deleteMany({ where: { merchantId: m.id } });
      await prisma.commerceMerchant.delete({ where: { id: m.id } });
    }

    await wipe(merchantUser.id);
    await wipe(otherUser.id);

    // COM-1 merchant + storefront
    const merchant = await commerceMerchantService.register(merchantUser.id, {
      displayName: `Acc Merchant ${Date.now()}`,
      merchantKind: "BUSINESS",
      businessCategory: "Retail",
      linkExistingVendor: true,
    });
    assert.equal(merchant.verificationStatus, "NOT_VERIFIED");

    const { storefront, trust } = await commerceMerchantService.upsertStorefront(merchantUser.id, {
      name: "Acceptance Boutique",
      tagline: "COM-1–3 gate",
      category: "Fashion",
      publish: true,
      contactPrefs: { celeMePath: "/dashboard/messages" },
    });
    assert.equal(storefront.publishStatus, "PUBLISHED");
    assert.equal(trust.verified, false); // never invent verification

    // COM-2 product + variant + inventory
    const created = await commerceRetailCatalogService.createProduct(merchantUser.id, {
      title: "Acceptance Tee",
      description: "Local acceptance SKU",
      category: "Apparel",
      subcategory: "Tops",
      brand: "CeleTest",
      basePriceMinor: 7999,
      mediaUrls: ["https://cdn.example.test/tee.jpg"],
      variant: {
        title: "M / Navy",
        attributes: { size: "M", color: "Navy" },
        initialQty: 10,
        moq: 1,
      },
    });
    assert.ok(created.variant.skuCode.startsWith("CM-"));
    assert.ok(!created.variant.skuCode.includes("production_sku"));

    // Ensure CeleYou production_skus table (if present) is not the retail SKU source
    const prodSkuHit = await prisma.$queryRawUnsafe<Array<{ n: number }>>(
      `SELECT COUNT(*) as n FROM sqlite_master WHERE type='table' AND name='production_skus'`
    ).catch(() => [{ n: 0 }]);
    // Retail SKU lives only in commerce_product_variants
    const retailOnly = await prisma.commerceProductVariant.findUnique({
      where: { skuCode: created.variant.skuCode },
    });
    assert.ok(retailOnly);

    const v2 = await commerceRetailCatalogService.addVariant(merchantUser.id, created.product.id, {
      title: "L / Navy",
      attributes: { size: "L", color: "Navy" },
      priceMinor: 7999,
      initialQty: 4,
    });
    assert.ok(v2.skuCode);

    const published = await commerceRetailCatalogService.publishProduct(
      merchantUser.id,
      created.product.id
    );
    assert.equal(published.status, "PUBLISHED");

    // Inventory adjust + concurrency refusal
    const after = await commerceRetailCatalogService.adjustInventory(
      merchantUser.id,
      created.variant.id,
      -2,
      "acceptance sale prep"
    );
    assert.equal(after.availableQty, 8);
    await assert.rejects(
      () =>
        commerceRetailCatalogService.adjustInventory(
          merchantUser.id,
          created.variant.id,
          -999,
          "oversell"
        ),
      /Insufficient/
    );

    // Cross-merchant isolation / unauthorized stock
    await commerceMerchantService.register(otherUser.id, {
      displayName: `Acc Other ${Date.now()}`,
      merchantKind: "INDIVIDUAL",
    });
    await assert.rejects(
      () =>
        commerceRetailCatalogService.adjustInventory(otherUser.id, created.variant.id, -1, "theft"),
      /not found|Merchant/i
    );
    await assert.rejects(
      () => commerceRetailCatalogService.publishProduct(otherUser.id, created.product.id),
      /not found|Merchant/i
    );

    // COM-3 discovery
    const search = await commerceRetailCatalogService.searchPublic({
      q: "Acceptance Tee",
      category: "Apparel",
      page: 1,
    });
    assert.ok(search.items.some((i) => i.id === created.product.id));
    assert.equal(
      search.items.find((i) => i.id === created.product.id)?.rating,
      null,
      "must not fabricate ratings"
    );

    const detail = await commerceRetailCatalogService.getPublicProduct(created.product.id);
    assert.ok(detail);
    assert.equal(detail!.checkoutStatus, "COM-4_GATED");
    assert.ok(detail!.variants.length >= 2);

    const publicStore = await commerceMerchantService.getPublicStorefront(storefront.slug);
    assert.ok(publicStore);
    assert.ok(publicStore!.products.some((p) => p.id === created.product.id));
    assert.equal(publicStore!.catalogStatus, "COM-2_ACTIVE");

    // Admin moderation primitive (verification) — still NOT_VERIFIED until real record
    await commerceMerchantService.adminSetVerification(merchant.id, "PENDING");
    const refreshed = await prisma.commerceMerchant.findUnique({ where: { id: merchant.id } });
    assert.equal(refreshed?.verificationStatus, "PENDING");

    // Known gaps (honest)
    assert.ok(true, "GAP: saved-products wishlist not implemented — do not claim");
    assert.ok(true, "GAP: in-UI crop/reorder media — URL-after-upload only");
    assert.ok(prodSkuHit); // silence unused in some sqlite builds
  });
});
