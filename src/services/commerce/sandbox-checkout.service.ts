/**
 * Settles a saved shop order on the development ledger.
 * Stock is sold. No payment provider is called and no GHS moves.
 * Production refuses the settlement.
 * Settlement keeps the quantity and price saved on the unpaid order.
 * It does not reapply a minimum that changed later, and it does not sell stock twice.
 * The merchant's first fulfill writes one audit row. A repeat does not.
 */
import { randomUUID } from "node:crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export function sandboxCheckoutAllowed(): boolean {
  return process.env.NODE_ENV !== "production";
}

type CheckoutRow = {
  id: string;
  unpaidOrderId: string;
  quantity: number;
  amountMinor: number;
  currency: string;
  status: string;
  liveProviderCalled: number | boolean;
  movesGhs: number | boolean;
  fulfilledAt: Date | null;
};

async function findCheckout(unpaidOrderId: string): Promise<CheckoutRow | null> {
  const rows = await prisma.$queryRaw<CheckoutRow[]>`
    SELECT "id", "unpaidOrderId", "quantity", "amountMinor", "currency", "status",
           "liveProviderCalled", "movesGhs", "fulfilledAt"
    FROM "commerce_sandbox_checkouts"
    WHERE "unpaidOrderId" = ${unpaidOrderId}
    LIMIT 1
  `;
  return rows[0] ?? null;
}

export async function settleUnpaidOrderInSandbox(input: { buyerUserId: string; unpaidOrderId: string }) {
  if (!sandboxCheckoutAllowed()) {
    return { ok: false as const, error: "Sandbox checkout is closed in production." };
  }
  const orders = await prisma.$queryRaw<
    Array<{
      id: string;
      buyerUserId: string;
      merchantId: string;
      variantId: string;
      quantity: number;
      amountMinor: number;
      currency: string;
    }>
  >`
    SELECT "id", "buyerUserId", "merchantId", "variantId", "quantity", "amountMinor", "currency"
    FROM "commerce_unpaid_orders"
    WHERE "id" = ${input.unpaidOrderId} AND "buyerUserId" = ${input.buyerUserId}
    LIMIT 1
  `;
  const order = orders[0];
  if (!order) return { ok: false as const, error: "Order not found." };
  if (!Number.isInteger(order.quantity) || order.quantity < 1) {
    return { ok: false as const, error: "This saved order does not have a whole number of units." };
  }

  const existing = await findCheckout(order.id);
  if (existing) {
    return { ok: true as const, alreadySettled: true, checkout: existing };
  }

  const checkoutId = randomUUID();
  try {
    await prisma.$transaction(async (tx) => {
      const claimed = await tx.commerceInventory.updateMany({
        where: { variantId: order.variantId, availableQty: { gte: order.quantity } },
        data: {
          availableQty: { decrement: order.quantity },
          soldQty: { increment: order.quantity },
        },
      });
      if (claimed.count !== 1) {
        throw new Error("Not enough stock to settle this order.");
      }
      const inventory = await tx.commerceInventory.findUnique({ where: { variantId: order.variantId } });
      if (!inventory) throw new Error("Not enough stock to settle this order.");
      await tx.commerceInventoryMovement.create({
        data: {
          inventoryId: inventory.id,
          kind: "SALE",
          deltaAvailable: -order.quantity,
          deltaReserved: 0,
          deltaSold: order.quantity,
          reason: "sandbox checkout",
          actorUserId: input.buyerUserId,
        },
      });
      await tx.$executeRaw`
        INSERT INTO "commerce_sandbox_checkouts" (
          "id", "unpaidOrderId", "buyerUserId", "merchantId", "variantId",
          "quantity", "amountMinor", "currency", "status", "liveProviderCalled", "movesGhs", "createdAt"
        ) VALUES (
          ${checkoutId}, ${order.id}, ${order.buyerUserId}, ${order.merchantId}, ${order.variantId},
          ${order.quantity}, ${order.amountMinor}, ${order.currency}, 'SANDBOX_SETTLED', 0, 0, ${new Date()}
        )
      `;
    });
  } catch (error) {
    const raced = await findCheckout(order.id);
    if (raced) return { ok: true as const, alreadySettled: true, checkout: raced };
    const message = error instanceof Error ? error.message : "Sandbox checkout failed.";
    return { ok: false as const, error: message };
  }

  const checkout = await findCheckout(order.id);
  if (!checkout) return { ok: false as const, error: "Sandbox checkout was not recorded." };
  return { ok: true as const, alreadySettled: false, checkout };
}

export type MerchantSandboxSale = {
  id: string;
  quantity: number;
  amountMinor: number;
  currency: string;
  fulfilledAt: Date | string | null;
  createdAt: Date | string;
  productTitle: string;
};

export async function listMerchantSandboxCheckouts(merchantUserId: string): Promise<MerchantSandboxSale[]> {
  const merchants = await prisma.commerceMerchant.findMany({
    where: { userId: merchantUserId },
    select: { id: true },
  });
  if (merchants.length === 0) return [];
  const ids = merchants.map((merchant) => merchant.id);
  return prisma.$queryRaw<MerchantSandboxSale[]>`
    SELECT c."id", c."quantity", c."amountMinor", c."currency", c."fulfilledAt", c."createdAt",
           p."title" AS "productTitle"
    FROM "commerce_sandbox_checkouts" c
    JOIN "commerce_product_variants" v ON v."id" = c."variantId"
    JOIN "commerce_products" p ON p."id" = v."productId"
    WHERE c."merchantId" IN (${Prisma.join(ids)})
    ORDER BY c."createdAt" DESC
    LIMIT 20
  `;
}

export async function fulfillSandboxCheckout(input: { merchantUserId: string; checkoutId: string }) {
  const rows = await prisma.$queryRaw<Array<{ id: string; merchantId: string; fulfilledAt: Date | null }>>`
    SELECT "id", "merchantId", "fulfilledAt"
    FROM "commerce_sandbox_checkouts"
    WHERE "id" = ${input.checkoutId}
    LIMIT 1
  `;
  const checkout = rows[0];
  if (!checkout) return { ok: false as const, error: "Checkout not found." };
  const merchant = await prisma.commerceMerchant.findUnique({
    where: { id: checkout.merchantId },
    select: { userId: true },
  });
  if (!merchant || merchant.userId !== input.merchantUserId) {
    return { ok: false as const, error: "Only the merchant can fulfill this order." };
  }
  if (checkout.fulfilledAt) {
    return { ok: true as const, alreadyFulfilled: true };
  }

  const now = new Date();
  const recorded = await prisma.$transaction(async (tx) => {
    const updated = await tx.$executeRaw`
      UPDATE "commerce_sandbox_checkouts"
      SET "fulfilledAt" = ${now}
      WHERE "id" = ${checkout.id} AND "fulfilledAt" IS NULL
    `;
    if (Number(updated) !== 1) return false;
    await tx.auditLog.create({
      data: {
        userId: input.merchantUserId,
        action: "UPDATE",
        entity: "commerce_sandbox_checkout",
        entityId: checkout.id,
        details: {
          action: "FULFILL",
          checkoutId: checkout.id,
          carrierCalled: false,
          paymentProviderCalled: false,
        },
      },
    });
    return true;
  });

  return { ok: true as const, alreadyFulfilled: !recorded };
}
