-- Buyer requests that have not been paid.
-- The row cannot record a payment or a stock reservation.

CREATE TABLE "commerce_unpaid_orders" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "buyerUserId" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "status" TEXT NOT NULL DEFAULT 'UNPAID',
    "paymentTaken" BOOLEAN NOT NULL DEFAULT false,
    "stockReserved" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commerce_unpaid_orders_quantity" CHECK ("quantity" BETWEEN 1 AND 20),
    CONSTRAINT "commerce_unpaid_orders_amount" CHECK ("amountMinor" >= 0),
    CONSTRAINT "commerce_unpaid_orders_status" CHECK ("status" = 'UNPAID'),
    CONSTRAINT "commerce_unpaid_orders_payment" CHECK ("paymentTaken" = false),
    CONSTRAINT "commerce_unpaid_orders_stock" CHECK ("stockReserved" = false)
);

CREATE INDEX "commerce_unpaid_orders_buyerUserId_createdAt_idx"
    ON "commerce_unpaid_orders"("buyerUserId", "createdAt");
