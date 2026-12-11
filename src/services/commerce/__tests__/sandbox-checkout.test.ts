import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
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
const otherSellerId = `sandbox-other-${stamp}`;
const strangerId = `sandbox-stranger-${stamp}`;
const userIds = [buyerId, sellerId, otherSellerId, strangerId];
const isolated = (process.env.DATABASE_URL ?? "").includes("/tmp/sandbox-checkout.db");

function source(relativePath: string): string {
  return readFileSync(new URL(relativePath, import.meta.url), "utf8");
}

function functionBody(file: string, name: string): string {
  const start = file.indexOf(`export async function ${name}`);
  assert.ok(start >= 0, `${name} is missing`);
  const next = file.indexOf("\nexport ", start + 10);
  return file.slice(start, next === -1 ? undefined : next);
}

describe("sandbox checkout provider boundary", () => {
  it("does not call Paystack, Hubtel, or a carrier from settle or fulfill", () => {
    const service = source("../sandbox-checkout.service.ts");
    const settleRoute = source("../../../app/api/commerce/orders/[id]/sandbox-checkout/route.ts");
    const fulfillRoute = source("../../../app/api/commerce/sandbox-checkouts/[id]/fulfill/route.ts");
    const page = source("../../../app/dashboard/commerce/store/page.tsx");
    const button = source("../../../app/dashboard/commerce/store/fulfill-sandbox-sale-button.tsx");
    const settle = functionBody(service, "settleUnpaidOrderInSandbox");
    const fulfill = functionBody(service, "fulfillSandboxCheckout");

    for (const body of [service, settleRoute, fulfillRoute, settle, fulfill]) {
      assert.equal(/paystack/i.test(body), false);
      assert.equal(/hubtel/i.test(body), false);
      assert.equal(/\bfetch\s*\(/.test(body), false);
      assert.equal(body.includes("import("), false);
      assert.equal(body.includes("@/services/payments"), false);
      assert.equal(body.includes("@/lib/payments"), false);
      assert.equal(body.includes("celeyou-production/fulfillment"), false);
    }

    assert.equal(settle.includes('UPDATE "commerce_unpaid_orders"'), false);
    assert.equal(fulfill.includes('UPDATE "commerce_unpaid_orders"'), false);
    assert.equal(fulfill.includes("commerceInventory"), false);
    assert.equal(fulfill.includes("commerce_inventory_movements"), false);
    assert.match(fulfill, /auditLog\.create/);
    assert.match(fulfill, /carrierCalled: false/);
    assert.match(fulfill, /paymentProviderCalled: false/);
    assert.match(fulfill, /fulfilledAt" IS NULL/);
    assert.match(settleRoute, /buyerUserId: session\.user\.id/);
    assert.match(fulfillRoute, /merchantUserId: session\.user\.id/);
    assert.match(page, /listMerchantSandboxCheckouts\(session\.user\.id\)/);
    assert.match(button, /\/api\/commerce\/sandbox-checkouts\/\$\{checkoutId\}\/fulfill/);
    assert.equal(/paystack/i.test(button), false);
    assert.equal(/hubtel/i.test(button), false);
  });
});

describe(
  "sandbox shop checkout",
  { skip: isolated ? false : "requires the isolated sandbox-checkout database copy" },
  () => {
    const variantIds: string[] = [];
    const productIds: string[] = [];
    const merchantIds: string[] = [];
    const checkoutIds: string[] = [];

    after(async () => {
      if (checkoutIds.length > 0) {
        await prisma.auditLog.deleteMany({ where: { entityId: { in: checkoutIds } } });
      }
      await prisma.auditLog.deleteMany({ where: { userId: { in: userIds } } });
      for (const variantId of variantIds) {
        await prisma.$executeRaw`DELETE FROM "commerce_sandbox_checkouts" WHERE "variantId" = ${variantId}`;
        const inventory = await prisma.commerceInventory.findUnique({ where: { variantId } });
        if (inventory) {
          await prisma.commerceInventoryMovement.deleteMany({ where: { inventoryId: inventory.id } });
          await prisma.commerceInventory.delete({ where: { id: inventory.id } });
        }
        await prisma.$executeRaw`DELETE FROM "commerce_unpaid_orders" WHERE "variantId" = ${variantId}`;
        await prisma.commerceProductVariant.deleteMany({ where: { id: variantId } });
      }
      for (const productId of productIds) await prisma.commerceProduct.deleteMany({ where: { id: productId } });
      for (const merchantId of merchantIds) await prisma.commerceMerchant.deleteMany({ where: { id: merchantId } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
      await prisma.$disconnect();
    });

    it("keeps settlement, payment, and fulfillment apart for the owning merchant only", async () => {
      const now = new Date();
      await prisma.user.create({ data: { id: buyerId, name: "Sandbox Buyer", email: `${buyerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: sellerId, name: "Sandbox Seller", email: `${sellerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: otherSellerId, name: "Sandbox Other", email: `${otherSellerId}@celeventic.test`, updatedAt: now } });
      await prisma.user.create({ data: { id: strangerId, name: "Sandbox Stranger", email: `${strangerId}@celeventic.test`, updatedAt: now } });

      const merchant = await prisma.commerceMerchant.create({
        data: { userId: sellerId, displayName: "Sandbox Seller", status: "ACTIVE" },
      });
      merchantIds.push(merchant.id);
      const otherMerchant = await prisma.commerceMerchant.create({
        data: { userId: otherSellerId, displayName: "Sandbox Other", status: "ACTIVE" },
      });
      merchantIds.push(otherMerchant.id);

      const listed = await publishProduct({
        merchantId: merchant.id,
        title: "Sandbox sample",
        priceMinor: 2500,
        availableQty: 4,
        skuCode: `sku-${stamp}`,
        productIds,
        variantIds,
      });
      const otherListed = await publishProduct({
        merchantId: otherMerchant.id,
        title: "Other sample",
        priceMinor: 1000,
        availableQty: 5,
        skuCode: `sku-other-${stamp}`,
        productIds,
        variantIds,
      });

      const saved = await createUnpaidCommerceOrder({
        buyerUserId: buyerId,
        productId: listed.productId,
        variantId: listed.variantId,
        quantity: 2,
      });
      assert.equal(saved.ok, true);
      if (!saved.ok) return;
      assert.equal(saved.order.amountMinor, 5000);
      assert.equal(saved.order.quantity, 2);
      assert.equal(saved.order.currency, "GHS");
      assert.equal(saved.order.paymentTaken, false);

      const previousEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = "production";
      try {
        const closed = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
        assert.equal(closed.ok, false);
        if (!closed.ok) assert.match(closed.error, /production/);
      } finally {
        if (previousEnv === undefined) delete process.env.NODE_ENV;
        else process.env.NODE_ENV = previousEnv;
      }
      assert.equal(process.env.NODE_ENV, previousEnv);
      assert.equal(await checkoutCount(saved.order.id), 0);
      const untouched = await readStock(listed.variantId);
      assert.equal(untouched.availableQty, 4);
      assert.equal(untouched.soldQty, 0);
      assert.equal(untouched.reservedQty, 0);

      await prisma.commerceInventory.update({ where: { variantId: listed.variantId }, data: { availableQty: 1 } });
      const short = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      assert.equal(short.ok, false);
      const still = await readStock(listed.variantId);
      assert.equal(still.availableQty, 1);
      assert.equal(still.soldQty, 0);
      assert.equal(still.reservedQty, 0);
      assert.equal(await checkoutCount(saved.order.id), 0);
      assert.equal(await movementCount(listed.variantId), 0);

      await prisma.commerceInventory.update({ where: { variantId: listed.variantId }, data: { availableQty: 4 } });
      const stranger = await settleUnpaidOrderInSandbox({ buyerUserId: strangerId, unpaidOrderId: saved.order.id });
      assert.equal(stranger.ok, false);
      const otherBuyer = await settleUnpaidOrderInSandbox({ buyerUserId: otherSellerId, unpaidOrderId: saved.order.id });
      assert.equal(otherBuyer.ok, false);
      const beforeSale = await readStock(listed.variantId);
      assert.equal(beforeSale.availableQty, 4);
      assert.equal(beforeSale.soldQty, 0);

      const settled = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      assert.equal(settled.ok, true);
      if (!settled.ok) return;
      assert.equal(settled.alreadySettled, false);
      checkoutIds.push(settled.checkout.id);
      assert.equal(settled.checkout.status, "SANDBOX_SETTLED");
      assert.equal(Boolean(settled.checkout.liveProviderCalled), false);
      assert.equal(Boolean(settled.checkout.movesGhs), false);
      assert.equal(settled.checkout.fulfilledAt, null);
      await assertLedger(settled.checkout.id, { quantity: 2, amountMinor: 5000, currency: "GHS", fulfilled: false });

      const sold = await readStock(listed.variantId);
      assert.equal(sold.availableQty, 2);
      assert.equal(sold.soldQty, 2);
      assert.equal(sold.reservedQty, 0);
      assert.equal(sold.availableQty + sold.soldQty + sold.reservedQty, 4);
      assert.equal(await movementCount(listed.variantId), 1);
      const saleMovement = await prisma.commerceInventoryMovement.findFirst({ where: { inventoryId: sold.id } });
      assert.equal(saleMovement?.kind, "SALE");
      assert.equal(saleMovement?.reason, "sandbox checkout");
      assert.equal(saleMovement?.deltaSold, 2);

      const again = await settleUnpaidOrderInSandbox({ buyerUserId: buyerId, unpaidOrderId: saved.order.id });
      assert.equal(again.ok, true);
      if (!again.ok) return;
      assert.equal(again.alreadySettled, true);
      assert.equal(again.checkout.id, settled.checkout.id);
      const once = await readStock(listed.variantId);
      assert.equal(once.availableQty, 2);
      assert.equal(once.soldQty, 2);
      assert.equal(once.reservedQty, 0);
      assert.equal(await movementCount(listed.variantId), 1);
      assert.equal(await checkoutCount(saved.order.id), 1);

      const otherSaved = await createUnpaidCommerceOrder({
        buyerUserId: buyerId,
        productId: otherListed.productId,
        variantId: otherListed.variantId,
        quantity: 1,
      });
      assert.equal(otherSaved.ok, true);
      if (!otherSaved.ok) return;
      const otherSettled = await settleUnpaidOrderInSandbox({
        buyerUserId: buyerId,
        unpaidOrderId: otherSaved.order.id,
      });
      assert.equal(otherSettled.ok, true);
      if (!otherSettled.ok) return;
      checkoutIds.push(otherSettled.checkout.id);
      await assertLedger(otherSettled.checkout.id, { quantity: 1, amountMinor: 1000, currency: "GHS", fulfilled: false });
      const otherStock = await readStock(otherListed.variantId);
      assert.equal(otherStock.availableQty, 4);
      assert.equal(otherStock.soldQty, 1);
      assert.equal(otherStock.reservedQty, 0);
      assert.equal(otherStock.availableQty + otherStock.soldQty + otherStock.reservedQty, 5);
      const sellerStockUntouched = await readStock(listed.variantId);
      assert.equal(sellerStockUntouched.soldQty, 2);

      const sellerSales = await listMerchantSandboxCheckouts(sellerId);
      const otherSales = await listMerchantSandboxCheckouts(otherSellerId);
      const hiddenFromStranger = await listMerchantSandboxCheckouts(strangerId);
      const hiddenFromBuyer = await listMerchantSandboxCheckouts(buyerId);
      assert.deepEqual(sellerSales.map((sale) => sale.id), [settled.checkout.id]);
      assert.equal(sellerSales[0]?.productTitle, "Sandbox sample");
      assert.equal(sellerSales[0]?.quantity, 2);
      assert.equal(sellerSales[0]?.amountMinor, 5000);
      assert.equal(sellerSales[0]?.currency, "GHS");
      assert.equal(sellerSales[0]?.fulfilledAt, null);
      assert.deepEqual(otherSales.map((sale) => sale.id), [otherSettled.checkout.id]);
      assert.equal(otherSales[0]?.productTitle, "Other sample");
      assert.equal(hiddenFromStranger.length, 0);
      assert.equal(hiddenFromBuyer.length, 0);

      assert.equal(await fulfillAuditCount(settled.checkout.id), 0);
      const buyerFulfill = await fulfillSandboxCheckout({ merchantUserId: buyerId, checkoutId: settled.checkout.id });
      assert.equal(buyerFulfill.ok, false);
      const strangerFulfill = await fulfillSandboxCheckout({ merchantUserId: strangerId, checkoutId: settled.checkout.id });
      assert.equal(strangerFulfill.ok, false);
      const otherFulfill = await fulfillSandboxCheckout({
        merchantUserId: otherSellerId,
        checkoutId: settled.checkout.id,
      });
      assert.equal(otherFulfill.ok, false);
      const sellerOnOther = await fulfillSandboxCheckout({
        merchantUserId: sellerId,
        checkoutId: otherSettled.checkout.id,
      });
      assert.equal(sellerOnOther.ok, false);
      await assertLedger(settled.checkout.id, { quantity: 2, amountMinor: 5000, currency: "GHS", fulfilled: false });
      await assertLedger(otherSettled.checkout.id, { quantity: 1, amountMinor: 1000, currency: "GHS", fulfilled: false });
      assert.equal(await fulfillAuditCount(settled.checkout.id), 0);
      assert.equal(await fulfillAuditCount(otherSettled.checkout.id), 0);
      assert.equal((await readStock(listed.variantId)).soldQty, 2);

      const fulfilled = await fulfillSandboxCheckout({ merchantUserId: sellerId, checkoutId: settled.checkout.id });
      assert.equal(fulfilled.ok, true);
      if (!fulfilled.ok) return;
      assert.equal(fulfilled.alreadyFulfilled, false);
      const marked = await assertLedger(settled.checkout.id, {
        quantity: 2,
        amountMinor: 5000,
        currency: "GHS",
        fulfilled: true,
      });
      assert.equal(await movementCount(listed.variantId), 1);
      assert.equal((await readStock(listed.variantId)).soldQty, 2);
      assert.equal((await readStock(listed.variantId)).availableQty, 2);
      const audits = await fulfillAudits(settled.checkout.id);
      assert.equal(audits.length, 1);
      assert.equal(audits[0]?.userId, sellerId);
      assert.equal(audits[0]?.action, "UPDATE");
      assert.equal(audits[0]?.entity, "commerce_sandbox_checkout");
      assert.equal(audits[0]?.entityId, settled.checkout.id);
      const details = readAuditDetails(audits[0]?.details);
      assert.equal(details.action, "FULFILL");
      assert.equal(details.checkoutId, settled.checkout.id);
      assert.equal(details.carrierCalled, false);
      assert.equal(details.paymentProviderCalled, false);

      const repeat = await fulfillSandboxCheckout({ merchantUserId: sellerId, checkoutId: settled.checkout.id });
      assert.equal(repeat.ok, true);
      if (!repeat.ok) return;
      assert.equal(repeat.alreadyFulfilled, true);
      const repeated = await assertLedger(settled.checkout.id, {
        quantity: 2,
        amountMinor: 5000,
        currency: "GHS",
        fulfilled: true,
      });
      assert.equal(String(repeated.fulfilledAt), String(marked.fulfilledAt));
      assert.equal(await fulfillAuditCount(settled.checkout.id), 1);
      assert.equal(await movementCount(listed.variantId), 1);
      assert.equal((await readStock(listed.variantId)).soldQty, 2);
      assert.equal((await readStock(listed.variantId)).availableQty, 2);

      const sellerAfter = await listMerchantSandboxCheckouts(sellerId);
      const otherAfter = await listMerchantSandboxCheckouts(otherSellerId);
      assert.deepEqual(sellerAfter.map((sale) => sale.id), [settled.checkout.id]);
      assert.ok(sellerAfter[0]?.fulfilledAt);
      assert.deepEqual(otherAfter.map((sale) => sale.id), [otherSettled.checkout.id]);
      assert.equal(otherAfter[0]?.fulfilledAt, null);
      assert.equal(await fulfillAuditCount(otherSettled.checkout.id), 0);
    });
  }
);

async function publishProduct(input: {
  merchantId: string;
  title: string;
  priceMinor: number;
  availableQty: number;
  skuCode: string;
  productIds: string[];
  variantIds: string[];
}) {
  const product = await prisma.commerceProduct.create({
    data: {
      merchantId: input.merchantId,
      title: input.title,
      status: "PUBLISHED",
      currency: "GHS",
      basePriceMinor: input.priceMinor,
    },
  });
  input.productIds.push(product.id);
  const variant = await prisma.commerceProductVariant.create({
    data: {
      productId: product.id,
      skuCode: input.skuCode,
      title: "One",
      priceMinor: input.priceMinor,
      currency: "GHS",
    },
  });
  input.variantIds.push(variant.id);
  await prisma.commerceInventory.create({ data: { variantId: variant.id, availableQty: input.availableQty } });
  return { productId: product.id, variantId: variant.id };
}

async function readStock(variantId: string) {
  const stock = await prisma.commerceInventory.findUnique({ where: { variantId } });
  assert.ok(stock);
  return stock;
}

async function movementCount(variantId: string): Promise<number> {
  const inventory = await prisma.commerceInventory.findUnique({ where: { variantId }, select: { id: true } });
  if (!inventory) return 0;
  return prisma.commerceInventoryMovement.count({ where: { inventoryId: inventory.id } });
}

async function checkoutCount(unpaidOrderId: string): Promise<number> {
  const rows = await prisma.$queryRaw<Array<{ count: number }>>`
    SELECT COUNT(*) AS "count" FROM "commerce_sandbox_checkouts" WHERE "unpaidOrderId" = ${unpaidOrderId}
  `;
  return Number(rows[0]?.count ?? 0);
}

type LedgerRow = {
  quantity: number;
  amountMinor: number;
  currency: string;
  status: string;
  liveProviderCalled: number | boolean;
  movesGhs: number | boolean;
  fulfilledAt: Date | string | null;
  orderQuantity: number;
  orderAmountMinor: number;
  orderCurrency: string;
  orderStatus: string;
  paymentTaken: number | boolean;
  stockReserved: number | boolean;
};

async function assertLedger(
  checkoutId: string,
  expected: { quantity: number; amountMinor: number; currency: string; fulfilled: boolean }
) {
  const rows = await prisma.$queryRaw<LedgerRow[]>`
    SELECT c."quantity" AS "quantity",
           c."amountMinor" AS "amountMinor",
           c."currency" AS "currency",
           c."status" AS "status",
           c."liveProviderCalled" AS "liveProviderCalled",
           c."movesGhs" AS "movesGhs",
           c."fulfilledAt" AS "fulfilledAt",
           o."quantity" AS "orderQuantity",
           o."amountMinor" AS "orderAmountMinor",
           o."currency" AS "orderCurrency",
           o."status" AS "orderStatus",
           o."paymentTaken" AS "paymentTaken",
           o."stockReserved" AS "stockReserved"
    FROM "commerce_sandbox_checkouts" c
    JOIN "commerce_unpaid_orders" o ON o."id" = c."unpaidOrderId"
    WHERE c."id" = ${checkoutId}
  `;
  const row = rows[0];
  assert.ok(row);
  assert.equal(row.quantity, expected.quantity);
  assert.equal(row.amountMinor, expected.amountMinor);
  assert.equal(row.currency, expected.currency);
  assert.equal(row.quantity, row.orderQuantity);
  assert.equal(row.amountMinor, row.orderAmountMinor);
  assert.equal(row.currency, row.orderCurrency);
  assert.equal(row.status, "SANDBOX_SETTLED");
  assert.equal(row.orderStatus, "UNPAID");
  assert.equal(Number(row.paymentTaken), 0);
  assert.equal(Number(row.stockReserved), 0);
  assert.equal(Number(row.liveProviderCalled), 0);
  assert.equal(Number(row.movesGhs), 0);
  assert.equal(row.fulfilledAt == null, !expected.fulfilled);
  return row;
}

async function fulfillAudits(checkoutId: string) {
  return prisma.auditLog.findMany({
    where: { entity: "commerce_sandbox_checkout", entityId: checkoutId },
    orderBy: { createdAt: "asc" },
  });
}

async function fulfillAuditCount(checkoutId: string): Promise<number> {
  return prisma.auditLog.count({
    where: { entity: "commerce_sandbox_checkout", entityId: checkoutId },
  });
}

function readAuditDetails(value: unknown): {
  action: string;
  checkoutId: string;
  carrierCalled: boolean;
  paymentProviderCalled: boolean;
} {
  const parsed = typeof value === "string" ? (JSON.parse(value) as unknown) : value;
  assert.ok(parsed && typeof parsed === "object");
  const details = parsed as Record<string, unknown>;
  assert.equal(typeof details.action, "string");
  assert.equal(typeof details.checkoutId, "string");
  assert.equal(typeof details.carrierCalled, "boolean");
  assert.equal(typeof details.paymentProviderCalled, "boolean");
  return {
    action: details.action as string,
    checkoutId: details.checkoutId as string,
    carrierCalled: details.carrierCalled as boolean,
    paymentProviderCalled: details.paymentProviderCalled as boolean,
  };
}
