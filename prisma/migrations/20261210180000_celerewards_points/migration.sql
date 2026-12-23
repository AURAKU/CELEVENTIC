-- CeleRewards non-cash points (additive; SQLite dev).
-- Not a CeleWallet journal. Opening balance is zero rows. Redemption does not move GHS.
-- Do not apply this file to production from the sandbox change that added it.

CREATE TABLE "celerewards_programs" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "unit" TEXT NOT NULL DEFAULT 'points',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "celerewards_programs_code_key" ON "celerewards_programs"("code");

CREATE TABLE "celerewards_accounts" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "userId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "celerewards_accounts_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celerewards_accounts_programId_fkey" FOREIGN KEY ("programId") REFERENCES "celerewards_programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "celerewards_accounts_userId_programId_key" ON "celerewards_accounts"("userId", "programId");
CREATE INDEX "celerewards_accounts_userId_idx" ON "celerewards_accounts"("userId");

CREATE TABLE "celerewards_ledger_entries" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "direction" TEXT NOT NULL,
    "points" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celerewards_ledger_entries_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "celerewards_accounts" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celerewards_ledger_entries_programId_fkey" FOREIGN KEY ("programId") REFERENCES "celerewards_programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celerewards_ledger_entries_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "celerewards_ledger_entries_accountId_createdAt_idx" ON "celerewards_ledger_entries"("accountId", "createdAt");
CREATE INDEX "celerewards_ledger_entries_userId_idx" ON "celerewards_ledger_entries"("userId");

CREATE TABLE "celerewards_redemption_requests" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "accountId" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "pointsRequested" INTEGER NOT NULL,
    "status" TEXT NOT NULL,
    "rejectionCode" TEXT,
    "idempotencyKey" TEXT,
    "movesGhs" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "celerewards_redemption_requests_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "celerewards_accounts" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celerewards_redemption_requests_programId_fkey" FOREIGN KEY ("programId") REFERENCES "celerewards_programs" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "celerewards_redemption_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES "users" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE UNIQUE INDEX "celerewards_redemption_requests_userId_idempotencyKey_key" ON "celerewards_redemption_requests"("userId", "idempotencyKey");
CREATE INDEX "celerewards_redemption_requests_userId_createdAt_idx" ON "celerewards_redemption_requests"("userId", "createdAt");
CREATE INDEX "celerewards_redemption_requests_accountId_idx" ON "celerewards_redemption_requests"("accountId");
