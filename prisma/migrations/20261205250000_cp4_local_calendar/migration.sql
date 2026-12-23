-- CP-4 local calendar (no external provider connections)

CREATE TABLE "celepocket_calendar_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL DEFAULT 'EVENT',
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "location" TEXT,
    "startsAt" DATETIME NOT NULL,
    "endsAt" DATETIME NOT NULL,
    "allDay" BOOLEAN NOT NULL DEFAULT false,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Accra',
    "recurrenceJson" TEXT,
    "linkedTaskId" TEXT,
    "privacy" TEXT NOT NULL DEFAULT 'PRIVATE',
    "idempotencyKey" TEXT,
    "cancelledAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celepocket_calendar_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "celepocket_assistant_profiles" ("userId") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "celepocket_calendar_events_userId_idempotencyKey_key" ON "celepocket_calendar_events"("userId", "idempotencyKey");
CREATE INDEX "celepocket_calendar_events_userId_startsAt_endsAt_idx" ON "celepocket_calendar_events"("userId", "startsAt", "endsAt");
CREATE INDEX "celepocket_calendar_events_userId_cancelledAt_idx" ON "celepocket_calendar_events"("userId", "cancelledAt");

CREATE TABLE "celepocket_calendar_accounts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'DISCONNECTED',
    "scopesJson" TEXT NOT NULL DEFAULT '[]',
    "secretRef" TEXT,
    "lastSyncAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "celepocket_calendar_accounts_userId_provider_key" ON "celepocket_calendar_accounts"("userId", "provider");
CREATE INDEX "celepocket_calendar_accounts_userId_status_idx" ON "celepocket_calendar_accounts"("userId", "status");
