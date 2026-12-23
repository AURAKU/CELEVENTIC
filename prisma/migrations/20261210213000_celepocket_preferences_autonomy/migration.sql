-- CelePocket personal preferences (one row per user) and a local refusal log.
-- No voice id, spending limit, or connected-account token.
-- A refusal row cannot record a completed external action.

CREATE TABLE "celepocket_preferences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "displayName" TEXT NOT NULL DEFAULT 'CelePocket',
    "primaryRole" TEXT NOT NULL DEFAULT 'assistant',
    "communicationStyle" TEXT NOT NULL DEFAULT '',
    "autonomy" TEXT NOT NULL DEFAULT 'ask_before_action',
    "memoryEnabled" BOOLEAN NOT NULL DEFAULT true,
    "notificationsEnabled" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celepocket_preferences_display_name_len" CHECK (length("displayName") BETWEEN 1 AND 40),
    CONSTRAINT "celepocket_preferences_style_len" CHECK (length("communicationStyle") <= 80),
    CONSTRAINT "celepocket_preferences_role" CHECK ("primaryRole" IN ('assistant', 'employee', 'executive_assistant', 'secretary', 'planner', 'scheduler', 'reminder_manager', 'task_manager', 'researcher', 'organizer', 'companion', 'agent')),
    CONSTRAINT "celepocket_preferences_autonomy" CHECK ("autonomy" IN ('suggest_only', 'ask_before_action'))
);

CREATE UNIQUE INDEX "celepocket_preferences_userId_key" ON "celepocket_preferences"("userId");

CREATE TABLE "celepocket_autonomy_refusals" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "toolName" TEXT NOT NULL,
    "outcome" TEXT NOT NULL DEFAULT 'refused',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celepocket_autonomy_refusals_outcome" CHECK ("outcome" = 'refused'),
    CONSTRAINT "celepocket_autonomy_refusals_tool_len" CHECK (length("toolName") BETWEEN 1 AND 80)
);

CREATE INDEX "celepocket_autonomy_refusals_userId_createdAt_idx" ON "celepocket_autonomy_refusals"("userId", "createdAt");
