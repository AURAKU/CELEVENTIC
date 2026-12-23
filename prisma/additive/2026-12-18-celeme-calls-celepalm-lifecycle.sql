-- Additive integration schema for CeleMe call sessions and CelePalm software lifecycle.
-- Does not drop, rewrite, or backfill existing customer rows.
-- Apply only to isolated integration SQLite. Never run against production without review.

CREATE TABLE IF NOT EXISTS "celeme_call_sessions" (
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
CREATE INDEX IF NOT EXISTS "celeme_call_sessions_callerUserId_createdAt_idx"
  ON "celeme_call_sessions"("callerUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "celeme_call_sessions_calleeUserId_createdAt_idx"
  ON "celeme_call_sessions"("calleeUserId", "createdAt");
CREATE INDEX IF NOT EXISTS "celeme_call_sessions_threadId_createdAt_idx"
  ON "celeme_call_sessions"("threadId", "createdAt");

CREATE TABLE IF NOT EXISTS "celepalm_devices" (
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
CREATE INDEX IF NOT EXISTS "celepalm_devices_ownerUserId_status_idx"
  ON "celepalm_devices"("ownerUserId", "status");

CREATE TABLE IF NOT EXISTS "celepalm_enrollments" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "deviceId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'STARTED',
  "credentialRef" TEXT,
  "livenessStatus" TEXT NOT NULL DEFAULT 'NOT_CHECKED',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" DATETIME
);
CREATE INDEX IF NOT EXISTS "celepalm_enrollments_userId_status_idx"
  ON "celepalm_enrollments"("userId", "status");

CREATE TABLE IF NOT EXISTS "celepalm_credential_refs" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "enrollmentId" TEXT NOT NULL,
  "providerId" TEXT NOT NULL,
  "reference" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'ACTIVE',
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "revokedAt" DATETIME
);
CREATE INDEX IF NOT EXISTS "celepalm_credential_refs_userId_status_idx"
  ON "celepalm_credential_refs"("userId", "status");

CREATE TABLE IF NOT EXISTS "celepalm_auth_challenges" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "nonce" TEXT NOT NULL,
  "purpose" TEXT NOT NULL,
  "transactionRef" TEXT,
  "expiresAt" DATETIME NOT NULL,
  "consumedAt" DATETIME,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE UNIQUE INDEX IF NOT EXISTS "celepalm_auth_challenges_nonce_key"
  ON "celepalm_auth_challenges"("nonce");
CREATE INDEX IF NOT EXISTS "celepalm_auth_challenges_userId_expiresAt_idx"
  ON "celepalm_auth_challenges"("userId", "expiresAt");

CREATE TABLE IF NOT EXISTS "celepalm_security_events" (
  "id" TEXT NOT NULL PRIMARY KEY,
  "userId" TEXT NOT NULL,
  "deviceId" TEXT,
  "kind" TEXT NOT NULL,
  "detail" TEXT NOT NULL,
  "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX IF NOT EXISTS "celepalm_security_events_userId_createdAt_idx"
  ON "celepalm_security_events"("userId", "createdAt");
