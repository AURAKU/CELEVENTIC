import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createUnpaidCommerceOrder } from "@/services/commerce/unpaid-order.service";
import {
  fulfillSandboxCheckout,
  listMerchantSandboxCheckouts,
  settleUnpaidOrderInSandbox,
} from "@/services/commerce/sandbox-checkout.service";

const stamp = randomUUID();
const buyerId = `sandbox-buyer-${stamp}`;
const sellerId = `sandbox-seller-${stamp}`;
const strangerId = `sandbox-stranger-${stamp}`;
const isolated = (process.env.DATABASE_URL ?? "").includes("/tmp/sandbox-checkout.db");

describe(
  "sandbox shop checkout",
  { skip: isolated ? false : "requires the isolated sandbox-checkout database copy" },
  () => {
    let merchantId = "";
    let productId = "";
    let variantId = "";

    after(async () => {
      if (variantId) {
        await prisma.$executeRaw`DELETE FROM "commerce_sandbox_checkouts" WHERE "variantId" = ${variantId}`;
        const inventory = await prisma.commerceInventory.findUnique({ where: { variantId } });
        if (inventory) {
          await prisma.commerceInventoryMovement.deleteMany({ where: { inventoryId: inventory.id } });
          await prisma.commerceInventory.delete({ where: { id: inventory.id } });
        }
        await prisma.$executeRaw`DELETE FROM "commerce_unpaid_orders" WHERE "variantId" = ${variantId}`;
        await prisma.commerceProductVariant.deleteMany({ where: { id: variantId } });
      }
      if (productId) await prisma.commerceProduct.deleteMany({ where: { id: productId } });
      if (merchantId) await prisma.commerceMerchant.deleteMany({ where: { id: merchantId } });
      await prisma.user.deleteMany({ where: { id: { in: [buyerId, sellerId, strangerId] } } });
      await prisma.$disconnect();
    });

    it("sells stock on the sandbox ledger and lets the merchant fulfill it", async () => {
      const now = new Date();
      await prisma.user.create({ data: { id: buyerId, name: "Sandbox Buyer", email: `${buyerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: sellerId, name: "Sandbox Seller", email: `${sellerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: strangerId, name: "Sandbox Stranger", email: `${strangerId}@celeventic.test`, updatedAt: now } });
      const merchant = await prisma.commerceMerchant.create({
        data: { userId: sellerId, displayName: "Sandbox Seller", status: "ACTIVE" },
      });
      merchantId = merchant.id;
      const product = await prisma.commerceProduct.create({
        data: {
          merchantId: merchant.id,
          title: "Sandbox sample",
          status: "PUBLISHED",
          currency: "GHS",
          basePriceMinor: 2500,
        },
      });
      productId = product.id;
      const variant = await prisma.commerceProductVariant.create({
        data: { productId: product.id, skuCode: `sku-${stamp}`, title: "One", priceMinor: 2500, currency: "GHS" },
      });
      variantId = variant.id;
      await prisma.commerceInventory.create({ data: { variantId: variant.id, availableQty: 4 } });

      const saved = await createUnpaidCommerceOrder({
        buyerUserId: buyerId,
        productId: product.id,
        variantId: variant.id,
        quantity: 2,
      });
      assert.equal(saved.ok, true);
      if (!saved.ok) return;

      const previous = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      const closed = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      process.env.NODE_ENV = previous;
      assert.equal(closed.ok, false);

      await prisma.commerceInventory.update({ where: { variantId: variant.id }, data: { availableQty: 1 } });
      const short = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      assert.equal(short.ok, false);
      const still = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
      assert.equal(still?.availableQty, 1);
      assert.equal(still?.soldQty, 0);

      await prisma.commerceInventory.update({ where: { variantId: variant.id }, data: { availableQty: 4 } });
      const stranger = await settleUnpaidOrderInSandbox({ buyerUserId: strangerId, unpaidOrderId: saved.order.id });
      assert.equal(stranger.ok, false);

      const settled = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      assert.equal(settled.ok, true);
      if (!settled.ok) return;
      assert.equal(settled.alreadySettled, false);
      assert.equal(settled.checkout.status, "SANDBOX_SETTLED");
      assert.equal(Boolean(settled.checkout.liveProviderCalled), false);
      assert.equal(Boolean(settled.checkout.movesGhs), false);

      const sold = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
      assert.equal(sold?.availableQty, 2);
      assert.equal(sold?.soldQty, 2);
      assert.equal(sold?.reservedQty, 0);

      const again = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      assert.equal(again.ok, true);
      if (!again.ok) return;
      assert.equal(again.alreadySettled, true);
      const once = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
      assert.equal(once?.soldQty, 2);

      const unpaid = await prisma.$queryRaw<Array<{ status: string; paymentTaken: number }>>`
        SELECT "status", "paymentTaken" FROM "commerce_unpaid_orders" WHERE "id" = ${saved.order.id}
      `;
      assert.equal(unpaid[0]?.status, "UNPAID");
      assert.equal(Number(unpaid[0]?.paymentTaken), 0);

      const sellerSales = await listMerchantSandboxCheckouts(sellerId);
      assert.equal(sellerSales.length, 1);
      assert.equal(sellerSales[0]?.id, settled.checkout.id);
      assert.equal(sellerSales[0]?.productTitle, "Sandbox sample");
      assert.equal(sellerSales[0]?.fulfilledAt, null);
      const hidden = await listMerchantSandboxCheckouts(strangerId);
      assert.equal(hidden.length, 0);

      const buyerFulfill = await fulfillSandboxCheckout({ merchantUserId: buyerId, checkoutId: settled.checkout.id });
      assert.equal(buyerFulfill.ok, false);
      const fulfilled = await fulfillSandboxCheckout({ merchantUserId: sellerId, checkoutId: settled.checkout.id });
      assert.equal(fulfilled.ok, true);
      if (!fulfilled.ok) return;
      assert.equal(fulfilled.alreadyFulfilled, false);
    });
  }
);
