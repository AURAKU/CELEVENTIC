-- COM-2 retail catalog (NOT production_skus) + TIX-2 venue layouts (NOT seating_plans)

CREATE TABLE "commerce_products" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchantId" TEXT NOT NULL,
    "storefrontId" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "subcategory" TEXT,
    "brand" TEXT,
    "condition" TEXT NOT NULL DEFAULT 'NEW',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "basePriceMinor" INTEGER NOT NULL DEFAULT 0,
    "shippingJson" TEXT NOT NULL DEFAULT '{}',
    "returnPolicyJson" TEXT NOT NULL DEFAULT '{}',
    "specsJson" TEXT NOT NULL DEFAULT '{}',
    "primaryImageUrl" TEXT,
    "publishedAt" DATETIME,
    "archivedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "commerce_products_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "commerce_merchants" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "commerce_products_storefrontId_fkey" FOREIGN KEY ("storefrontId") REFERENCES "commerce_storefronts" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "commerce_products_merchantId_status_idx" ON "commerce_products"("merchantId", "status");
CREATE INDEX "commerce_products_storefrontId_status_idx" ON "commerce_products"("storefrontId", "status");
CREATE INDEX "commerce_products_category_status_idx" ON "commerce_products"("category", "status");

CREATE TABLE "commerce_product_variants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "skuCode" TEXT NOT NULL,
    "title" TEXT,
    "attributesJson" TEXT NOT NULL DEFAULT '{}',
    "priceMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "moq" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "commerce_product_variants_productId_fkey" FOREIGN KEY ("productId") REFERENCES "commerce_products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "commerce_product_variants_skuCode_key" ON "commerce_product_variants"("skuCode");
CREATE INDEX "commerce_product_variants_productId_isActive_idx" ON "commerce_product_variants"("productId", "isActive");

CREATE TABLE "commerce_inventory" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "variantId" TEXT NOT NULL,
    "availableQty" INTEGER NOT NULL DEFAULT 0,
    "reservedQty" INTEGER NOT NULL DEFAULT 0,
    "soldQty" INTEGER NOT NULL DEFAULT 0,
    "lowStockThreshold" INTEGER NOT NULL DEFAULT 5,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commerce_inventory_variantId_fkey" FOREIGN KEY ("variantId") REFERENCES "commerce_product_variants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "commerce_inventory_variantId_key" ON "commerce_inventory"("variantId");

CREATE TABLE "commerce_inventory_movements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "inventoryId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "deltaAvailable" INTEGER NOT NULL DEFAULT 0,
    "deltaReserved" INTEGER NOT NULL DEFAULT 0,
    "deltaSold" INTEGER NOT NULL DEFAULT 0,
    "reason" TEXT,
    "actorUserId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commerce_inventory_movements_inventoryId_fkey" FOREIGN KEY ("inventoryId") REFERENCES "commerce_inventory" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "commerce_inventory_movements_inventoryId_createdAt_idx" ON "commerce_inventory_movements"("inventoryId", "createdAt");

CREATE TABLE "commerce_product_media" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "productId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'IMAGE',
    "url" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isPrimary" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "commerce_product_media_productId_fkey" FOREIGN KEY ("productId") REFERENCES "commerce_products" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "commerce_product_media_productId_sortOrder_idx" ON "commerce_product_media"("productId", "sortOrder");

CREATE TABLE "ticket_venue_layouts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "venueId" TEXT,
    "ownerUserId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "venueKind" TEXT NOT NULL DEFAULT 'MIXED',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "version" INTEGER NOT NULL DEFAULT 1,
    "publishedAt" DATETIME,
    "metaJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "ticket_venue_layouts_ownerUserId_status_idx" ON "ticket_venue_layouts"("ownerUserId", "status");
CREATE INDEX "ticket_venue_layouts_venueKind_status_idx" ON "ticket_venue_layouts"("venueKind", "status");

CREATE TABLE "ticket_venue_sections" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "layoutId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "zoneKind" TEXT NOT NULL DEFAULT 'SEATED',
    "priceZone" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "metaJson" TEXT NOT NULL DEFAULT '{}',
    CONSTRAINT "ticket_venue_sections_layoutId_fkey" FOREIGN KEY ("layoutId") REFERENCES "ticket_venue_layouts" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ticket_venue_sections_layoutId_code_key" ON "ticket_venue_sections"("layoutId", "code");
CREATE INDEX "ticket_venue_sections_layoutId_idx" ON "ticket_venue_sections"("layoutId");

CREATE TABLE "ticket_venue_rows" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sectionId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ticket_venue_rows_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "ticket_venue_sections" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ticket_venue_rows_sectionId_label_key" ON "ticket_venue_rows"("sectionId", "label");

CREATE TABLE "ticket_venue_seats" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "sectionId" TEXT NOT NULL,
    "rowId" TEXT,
    "label" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'AVAILABLE',
    "priceZone" TEXT,
    "accessible" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    CONSTRAINT "ticket_venue_seats_sectionId_fkey" FOREIGN KEY ("sectionId") REFERENCES "ticket_venue_sections" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ticket_venue_seats_rowId_fkey" FOREIGN KEY ("rowId") REFERENCES "ticket_venue_rows" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "ticket_venue_seats_sectionId_rowId_label_key" ON "ticket_venue_seats"("sectionId", "rowId", "label");
CREATE INDEX "ticket_venue_seats_sectionId_status_idx" ON "ticket_venue_seats"("sectionId", "status");

CREATE TABLE "ticket_seat_holds" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "layoutId" TEXT NOT NULL,
    "seatId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "eventId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'HELD',
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ticket_seat_holds_layoutId_fkey" FOREIGN KEY ("layoutId") REFERENCES "ticket_venue_layouts" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "ticket_seat_holds_seatId_fkey" FOREIGN KEY ("seatId") REFERENCES "ticket_venue_seats" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ticket_seat_holds_seatId_status_idx" ON "ticket_seat_holds"("seatId", "status");
CREATE INDEX "ticket_seat_holds_userId_status_idx" ON "ticket_seat_holds"("userId", "status");
CREATE INDEX "ticket_seat_holds_expiresAt_status_idx" ON "ticket_seat_holds"("expiresAt", "status");
