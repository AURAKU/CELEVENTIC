-- CreateTable
CREATE TABLE "ecosystem_outbox_events" (
    "streamSeq" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "eventId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "eventType" TEXT NOT NULL,
    "channel" TEXT NOT NULL,
    "recipientUserId" TEXT,
    "idempotencyKey" TEXT NOT NULL,
    "payloadJson" TEXT NOT NULL DEFAULT '{}',
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "nextRetryAt" DATETIME,
    "lastError" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "publishedAt" DATETIME
);

-- CreateTable
CREATE TABLE "ecosystem_private_media_assets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "ownerUserId" TEXT NOT NULL,
    "domain" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL,
    "resourceId" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "scanStatus" TEXT NOT NULL DEFAULT 'PENDING_SCAN',
    "retentionUntil" DATETIME,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ecosystem_private_media_assets_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "ecosystem_user_privacy_settings" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "messagingPolicy" TEXT NOT NULL DEFAULT 'MESSAGE_REQUESTS',
    "allowPublicProfileMessage" BOOLEAN NOT NULL DEFAULT true,
    "allowPublicProfilePay" BOOLEAN NOT NULL DEFAULT false,
    "discoverableInSearch" BOOLEAN NOT NULL DEFAULT true,
    "locationCacheRetentionMinutes" INTEGER NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "ecosystem_user_privacy_settings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "ecosystem_outbox_events_eventId_key" ON "ecosystem_outbox_events"("eventId");

-- CreateIndex
CREATE UNIQUE INDEX "ecosystem_outbox_events_idempotencyKey_key" ON "ecosystem_outbox_events"("idempotencyKey");

-- CreateIndex
CREATE INDEX "ecosystem_outbox_events_channel_streamSeq_idx" ON "ecosystem_outbox_events"("channel", "streamSeq");

-- CreateIndex
CREATE INDEX "ecosystem_outbox_events_recipientUserId_streamSeq_idx" ON "ecosystem_outbox_events"("recipientUserId", "streamSeq");

-- CreateIndex
CREATE INDEX "ecosystem_outbox_events_status_nextRetryAt_idx" ON "ecosystem_outbox_events"("status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "ecosystem_outbox_events_domain_createdAt_idx" ON "ecosystem_outbox_events"("domain", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "ecosystem_private_media_assets_storageKey_key" ON "ecosystem_private_media_assets"("storageKey");

-- CreateIndex
CREATE INDEX "ecosystem_private_media_assets_ownerUserId_createdAt_idx" ON "ecosystem_private_media_assets"("ownerUserId", "createdAt");

-- CreateIndex
CREATE INDEX "ecosystem_private_media_assets_domain_resourceType_resourceId_idx" ON "ecosystem_private_media_assets"("domain", "resourceType", "resourceId");

-- CreateIndex
CREATE INDEX "ecosystem_private_media_assets_scanStatus_idx" ON "ecosystem_private_media_assets"("scanStatus");

-- CreateIndex
CREATE UNIQUE INDEX "ecosystem_user_privacy_settings_userId_key" ON "ecosystem_user_privacy_settings"("userId");
