-- CreateTable
CREATE TABLE "celeme_user_blocks" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "blockerUserId" TEXT NOT NULL,
    "blockedUserId" TEXT NOT NULL,
    "reason" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celeme_user_blocks_blockerUserId_fkey" FOREIGN KEY ("blockerUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celeme_user_blocks_blockedUserId_fkey" FOREIGN KEY ("blockedUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateTable
CREATE TABLE "celeme_safety_reports" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "reporterUserId" TEXT NOT NULL,
    "targetUserId" TEXT,
    "threadId" TEXT,
    "messageId" TEXT,
    "category" TEXT NOT NULL,
    "details" TEXT,
    "status" TEXT NOT NULL DEFAULT 'OPEN',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celeme_safety_reports_reporterUserId_fkey" FOREIGN KEY ("reporterUserId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "celeme_user_blocks_blockerUserId_blockedUserId_key" ON "celeme_user_blocks"("blockerUserId", "blockedUserId");

-- CreateIndex
CREATE INDEX "celeme_user_blocks_blockedUserId_idx" ON "celeme_user_blocks"("blockedUserId");

-- CreateIndex
CREATE INDEX "celeme_safety_reports_status_createdAt_idx" ON "celeme_safety_reports"("status", "createdAt");

-- CreateIndex
CREATE INDEX "celeme_safety_reports_targetUserId_idx" ON "celeme_safety_reports"("targetUserId");
