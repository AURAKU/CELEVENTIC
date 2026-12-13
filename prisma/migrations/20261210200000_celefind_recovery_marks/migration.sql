-- Owner mark for a standard passive card (additive; SQLite dev).
-- Opening state is the absence of a row, which is not missing.
-- Columns are the owner, the card reference, MISSING or RECOVERED, and timestamps.
-- No coordinates, GPS, Bluetooth, or last-seen location.
-- Do not apply this file to production from the sandbox change that added it.

CREATE TABLE "celefind_recovery_marks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerUserId" TEXT NOT NULL,
    "cardId" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celefind_recovery_marks_status_check" CHECK ("status" IN ('MISSING', 'RECOVERED')),
    CONSTRAINT "celefind_recovery_marks_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celefind_recovery_marks_cardId_fkey" FOREIGN KEY ("cardId") REFERENCES "digital_business_cards" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "celefind_recovery_marks_ownerUserId_cardId_key" ON "celefind_recovery_marks"("ownerUserId", "cardId");
CREATE INDEX "celefind_recovery_marks_ownerUserId_idx" ON "celefind_recovery_marks"("ownerUserId");
