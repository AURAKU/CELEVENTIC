-- Super-admin override for the public billboard.
-- Null follows the organizer's isPublic choice.
-- FORCE_PUBLIC lists the event. FORCE_PRIVATE hides it.
ALTER TABLE "events" ADD COLUMN "publicBillboardOverride" TEXT;

CREATE INDEX IF NOT EXISTS "events_publicBillboardOverride_idx" ON "events"("publicBillboardOverride");
