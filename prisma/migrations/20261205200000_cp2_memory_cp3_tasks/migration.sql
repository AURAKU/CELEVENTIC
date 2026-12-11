-- CelePocket CP-2 memory + CP-3 tasks (additive; SQLite-compatible)

CREATE TABLE "celepocket_memories" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "source" TEXT NOT NULL DEFAULT 'USER_ENTRY',
    "title" TEXT,
    "content" TEXT NOT NULL,
    "sensitivity" TEXT NOT NULL DEFAULT 'NORMAL',
    "provenanceJson" TEXT NOT NULL DEFAULT '{}',
    "consentGranted" BOOLEAN NOT NULL DEFAULT true,
    "allowModelTrain" BOOLEAN NOT NULL DEFAULT false,
    "expiresAt" DATETIME,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celepocket_memories_userId_fkey" FOREIGN KEY ("userId") REFERENCES "celepocket_assistant_profiles" ("userId") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "celepocket_memories_userId_deletedAt_createdAt_idx" ON "celepocket_memories"("userId", "deletedAt", "createdAt");
CREATE INDEX "celepocket_memories_userId_kind_idx" ON "celepocket_memories"("userId", "kind");

CREATE TABLE "celepocket_memory_audits" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "memoryId" TEXT,
    "action" TEXT NOT NULL,
    "detailsJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "celepocket_memory_audits_userId_createdAt_idx" ON "celepocket_memory_audits"("userId", "createdAt");

CREATE TABLE "celepocket_tasks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "notes" TEXT,
    "priority" TEXT NOT NULL DEFAULT 'NORMAL',
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "dueAt" DATETIME,
    "timezone" TEXT NOT NULL DEFAULT 'Africa/Accra',
    "recurrenceJson" TEXT,
    "planningHorizon" TEXT,
    "parentTaskId" TEXT,
    "idempotencyKey" TEXT,
    "completedAt" DATETIME,
    "deletedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celepocket_tasks_userId_fkey" FOREIGN KEY ("userId") REFERENCES "celepocket_assistant_profiles" ("userId") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "celepocket_tasks_userId_idempotencyKey_key" ON "celepocket_tasks"("userId", "idempotencyKey");
CREATE INDEX "celepocket_tasks_userId_status_dueAt_idx" ON "celepocket_tasks"("userId", "status", "dueAt");
CREATE INDEX "celepocket_tasks_userId_deletedAt_idx" ON "celepocket_tasks"("userId", "deletedAt");
