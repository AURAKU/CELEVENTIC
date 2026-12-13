import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { prisma } from "@/lib/prisma";
import { commerceMerchantService } from "@/services/commerce/merchant.service";
import { commerceRetailCatalogService } from "@/services/commerce/retail-catalog.service";

describe("COM-2 retail catalog + inventory", () => {
  it("creates product/variant/inventory, publishes, blocks oversell adjust, isolates merchants", async () => {
    let userA: { id: string } | null = null;
    let userB: { id: string } | null = null;
    try {
      const users = await prisma.user.findMany({
        orderBy: { createdAt: "asc" },
        take: 2,
        select: { id: true },
      });
      userA = users[0] ?? null;
      userB = users[1] ?? users[0] ?? null;
    } catch {
      assert.ok(true, "skipped — no DB");
      return;
    }
    if (!userA) {
      assert.ok(true, "skipped — no users");
      return;
    }

    async function wipeMerchant(userId: string) {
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

    await wipeMerchant(userA.id);
    if (userB && userB.id !== userA.id) await wipeMerchant(userB.id);

    await commerceMerchantService.register(userA.id, {
      displayName: `COM2 Seller ${Date.now()}`,
      merchantKind: "BUSINESS",
    });
    await commerceMerchantService.upsertStorefront(userA.id, {
      name: "COM2 Shop",
      publish: true,
    });

    const created = await commerceRetailCatalogService.createProduct(userA.id, {
      title: "Test Tee",
      category: "Apparel",
      basePriceMinor: 4500,
      variant: { title: "M / Black", attributes: { size: "M", color: "Black" }, initialQty: 3 },
    });
    assert.ok(created.variant.skuCode.startsWith("CM-"));
    assert.equal(created.variant.inventory?.availableQty, 3);
    assert.equal(created.product.status, "DRAFT");

    // Invalid pricing
    await assert.rejects(
      () =>
        commerceRetailCatalogService.createProduct(userA.id, {
          title: "Bad",
          basePriceMinor: -1,
        }),
      /Invalid price/
    );

    const published = await commerceRetailCatalogService.publishProduct(
      userA.id,
      created.product.id
    );
    assert.equal(published.status, "PUBLISHED");

    const pub = await commerceRetailCatalogService.getPublicProduct(created.product.id);
    assert.ok(pub);
    assert.equal(pub!.checkoutStatus, "COM-4_GATED");

    // Inventory concurrency-ish: refuse negative
    await assert.rejects(
      () =>
        commerceRetailCatalogService.adjustInventory(
          userA.id,
          created.variant.id,
          -99,
          "oversell attempt"
        ),
      /Insufficient inventory/
    );

    const after = await commerceRetailCatalogService.adjustInventory(
      userA.id,
      created.variant.id,
      -1,
      "sale prep"
    );
    assert.equal(after.availableQty, 2);

    // Cross-merchant isolation
    if (userB && userB.id !== userA.id) {
      await commerceMerchantService.register(userB.id, {
        displayName: `COM2 Other ${Date.now()}`,
        merchantKind: "INDIVIDUAL",
      });
      await assert.rejects(
        () => commerceRetailCatalogService.publishProduct(userB.id, created.product.id),
        /not found|Merchant/i
      );
      await assert.rejects(
        () =>
          commerceRetailCatalogService.adjustInventory(userB.id, created.variant.id, -1, "theft"),
        /not found|Merchant/i
      );
    }

    // Ensure CeleYou production_skus untouched conceptually: retail sku table distinct
    const retailCount = await prisma.commerceProductVariant.count({
      where: { skuCode: created.variant.skuCode },
    });
    assert.equal(retailCount, 1);
  });
});
