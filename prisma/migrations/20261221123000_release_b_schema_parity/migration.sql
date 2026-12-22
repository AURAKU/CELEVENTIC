-- Assignment 15 additive schema parity.
-- Creates tables that exist in the integration lab schema but were never
-- recorded as Prisma migrations. No drops, no identifier rewrites.
-- CeleMe calling remains disabled in application flags even if celeme_call_sessions exists.
-- Do not apply to production without Gate B approval.

ALTER TABLE "user_messages" ADD COLUMN "forwardedFromMessageId" TEXT;
CREATE INDEX "user_messages_forwardedFromMessageId_idx" ON "user_messages"("forwardedFromMessageId");

-- CreateTable memory_books
CREATE TABLE "memory_books" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "eventId" TEXT NOT NULL,
    "publicId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "format" TEXT NOT NULL DEFAULT 'PORTRAIT',
    "widthMm" INTEGER NOT NULL,
    "heightMm" INTEGER NOT NULL,
    "readingExperience" TEXT NOT NULL,
    "designTokensJson" JSONB NOT NULL,
    "accessPolicyJson" JSONB NOT NULL,
    "publishedRevisionId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'DRAFT',
    "createdById" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE INDEX "memory_books_createdById_idx" ON "memory_books"("createdById");
CREATE INDEX "memory_books_eventId_idx" ON "memory_books"("eventId");
CREATE UNIQUE INDEX "memory_books_publicId_key" ON "memory_books"("publicId");
CREATE INDEX "memory_books_publishedRevisionId_idx" ON "memory_books"("publishedRevisionId");
CREATE INDEX "memory_books_status_idx" ON "memory_books"("status");

-- CreateTable memory_book_chapters
CREATE TABLE "memory_book_chapters" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "memory_book_chapters_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "memory_book_chapters_bookId_sortOrder_idx" ON "memory_book_chapters"("bookId", "sortOrder");

-- CreateTable memory_book_pages
CREATE TABLE "memory_book_pages" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "chapterId" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "pageType" TEXT NOT NULL,
    "layoutJson" JSONB NOT NULL,
    "blocksJson" JSONB NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "memory_book_pages_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "memory_book_pages_chapterId_fkey" FOREIGN KEY ("chapterId") REFERENCES "memory_book_chapters" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);

CREATE INDEX "memory_book_pages_bookId_sortOrder_idx" ON "memory_book_pages"("bookId", "sortOrder");
CREATE INDEX "memory_book_pages_chapterId_idx" ON "memory_book_pages"("chapterId");

-- CreateTable memory_book_media
CREATE TABLE "memory_book_media" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "storageKey" TEXT NOT NULL,
    "posterKey" TEXT,
    "caption" TEXT NOT NULL DEFAULT '',
    "transcript" TEXT,
    "attribution" TEXT NOT NULL DEFAULT '',
    "byteSize" INTEGER,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "memory_book_media_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "memory_book_media_bookId_kind_idx" ON "memory_book_media"("bookId", "kind");

-- CreateTable memory_book_revisions
CREATE TABLE "memory_book_revisions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "number" INTEGER NOT NULL,
    "snapshotJson" JSONB NOT NULL,
    "publishedAt" DATETIME,
    "immutable" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "memory_book_revisions_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "memory_book_revisions_bookId_immutable_idx" ON "memory_book_revisions"("bookId", "immutable");
CREATE UNIQUE INDEX "memory_book_revisions_bookId_number_key" ON "memory_book_revisions"("bookId", "number");

-- CreateTable memory_book_contributors
CREATE TABLE "memory_book_contributors" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "userId" TEXT,
    "role" TEXT NOT NULL,
    "status" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "memory_book_contributors_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "memory_book_contributors_bookId_email_key" ON "memory_book_contributors"("bookId", "email");
CREATE INDEX "memory_book_contributors_userId_idx" ON "memory_book_contributors"("userId");

-- CreateTable memory_book_contributions
CREATE TABLE "memory_book_contributions" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "contributorId" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "payloadJson" JSONB NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'PENDING',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "memory_book_contributions_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "memory_book_contributions_contributorId_fkey" FOREIGN KEY ("contributorId") REFERENCES "memory_book_contributors" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "memory_book_contributions_bookId_status_idx" ON "memory_book_contributions"("bookId", "status");
CREATE INDEX "memory_book_contributions_contributorId_idx" ON "memory_book_contributions"("contributorId");

-- CreateTable memory_book_export_jobs
CREATE TABLE "memory_book_export_jobs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "bookId" TEXT NOT NULL,
    "revisionId" TEXT NOT NULL,
    "profile" TEXT NOT NULL,
    "orientation" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'QUEUED',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "attempt" INTEGER NOT NULL DEFAULT 0,
    "failure" TEXT,
    "downloadTokenHash" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "memory_book_export_jobs_bookId_fkey" FOREIGN KEY ("bookId") REFERENCES "memory_books" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "memory_book_export_jobs_bookId_status_idx" ON "memory_book_export_jobs"("bookId", "status");
CREATE INDEX "memory_book_export_jobs_downloadTokenHash_idx" ON "memory_book_export_jobs"("downloadTokenHash");
CREATE INDEX "memory_book_export_jobs_revisionId_idx" ON "memory_book_export_jobs"("revisionId");

-- CreateTable webauthn_credentials
CREATE TABLE "webauthn_credentials" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "publicKey" BLOB NOT NULL,
    "counter" INTEGER NOT NULL DEFAULT 0,
    "deviceType" TEXT NOT NULL,
    "backedUp" BOOLEAN NOT NULL DEFAULT false,
    "transports" JSONB,
    "nickname" TEXT NOT NULL DEFAULT 'Passkey',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastUsedAt" DATETIME,
    "revokedAt" DATETIME,
    CONSTRAINT "webauthn_credentials_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "webauthn_credentials_userId_revokedAt_idx" ON "webauthn_credentials"("userId", "revokedAt");

-- CreateTable webauthn_challenges
CREATE TABLE "webauthn_challenges" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "challenge" TEXT NOT NULL,
    "purpose" TEXT NOT NULL,
    "rpId" TEXT NOT NULL,
    "origin" TEXT NOT NULL,
    "bindingHash" TEXT,
    "expiresAt" DATETIME NOT NULL,
    "consumedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "webauthn_challenges_challenge_key" ON "webauthn_challenges"("challenge");
CREATE INDEX "webauthn_challenges_expiresAt_idx" ON "webauthn_challenges"("expiresAt");
CREATE INDEX "webauthn_challenges_userId_purpose_idx" ON "webauthn_challenges"("userId", "purpose");

-- CreateTable passkey_login_tickets
CREATE TABLE "passkey_login_tickets" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "tokenHash" TEXT NOT NULL,
    "expiresAt" DATETIME NOT NULL,
    "consumedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "passkey_login_tickets_tokenHash_key" ON "passkey_login_tickets"("tokenHash");
CREATE INDEX "passkey_login_tickets_userId_idx" ON "passkey_login_tickets"("userId");

-- CreateTable trusted_devices
CREATE TABLE "trusted_devices" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "fingerprint" TEXT NOT NULL,
    "lastSeenAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "trusted_devices_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "trusted_devices_userId_fingerprint_key" ON "trusted_devices"("userId", "fingerprint");
CREATE INDEX "trusted_devices_userId_revokedAt_idx" ON "trusted_devices"("userId", "revokedAt");

-- CreateTable security_audit_events
CREATE TABLE "security_audit_events" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT,
    "kind" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "security_audit_events_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);

CREATE INDEX "security_audit_events_kind_createdAt_idx" ON "security_audit_events"("kind", "createdAt");
CREATE INDEX "security_audit_events_userId_createdAt_idx" ON "security_audit_events"("userId", "createdAt");

-- CreateTable authorization_policies
CREATE TABLE "authorization_policies" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "key" TEXT NOT NULL,
    "valueJson" TEXT NOT NULL,
    "updatedBy" TEXT,
    "updatedAt" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "authorization_policies_key_key" ON "authorization_policies"("key");

-- CreateTable celeme_call_sessions
CREATE TABLE "celeme_call_sessions" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "threadId" TEXT NOT NULL,
  "callerUserId" TEXT NOT NULL,
  "calleeUserId" TEXT NOT NULL,
  "media" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'RINGING',
  "mediaConnected" BOOLEAN NOT NULL DEFAULT 0,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "acceptedAt" DATETIME,
  "endedAt" DATETIME,
  "endReason" TEXT
);

CREATE INDEX "celeme_call_sessions_calleeUserId_createdAt_idx"
  ON "celeme_call_sessions"("calleeUserId", "createdAt");
CREATE INDEX "celeme_call_sessions_callerUserId_createdAt_idx"
  ON "celeme_call_sessions"("callerUserId", "createdAt");
CREATE INDEX "celeme_call_sessions_threadId_createdAt_idx"
  ON "celeme_call_sessions"("threadId", "createdAt");

-- CreateTable celepalm_devices
CREATE TABLE "celepalm_devices" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "ownerUserId" TEXT NOT NULL,
  "label" TEXT NOT NULL,
  "hardwareClass" TEXT NOT NULL,
  "publicKeyRef" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'REGISTERED',
  "lastSeenAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" DATETIME
);

CREATE INDEX "celepalm_devices_ownerUserId_status_idx"
  ON "celepalm_devices"("ownerUserId", "status");

-- CreateTable celepalm_enrollments
CREATE TABLE "celepalm_enrollments" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "deviceId" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'STARTED',
    "credentialRef" TEXT,
    "livenessStatus" TEXT NOT NULL DEFAULT 'NOT_CHECKED',
    "palmSide" TEXT,
    "purpose" TEXT,
    "qualityStatus" TEXT NOT NULL DEFAULT 'NOT_ASSESSED',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    "revokedAt" DATETIME
);

CREATE INDEX "celepalm_enrollments_userId_status_idx" ON "celepalm_enrollments"("userId", "status");

-- CreateTable celepalm_credential_refs
CREATE TABLE "celepalm_credential_refs" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" DATETIME
);

CREATE INDEX "celepalm_credential_refs_userId_status_idx"
  ON "celepalm_credential_refs"("userId", "status");

-- CreateTable celepalm_auth_challenges
CREATE TABLE "celepalm_auth_challenges" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "transactionRef" TEXT,
  "expiresAt" DATETIME NOT NULL,
  "consumedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX "celepalm_auth_challenges_nonce_key"
  ON "celepalm_auth_challenges"("nonce");
CREATE INDEX "celepalm_auth_challenges_userId_expiresAt_idx"
  ON "celepalm_auth_challenges"("userId", "expiresAt");

-- CreateTable celepalm_channel_preferences
CREATE TABLE "celepalm_channel_preferences" (
    "userId" TEXT NOT NULL PRIMARY KEY,
    "publicDiscoveryOptIn" BOOLEAN NOT NULL DEFAULT false,
    "paymentRecipientOptIn" BOOLEAN NOT NULL DEFAULT false,
    "leftPalmStatus" TEXT NOT NULL DEFAULT 'NOT_ENROLLED',
    "rightPalmStatus" TEXT NOT NULL DEFAULT 'NOT_ENROLLED',
    "suspendedAt" DATETIME,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);


-- CreateTable celepalm_security_events
CREATE TABLE "celepalm_security_events" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "deviceId" TEXT,
  "kind" TEXT NOT NULL,
  "detail" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "celepalm_security_events_userId_createdAt_idx"
  ON "celepalm_security_events"("userId", "createdAt");

