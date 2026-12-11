import assert from "node:assert/strict";
import { after, describe, it } from "node:test";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";
import { createUnpaidCommerceOrder } from "@/services/commerce/unpaid-order.service";
import {
  fulfillSandboxCheckout,
  settleUnpaidOrderInSandbox,
} from "@/services/commerce/sandbox-checkout.service";

const stamp = randomUUID();
const buyerId = `moq-buyer-${stamp}`;
const sellerId = `moq-seller-${stamp}`;
const otherId = `moq-other-${stamp}`;
const isolated = (process.env.DATABASE_URL ?? "").includes("/tmp/shop-moq.db");

describe("shop minimum order quantity", { skip: isolated ? false : "requires the isolated shop-moq database copy" }, () => {
  let merchantId = "";
  let otherMerchantId = "";
  let productId = "";
  let variantId = "";

  after(async () => {
    if (variantId) {
      await prisma.auditLog.deleteMany({ where: { userId: { in: [buyerId, sellerId, otherId] } } });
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
    if (otherMerchantId) await prisma.commerceMerchant.deleteMany({ where: { id: otherMerchantId } });
    await prisma.user.deleteMany({ where: { id: { in: [buyerId, sellerId, otherId] } } });
    await prisma.$disconnect();
  });

  it("enforces the variant minimum without rewriting a saved order", async () => {
    const now = new Date();
    await prisma.user.create({ data: { id: buyerId, name: "MOQ Buyer", email: `${buyerId}@celeventic.test`, updatedAt: now } });
    await prisma.user.create({ data: { id: sellerId, name: "MOQ Seller", email: `${sellerId}@celeventic.test`, updatedAt: now } });
    await prisma.user.create({ data: { id: otherId, name: "MOQ Other", email: `${otherId}@celeventic.test`, updatedAt: now } });
    const merchant = await prisma.commerceMerchant.create({
      data: { userId: sellerId, displayName: "MOQ Seller", status: "ACTIVE" },
    });
    merchantId = merchant.id;
    const other = await prisma.commerceMerchant.create({
      data: { userId: otherId, displayName: "MOQ Other", status: "ACTIVE" },
    });
    otherMerchantId = other.id;
    const product = await prisma.commerceProduct.create({
      data: { merchantId: merchant.id, title: "MOQ sample", status: "PUBLISHED", currency: "GHS", basePriceMinor: 1000 },
    });
    productId = product.id;
    const variant = await prisma.commerceProductVariant.create({
      data: { productId: product.id, skuCode: `moq-${stamp}`, title: "Case", priceMinor: 1000, currency: "GHS", moq: 4 },
    });
    variantId = variant.id;
    await prisma.commerceInventory.create({ data: { variantId: variant.id, availableQty: 10 } });

    const below = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 3 });
    assert.equal(below.ok, false);
    if (!below.ok) assert.match(below.error, /at least 4/);

    const fraction = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 4.5 });
    assert.equal(fraction.ok, false);
    if (!fraction.ok) assert.equal(fraction.error, "Enter a whole number of units.");

    const negative = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: -1 });
    assert.equal(negative.ok, false);

    const zero = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 0 });
    assert.equal(zero.ok, false);

    const bypass = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: "1" });
    assert.equal(bypass.ok, false);

    const short = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 11 });
    assert.equal(short.ok, false);
    if (!short.ok) assert.match(short.error, /Not enough stock/);

    const exact = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 4 });
    assert.equal(exact.ok, true);
    const above = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 5 });
    const peer = await createUnpaidCommerceOrder({ buyerUserId: buyerId, productId: product.id, variantId: variant.id, quantity: 4 });
    assert.equal(above.ok, true);
    assert.equal(peer.ok, true);
    if (!exact.ok || !above.ok || !peer.ok) return;
    assert.equal(exact.order.amountMinor, 4000);
    assert.equal(above.order.amountMinor, 5000);

    await prisma.commerceProductVariant.update({ where: { id: variant.id }, data: { moq: 8 } });
    const kept = await prisma.$queryRaw<Array<{ quantity: number; amountMinor: number }>>`
      SELECT "quantity", "amountMinor" FROM "commerce_unpaid_orders" WHERE "id" = ${exact.order.id}
    `;
    assert.equal(kept[0]?.quantity, 4);
    assert.equal(kept[0]?.amountMinor, 4000);

    const previousEnv = process.env;
    process.env = { ...previousEnv, NODE_ENV: "production" };
    let closed: Awaited<ReturnType<typeof settleUnpaidOrderInSandbox>>;
    try {
      closed = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: exact.order.id });
    } finally {
      process.env = previousEnv;
    }
    assert.equal(closed.ok, false);

    await prisma.commerceInventory.update({ where: { variantId: variant.id }, data: { availableQty: 4 } });
    const failed = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: above.order.id });
    assert.equal(failed.ok, false);
    const afterFailure = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
    assert.equal(afterFailure?.availableQty, 4);
    assert.equal(afterFailure?.soldQty, 0);
    const noCheckout = await prisma.$queryRaw<Array<{ count: number }>>`
      SELECT COUNT(*) AS "count" FROM "commerce_sandbox_checkouts" WHERE "unpaidOrderId" = ${above.order.id}
    `;
    assert.equal(Number(noCheckout[0]?.count), 0);

    await prisma.commerceInventory.update({ where: { variantId: variant.id }, data: { availableQty: 4, soldQty: 0 } });
    const [firstRace, secondRace] = await Promise.all([
      settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: exact.order.id }),
      settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: peer.order.id }),
    ]);
    const wins = [firstRace, secondRace].filter((item) => item.ok);
    assert.equal(wins.length, 1);
    const soldOnce = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
    assert.equal(soldOnce?.soldQty, 4);
    assert.equal(soldOnce?.availableQty, 0);

    const winner = wins[0];
    if (!winner || !winner.ok) return;
    const repeat = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: winner.checkout.unpaidOrderId });
    assert.equal(repeat.ok, true);
    if (repeat.ok) assert.equal(repeat.alreadySettled, true);
    const stillOnce = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
    assert.equal(stillOnce?.soldQty, 4);

    const stranger = await fulfillSandboxCheckout({ merchantUserId: otherId, checkoutId: winner.checkout.id });
    assert.equal(stranger.ok, false);

    const historical = await prisma.$queryRaw<Array<{ quantity: number; amountMinor: number }>>`
      SELECT "quantity", "amountMinor" FROM "commerce_sandbox_checkouts" WHERE "unpaidOrderId" = ${exact.order.id}
    `;
    assert.equal(historical[0]?.quantity, 4);
    assert.equal(historical[0]?.amountMinor, 4000);
  });
});
