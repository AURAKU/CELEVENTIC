-- Unified creator and seller economy (additive). Do not apply to production without founder approval.
-- Extends CreatorCommissionAgreement. Adds a role index on the existing User — not a second ledger.

ALTER TABLE "creator_commission_agreements" ADD COLUMN "businessCategory" TEXT;
CREATE INDEX IF NOT EXISTS "creator_commission_agreements_businessCategory_isActive_idx"
  ON "creator_commission_agreements"("businessCategory", "isActive");

CREATE TABLE IF NOT EXISTS "seller_business_roles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'ACTIVE',
    "fraudFlag" BOOLEAN NOT NULL DEFAULT 0,
    "sourceType" TEXT NOT NULL,
    "sourceId" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "seller_business_roles_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "seller_business_roles_userId_category_key" ON "seller_business_roles"("userId", "category");
CREATE INDEX IF NOT EXISTS "seller_business_roles_category_status_idx" ON "seller_business_roles"("category", "status");

-- Live default for qualifying template sales: 15% platform / 85% creator of net.
INSERT OR IGNORE INTO "creator_commission_agreements" (
  "id", "name", "creatorShareBps", "platformShareBps", "holdDays", "isActive",
  "proposedForFounderReview", "effectiveFrom", "businessCategory", "notes", "createdAt", "updatedAt"
) VALUES (
  'agr_default_creator_template_15_85',
  'Default CREATOR_TEMPLATE share',
  8500, 1500, 7, 1, 0,
  '2020-01-01 00:00:00',
  'CREATOR_TEMPLATE',
  'Founder-approved live default for template sales. Admin may change rates. Historical sales stay snapshotted.',
  CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
);

-- Independent category defaults matching existing operational rates (vendor 10%, tickets 5%).
INSERT OR IGNORE INTO "creator_commission_agreements" (
  "id", "name", "creatorShareBps", "platformShareBps", "holdDays", "isActive",
  "proposedForFounderReview", "effectiveFrom", "businessCategory", "notes", "createdAt", "updatedAt"
) VALUES
  ('agr_default_vendor_service_10', 'Default VENDOR_SERVICE share', 9000, 1000, 7, 1, 0, '2020-01-01 00:00:00', 'VENDOR_SERVICE', 'Mirrors existing marketplace 10% platform commission. Admin may change independently.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('agr_default_service_booking_10', 'Default SERVICE_BOOKING share', 9000, 1000, 7, 1, 0, '2020-01-01 00:00:00', 'SERVICE_BOOKING', 'Mirrors existing booking commission. Admin may change independently.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('agr_default_event_ticket_5', 'Default EVENT_TICKET share', 9500, 500, 0, 1, 0, '2020-01-01 00:00:00', 'EVENT_TICKET', 'Mirrors existing ticket commission (5%). Admin may change independently.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('agr_default_merchant_product_15_85', 'Default MERCHANT_PRODUCT share', 8500, 1500, 7, 1, 0, '2020-01-01 00:00:00', 'MERCHANT_PRODUCT', 'Policy only. CeleMarket product checkout is unpaid/sandbox — not live money.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('agr_default_wholesale_15_85', 'Default WHOLESALE share', 8500, 1500, 7, 1, 0, '2020-01-01 00:00:00', 'WHOLESALE', 'Policy only. Wholesale transactions are not live.', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
