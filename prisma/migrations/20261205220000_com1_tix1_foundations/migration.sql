-- COM-1 commerce merchant/storefront + TIX-1 ticket offer columns + CP-2 confidence
-- Additive SQLite-compatible

ALTER TABLE "tickets" ADD COLUMN "offerClass" TEXT NOT NULL DEFAULT 'GENERAL_ADMISSION';
ALTER TABLE "tickets" ADD COLUMN "inventoryState" TEXT NOT NULL DEFAULT 'ON_SALE';
ALTER TABLE "tickets" ADD COLUMN "isComplimentary" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "tickets" ADD COLUMN "maxPerOrder" INTEGER;
ALTER TABLE "tickets" ADD COLUMN "salesStartAt" DATETIME;
ALTER TABLE "tickets" ADD COLUMN "salesEndAt" DATETIME;
ALTER TABLE "tickets" ADD COLUMN "eligibilityJson" TEXT NOT NULL DEFAULT '{}';
CREATE INDEX "tickets_eventId_inventoryState_idx" ON "tickets"("eventId", "inventoryState");
CREATE INDEX "tickets_eventId_offerClass_idx" ON "tickets"("eventId", "offerClass");

ALTER TABLE "celepocket_memories" ADD COLUMN "confidence" INTEGER NOT NULL DEFAULT 100;

CREATE TABLE "commerce_merchants" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "vendorId" TEXT,
    "merchantKind" TEXT NOT NULL DEFAULT 'INDIVIDUAL',
    "displayName" TEXT NOT NULL,
    "legalName" TEXT,
    "verificationStatus" TEXT NOT NULL DEFAULT 'NOT_VERIFIED',
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "businessCategory" TEXT,
    "contactEmail" TEXT,
    "contactPhone" TEXT,
    "country" TEXT NOT NULL DEFAULT 'GH',
    "policiesJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "commerce_merchants_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "commerce_merchants_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES "vendors" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "commerce_merchants_vendorId_key" ON "commerce_merchants"("vendorId");
CREATE INDEX "commerce_merchants_userId_status_idx" ON "commerce_merchants"("userId", "status");
CREATE INDEX "commerce_merchants_verificationStatus_idx" ON "commerce_merchants"("verificationStatus");

CREATE TABLE "commerce_storefronts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchantId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "tagline" TEXT,
    "description" TEXT,
    "category" TEXT,
    "logoUrl" TEXT,
    "bannerUrl" TEXT,
    "publishStatus" TEXT NOT NULL DEFAULT 'DRAFT',
    "publishedAt" DATETIME,
    "contactPrefsJson" TEXT NOT NULL DEFAULT '{}',
    "policiesJson" TEXT NOT NULL DEFAULT '{}',
    "themeJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "commerce_storefronts_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "commerce_merchants" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "commerce_storefronts_merchantId_key" ON "commerce_storefronts"("merchantId");
CREATE UNIQUE INDEX "commerce_storefronts_slug_key" ON "commerce_storefronts"("slug");
CREATE INDEX "commerce_storefronts_publishStatus_idx" ON "commerce_storefronts"("publishStatus");

CREATE TABLE "commerce_store_staff" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "merchantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'STAFF',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "commerce_store_staff_merchantId_fkey" FOREIGN KEY ("merchantId") REFERENCES "commerce_merchants" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "commerce_store_staff_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "commerce_store_staff_merchantId_userId_key" ON "commerce_store_staff"("merchantId", "userId");
CREATE INDEX "commerce_store_staff_userId_idx" ON "commerce_store_staff"("userId");
