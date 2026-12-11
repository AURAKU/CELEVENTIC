/**
 * Saves a buyer's request for a published product.
 * The row stays unpaid. Inventory quantities are not changed.
 * A saved order keeps its quantity and price. A later minimum-order change
 * does not rewrite it and does not require the buyer to confirm again.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

/** Rejects anything other than a positive whole number within the shop limit. */
export function shopQuantityError(quantity: unknown): string | null {
  if (typeof quantity !== "number" || !Number.isInteger(quantity)) {
    return "Enter a whole number of units.";
  }
  if (quantity < 0) return "Quantity must be a positive whole number.";
  if (quantity === 0) return "Quantity must be at least 1.";
  if (quantity > 20) return "Quantity must be from 1 to 20.";
  return null;
}

export type UnpaidOrderResult =
  | {
      ok: true;
      order: {
        id: string;
        quantity: number;
        amountMinor: number;
        currency: string;
        status: "UNPAID";
        paymentTaken: false;
        stockReserved: false;
      };
    }
  | { ok: false; error: string };

export async function createUnpaidCommerceOrder(input: {
  buyerUserId: string;
  productId: string;
  variantId?: string;
  quantity: unknown;
}): Promise<UnpaidOrderResult> {
  if (!input.buyerUserId.trim()) return { ok: false, error: "Sign in to place an order." };
  const quantityError = shopQuantityError(input.quantity);
  if (quantityError) return { ok: false, error: quantityError };
  const quantity = input.quantity as number;

  const product = await prisma.commerceProduct.findFirst({
    where: { id: input.productId, status: "PUBLISHED" },
    include: {
      variants: {
        where: { isActive: true },
        include: { inventory: true },
      },
    },
  });
  if (!product) return { ok: false, error: "That product is not available." };

  const variant = input.variantId
    ? product.variants.find((item) => item.id === input.variantId)
    : product.variants[0];
  if (!variant) return { ok: false, error: "That option is not available." };

  const minimum = Math.max(1, variant.moq);
  if (quantity < minimum) {
    return {
      ok: false,
      error: `Order at least ${minimum} units. A smaller quantity was not saved.`,
    };
  }

  const available = variant.inventory?.availableQty ?? 0;
  if (available < quantity) {
    return { ok: false, error: "Not enough stock is listed. Nothing was reserved." };
  }

  const amountMinor = variant.priceMinor * quantity;
  const id = randomUUID();
  await prisma.$executeRaw`
    INSERT INTO "commerce_unpaid_orders" (
      "id", "buyerUserId", "merchantId", "productId", "variantId",
      "quantity", "amountMinor", "currency", "status", "paymentTaken", "stockReserved", "createdAt"
    ) VALUES (
      ${id}, ${input.buyerUserId}, ${product.merchantId}, ${product.id}, ${variant.id},
      ${quantity}, ${amountMinor}, ${variant.currency}, 'UNPAID', 0, 0, ${new Date()}
    )
  `;

  const stock = await prisma.commerceInventory.findUnique({ where: { variantId: variant.id } });
  if (stock && stock.availableQty !== available) {
    throw new Error("Unpaid order changed listed stock.");
  }

  return {
    ok: true,
    order: {
      id,
      quantity,
      amountMinor,
      currency: variant.currency,
      status: "UNPAID",
      paymentTaken: false,
      stockReserved: false,
    },
  };
}

export async function listUnpaidCommerceOrders(buyerUserId: string) {
  return prisma.$queryRaw<
    Array<{
      id: string;
      productId: string;
      quantity: number;
      amountMinor: number;
      currency: string;
      status: string;
      paymentTaken: number | boolean;
      stockReserved: number | boolean;
      createdAt: Date;
      checkoutId: string | null;
      checkoutStatus: string | null;
      fulfilledAt: Date | null;
    }>
  >`
    SELECT o."id", o."productId", o."quantity", o."amountMinor", o."currency", o."status",
           o."paymentTaken", o."stockReserved", o."createdAt",
           c."id" AS "checkoutId", c."status" AS "checkoutStatus", c."fulfilledAt" AS "fulfilledAt"
    FROM "commerce_unpaid_orders" o
    LEFT JOIN "commerce_sandbox_checkouts" c ON c."unpaidOrderId" = o."id"
    WHERE o."buyerUserId" = ${buyerUserId}
    ORDER BY o."createdAt" DESC
  `;
}
