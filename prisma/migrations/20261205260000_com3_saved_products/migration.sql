-- COM-3 saved products / wishlist collections

CREATE TABLE "commerce_wishlist_collections" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'CUSTOM',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "commerce_wishlist_collections_userId_idx" ON "commerce_wishlist_collections"("userId");
CREATE UNIQUE INDEX "commerce_wishlist_collections_userId_name_key" ON "commerce_wishlist_collections"("userId", "name");

CREATE TABLE "commerce_saved_products" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "collectionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commerce_saved_products_productId_fkey" FOREIGN KEY ("productId") REFERENCES "commerce_products" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "commerce_saved_products_collectionId_fkey" FOREIGN KEY ("collectionId") REFERENCES "commerce_wishlist_collections" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "commerce_saved_products_userId_productId_key" ON "commerce_saved_products"("userId", "productId");
CREATE INDEX "commerce_saved_products_userId_createdAt_idx" ON "commerce_saved_products"("userId", "createdAt");
CREATE INDEX "commerce_saved_products_collectionId_idx" ON "commerce_saved_products"("collectionId");
