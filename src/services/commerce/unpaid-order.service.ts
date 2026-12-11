/**
 * Saves a buyer's request for a published product.
 * The row stays unpaid. Inventory quantities are not changed.
 */
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/prisma";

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
  quantity: number;
}): Promise<UnpaidOrderResult> {
  if (!input.buyerUserId.trim()) return { ok: false, error: "Sign in to place an order." };
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 20) {
    return { ok: false, error: "Quantity must be from 1 to 20." };
  }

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

  const available = variant.inventory?.availableQty ?? 0;
  if (available < input.quantity) {
    return { ok: false, error: "Not enough stock is listed. Nothing was reserved." };
  }

  const amountMinor = variant.priceMinor * input.quantity;
  const id = randomUUID();
  await prisma.$executeRaw`
    INSERT INTO "commerce_unpaid_orders" (
      "id", "buyerUserId", "merchantId", "productId", "variantId",
      "quantity", "amountMinor", "currency", "status", "paymentTaken", "stockReserved", "createdAt"
    ) VALUES (
      ${id}, ${input.buyerUserId}, ${product.merchantId}, ${product.id}, ${variant.id},
      ${input.quantity}, ${amountMinor}, ${variant.currency}, 'UNPAID', 0, 0, ${new Date()}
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
      quantity: input.quantity,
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
