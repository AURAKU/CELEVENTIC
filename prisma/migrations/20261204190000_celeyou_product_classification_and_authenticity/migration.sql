-- AlterTable
ALTER TABLE "production_skus" ADD COLUMN "manufacturer" TEXT;
ALTER TABLE "production_skus" ADD COLUMN "productClass" TEXT NOT NULL DEFAULT 'CELEYOU_STANDARD';
ALTER TABLE "production_skus" ADD COLUMN "trackingNetwork" TEXT NOT NULL DEFAULT 'NONE';
ALTER TABLE "production_skus" ADD COLUMN "capabilityManifestJson" TEXT;

-- AlterTable
ALTER TABLE "production_physical_cards" ADD COLUMN "authenticityStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED';
ALTER TABLE "production_physical_cards" ADD COLUMN "productClass" TEXT NOT NULL DEFAULT 'CELEYOU_STANDARD';
ALTER TABLE "production_physical_cards" ADD COLUMN "destinationMode" TEXT NOT NULL DEFAULT 'PERMANENT_DEVICE_TOKEN';
ALTER TABLE "production_physical_cards" ADD COLUMN "verificationDimensionsJson" TEXT;

-- CreateIndex
CREATE INDEX "production_skus_productClass_isActive_idx" ON "production_skus"("productClass", "isActive");

-- CreateIndex
CREATE INDEX "production_physical_cards_productClass_authenticityStatus_verificationStatus_qualityStatus_idx" ON "production_physical_cards"("productClass", "authenticityStatus", "verificationStatus", "qualityStatus");
