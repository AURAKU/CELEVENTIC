import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createUnpaidCommerceOrder } from "@/services/commerce/unpaid-order.service";

const stamp = randomUUID();
const buyerId = `buyer-${stamp}`;
const sellerId = `seller-${stamp}`;
const isolated = (process.env.DATABASE_URL ?? "").includes("/tmp/unpaid-order.db");

describe("unpaid commerce orders", { skip: isolated ? false : "requires the isolated unpaid-order database copy" }, () => {
  after(async () => {
    await prisma.$executeRaw`DELETE FROM "commerce_unpaid_orders" WHERE "buyerUserId" = ${buyerId}`;
    const merchants = await prisma.commerceMerchant.findMany({ where: { userId: sellerId }, select: { id: true } });
    for (const merchant of merchants) {
      const products = await prisma.commerceProduct.findMany({ where: { merchantId: merchant.id }, select: { id: true } });
      for (const product of products) {
        const variants = await prisma.commerceProductVariant.findMany({ where: { productId: product.id }, select: { id: true } });
        for (const variant of variants) {
          const inventory = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
          if (inventory) {
            await prisma.commerceInventoryMovement.deleteMany({ where: { inventoryId: inventory.id } });
            await prisma.commerceInventory.delete({ where: { id: inventory.id } });
          }
        }
        await prisma.commerceProductVariant.deleteMany({ where: { productId: product.id } });
        await prisma.commerceProduct.delete({ where: { id: product.id } });
      }
      await prisma.commerceMerchant.delete({ where: { id: merchant.id } });
    }
    await prisma.user.deleteMany({ where: { id: { in: [buyerId, sellerId] } } });
    await prisma.$disconnect();
  });

  it("saves an unpaid order and leaves listed stock unchanged", async () => {
    const now = new Date();
    await prisma.user.create({ data: { id: buyerId, name: "Order Buyer", email: `${buyerId}@celeventic.test`, updatedAt: now } });
    await prisma.user.create({ data: { id: sellerId, name: "Order Seller", email: `${sellerId}@celeventic.test`, updatedAt: now } });
    const merchant = await prisma.commerceMerchant.create({
      data: { userId: sellerId, displayName: "Order Seller", status: "ACTIVE" },
    });
    const product = await prisma.commerceProduct.create({
      data: {
        merchantId: merchant.id,
        title: "Unpaid sample",
        status: "PUBLISHED",
        currency: "GHS",
        basePriceMinor: 2500,
      },
    });
    const variant = await prisma.commerceProductVariant.create({
      data: { productId: product.id, skuCode: `sku-${stamp}`, title: "One", priceMinor: 2500, currency: "GHS" },
    });
    await prisma.commerceInventory.create({ data: { variantId: variant.id, availableQty: 4 } });

    const rejected = await createUnpaidCommerceOrder({
      buyerUserId: buyerId,
      productId: product.id,
      variantId: variant.id,
      quantity: 0,
    });
    assert.equal(rejected.ok, false);

    const created = await createUnpaidCommerceOrder({
      buyerUserId: buyerId,
      productId: product.id,
      variantId: variant.id,
      quantity: 2,
    });
    assert.equal(created.ok, true);
    if (!created.ok) return;
    assert.equal(created.order.status, "UNPAID");
    assert.equal(created.order.paymentTaken, false);
    assert.equal(created.order.stockReserved, false);
    assert.equal(created.order.amountMinor, 5000);

    const stock = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
    assert.equal(stock?.availableQty, 4);
    assert.equal(stock?.reservedQty, 0);
    assert.equal(stock?.soldQty, 0);
  });
});
