-- CelePay payment-intent draft (additive; SQLite dev).
-- A row is a draft or a cancellation. It is not a payment and not a second ledger.
-- Columns are the owner, the recipient, an optional minor-unit amount, GHS,
-- a scan namespace, DRAFT or CANCELLED, an expiry, and a created timestamp.
-- Do not apply this file to production from the sandbox change that added it.

CREATE TABLE "celepay_payment_intents" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerUserId" TEXT NOT NULL,
    "recipientUserId" TEXT NOT NULL,
    "amountMinor" INTEGER,
    "currency" TEXT NOT NULL DEFAULT 'GHS',
    "namespace" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "expiresAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celepay_payment_intents_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celepay_payment_intents_recipientUserId_fkey" FOREIGN KEY ("recipientUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celepay_payment_intents_status_check" CHECK ("status" IN ('DRAFT', 'CANCELLED')),
    CONSTRAINT "celepay_payment_intents_namespace_check" CHECK ("namespace" IN (
        'personal_receive',
        'merchant_static',
        'fixed_amount',
        'invoice',
        'payment_request',
        'dynamic_pay',
        'group_contribution',
        'event_payment'
    )),
    CONSTRAINT "celepay_payment_intents_amount_check" CHECK ("amountMinor" IS NULL OR "amountMinor" > 0),
    CONSTRAINT "celepay_payment_intents_not_self_check" CHECK ("ownerUserId" <> "recipientUserId")
);

CREATE INDEX "celepay_payment_intents_ownerUserId_createdAt_idx" ON "celepay_payment_intents"("ownerUserId", "createdAt");
