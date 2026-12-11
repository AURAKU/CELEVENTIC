-- Per-member CeleMe read cursors (group-safe)
CREATE TABLE "celeme_thread_read_states" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "lastReadMessageId" TEXT,
    "lastReadAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "celeme_thread_read_states_userId_threadId_key" ON "celeme_thread_read_states"("userId", "threadId");
CREATE INDEX "celeme_thread_read_states_threadId_lastReadAt_idx" ON "celeme_thread_read_states"("threadId", "lastReadAt");
