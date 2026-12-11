-- AlterTable
ALTER TABLE "user_messages" ADD COLUMN "replyToMessageId" TEXT;
ALTER TABLE "user_messages" ADD COLUMN "deliveredAt" DATETIME;
ALTER TABLE "user_messages" ADD COLUMN "editedAt" DATETIME;
ALTER TABLE "user_messages" ADD COLUMN "deletedAt" DATETIME;

-- CreateIndex
CREATE INDEX "user_messages_replyToMessageId_idx" ON "user_messages"("replyToMessageId");

-- CreateTable
CREATE TABLE "celeme_message_reactions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "messageId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "emoji" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celeme_message_reactions_messageId_fkey" FOREIGN KEY ("messageId") REFERENCES "user_messages" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "celeme_message_reactions_messageId_userId_emoji_key" ON "celeme_message_reactions"("messageId", "userId", "emoji");
CREATE INDEX "celeme_message_reactions_messageId_idx" ON "celeme_message_reactions"("messageId");

CREATE TABLE "celeme_thread_preferences" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "threadId" TEXT NOT NULL,
    "pinned" BOOLEAN NOT NULL DEFAULT false,
    "muted" BOOLEAN NOT NULL DEFAULT false,
    "archived" BOOLEAN NOT NULL DEFAULT false,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "celeme_thread_preferences_userId_threadId_key" ON "celeme_thread_preferences"("userId", "threadId");
CREATE INDEX "celeme_thread_preferences_userId_pinned_archived_idx" ON "celeme_thread_preferences"("userId", "pinned", "archived");

CREATE TABLE "celeme_groups" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "createdById" TEXT NOT NULL,
    "avatarUrl" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE INDEX "celeme_groups_createdById_idx" ON "celeme_groups"("createdById");

CREATE TABLE "celeme_group_members" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "groupId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'MEMBER',
    "joinedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celeme_group_members_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES "celeme_groups" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "celeme_group_members_groupId_userId_key" ON "celeme_group_members"("groupId", "userId");
CREATE INDEX "celeme_group_members_userId_idx" ON "celeme_group_members"("userId");

CREATE TABLE "celepocket_assistant_profiles" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "assistantName" TEXT NOT NULL DEFAULT 'CelePocket',
    "voicePreference" TEXT NOT NULL DEFAULT 'warm',
    "language" TEXT NOT NULL DEFAULT 'en',
    "personality" TEXT NOT NULL DEFAULT 'helpful',
    "onboardingCompletedAt" DATETIME,
    "permissionsJson" TEXT NOT NULL DEFAULT '{}',
    "privacyJson" TEXT NOT NULL DEFAULT '{}',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
CREATE UNIQUE INDEX "celepocket_assistant_profiles_userId_key" ON "celepocket_assistant_profiles"("userId");

-- Privacy-aware online presence (default off)
ALTER TABLE "ecosystem_user_privacy_settings" ADD COLUMN "shareOnlinePresence" BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE "celeme_presence" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
