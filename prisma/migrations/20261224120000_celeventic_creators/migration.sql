-- Celeventic Creators (additive). Do not apply to production without founder approval.
-- Extends DesignTemplate / DesignerProfile / Wallet. No drops.

ALTER TABLE "wallets" ADD COLUMN "ownerUserId" TEXT;
ALTER TABLE "wallets" ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'EVENT';
CREATE UNIQUE INDEX IF NOT EXISTS "wallets_ownerUserId_key" ON "wallets"("ownerUserId");

ALTER TABLE "design_templates" ADD COLUMN "lifecycleStatus" TEXT NOT NULL DEFAULT 'DRAFT';
ALTER TABLE "design_templates" ADD COLUMN "licenseType" TEXT NOT NULL DEFAULT 'FREE';
ALTER TABLE "design_templates" ADD COLUMN "originOfficial" BOOLEAN NOT NULL DEFAULT 0;
ALTER TABLE "design_templates" ADD COLUMN "rightsConfirmedAt" DATETIME;
ALTER TABLE "design_templates" ADD COLUMN "reviewNotes" TEXT;
ALTER TABLE "design_templates" ADD COLUMN "currentVersion" INTEGER NOT NULL DEFAULT 1;
ALTER TABLE "design_templates" ADD COLUMN "publishedVersionId" TEXT;
ALTER TABLE "design_templates" ADD COLUMN "currency" TEXT NOT NULL DEFAULT 'GHS';

ALTER TABLE "template_purchases" ADD COLUMN "versionId" TEXT;
ALTER TABLE "template_purchases" ADD COLUMN "licenseType" TEXT NOT NULL DEFAULT 'FREE';
ALTER TABLE "template_purchases" ADD COLUMN "paymentId" TEXT;
CREATE INDEX IF NOT EXISTS "template_purchases_paymentId_idx" ON "template_purchases"("paymentId");

ALTER TABLE "designer_profiles" ADD COLUMN "username" TEXT;
ALTER TABLE "designer_profiles" ADD COLUMN "countryCode" TEXT;
ALTER TABLE "designer_profiles" ADD COLUMN "termsAcceptedAt" DATETIME;
ALTER TABLE "designer_profiles" ADD COLUMN "termsVersion" TEXT;
ALTER TABLE "designer_profiles" ADD COLUMN "celeYouUsername" TEXT;
ALTER TABLE "designer_profiles" ADD COLUMN "payoutEligibility" TEXT NOT NULL DEFAULT 'INELIGIBLE';
ALTER TABLE "designer_profiles" ADD COLUMN "isPublic" BOOLEAN NOT NULL DEFAULT 1;
CREATE UNIQUE INDEX IF NOT EXISTS "designer_profiles_username_key" ON "designer_profiles"("username");

CREATE TABLE IF NOT EXISTS "design_template_versions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "templateId" TEXT NOT NULL,
    "version" INTEGER NOT NULL,
    "canvas" TEXT NOT NULL,
    "blocks" TEXT NOT NULL,
    "immutable" BOOLEAN NOT NULL DEFAULT 1,
    "publishedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "design_template_versions_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "design_templates" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "design_template_versions_templateId_version_key" ON "design_template_versions"("templateId", "version");
CREATE INDEX IF NOT EXISTS "design_template_versions_templateId_idx" ON "design_template_versions"("templateId");

CREATE TABLE IF NOT EXISTS "creator_commission_agreements" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "creatorShareBps" INTEGER NOT NULL,
    "platformShareBps" INTEGER NOT NULL,
    "holdDays" INTEGER NOT NULL DEFAULT 7,
    "isActive" BOOLEAN NOT NULL DEFAULT 0,
    "proposedForFounderReview" BOOLEAN NOT NULL DEFAULT 1,
    "effectiveFrom" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effectiveTo" DATETIME,
    "templateId" TEXT,
    "productType" TEXT,
    "notes" TEXT,
    "createdById" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "creator_commission_agreements_isActive_effectiveFrom_idx" ON "creator_commission_agreements"("isActive", "effectiveFrom");

CREATE TABLE IF NOT EXISTS "template_sales" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "idempotencyKey" TEXT NOT NULL,
    "paymentId" TEXT,
    "purchaseId" TEXT NOT NULL,
    "templateId" TEXT NOT NULL,
    "versionId" TEXT,
    "buyerUserId" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "licenseType" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "grossMinor" INTEGER NOT NULL,
    "netMinor" INTEGER NOT NULL,
    "processorFeeMinor" INTEGER NOT NULL DEFAULT 0,
    "taxMinor" INTEGER NOT NULL DEFAULT 0,
    "creatorMinor" INTEGER NOT NULL,
    "platformMinor" INTEGER NOT NULL,
    "creatorShareBps" INTEGER NOT NULL,
    "platformShareBps" INTEGER NOT NULL,
    "agreementId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'SUCCESSFUL',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "template_sales_idempotencyKey_key" ON "template_sales"("idempotencyKey");
CREATE UNIQUE INDEX IF NOT EXISTS "template_sales_paymentId_key" ON "template_sales"("paymentId");
CREATE INDEX IF NOT EXISTS "template_sales_creatorUserId_createdAt_idx" ON "template_sales"("creatorUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "template_sales_templateId_idx" ON "template_sales"("templateId");

CREATE TABLE IF NOT EXISTS "creator_earnings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "saleId" TEXT NOT NULL,
    "creatorUserId" TEXT NOT NULL,
    "amountMinor" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "availableAt" DATETIME NOT NULL,
    "reserved" BOOLEAN NOT NULL DEFAULT 0,
    "reversedAt" DATETIME,
    "walletTransactionId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "creator_earnings_saleId_key" ON "creator_earnings"("saleId");
CREATE INDEX IF NOT EXISTS "creator_earnings_creatorUserId_status_idx" ON "creator_earnings"("creatorUserId", "status");

CREATE TABLE IF NOT EXISTS "creator_copyright_complaints" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reporterId" TEXT NOT NULL,
    "templateId" TEXT,
    "creatorId" TEXT,
    "summary" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "creator_copyright_complaints_status_createdAt_idx" ON "creator_copyright_complaints"("status", "createdAt");
