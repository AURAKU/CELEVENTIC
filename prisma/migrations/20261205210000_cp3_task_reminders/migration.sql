-- CP-3 reminder scheduling (additive)
ALTER TABLE "celepocket_tasks" ADD COLUMN "remindAt" DATETIME;
CREATE INDEX "celepocket_tasks_userId_remindAt_idx" ON "celepocket_tasks"("userId", "remindAt");
