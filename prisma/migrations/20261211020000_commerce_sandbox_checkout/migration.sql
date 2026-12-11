-- Sandbox settlement of a saved shop order.
-- The unpaid request row stays unpaid. This table records the development-ledger sale.
-- A payment provider is never called and GHS is not moved.

CREATE TABLE "commerce_sandbox_checkouts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "unpaidOrderId" TEXT NOT NULL,
    "buyerUserId" TEXT NOT NULL,
    "merchantId" TEXT NOT NULL,
    "variantId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "status" TEXT NOT NULL DEFAULT 'SANDBOX_SETTLED',
    "liveProviderCalled" BOOLEAN NOT NULL DEFAULT false,
    "movesGhs" BOOLEAN NOT NULL DEFAULT false,
    "fulfilledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commerce_sandbox_checkouts_unpaidOrderId_key" UNIQUE ("unpaidOrderId"),
    CONSTRAINT "commerce_sandbox_checkouts_quantity" CHECK ("quantity" BETWEEN 1 AND 20),
    CONSTRAINT "commerce_sandbox_checkouts_amount" CHECK ("amountMinor" >= 0),
    CONSTRAINT "commerce_sandbox_checkouts_status" CHECK ("status" = 'SANDBOX_SETTLED'),
    CONSTRAINT "commerce_sandbox_checkouts_provider" CHECK ("liveProviderCalled" = false),
    CONSTRAINT "commerce_sandbox_checkouts_ghs" CHECK ("movesGhs" = false)
);

CREATE INDEX "commerce_sandbox_checkouts_buyerUserId_createdAt_idx"
    ON "commerce_sandbox_checkouts"("buyerUserId", "createdAt");

CREATE INDEX "commerce_sandbox_checkouts_merchantId_createdAt_idx"
    ON "commerce_sandbox_checkouts"("merchantId", "createdAt");
