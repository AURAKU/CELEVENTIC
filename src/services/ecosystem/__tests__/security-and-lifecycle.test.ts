import test, { after } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { createIsolatedTestDatabase } from "@/services/celeyou-production/__tests__/test-db-helper";

const { tmpDir, databaseUrl } = createIsolatedTestDatabase("ecosystem-10-1b-");
process.env.DATABASE_URL = databaseUrl;

import {
  encryptForDomain,
  getEncryptionPreflightStatus,
  hashBackupCode,
} from "@/lib/encryption";
import {
  decryptPayoutDestination,
  isLegacyPayoutDestination,
  redactPayoutDestinationForLogs,
  reencryptLegacyPayoutDestination,
} from "@/services/gifts/gift-withdrawal.service";
import { matchAndRemoveBackupCode } from "@/services/auth/two-factor.service";
import { evaluateOAuthSignInPolicy } from "@/lib/auth/oauth-linking-policy";
import { rateLimit, rateLimitHighRisk } from "@/lib/rate-limit";
import {
  getBalancePolicyForPurpose,
  getNormalBalanceForAccountClass,
  reconcileBalanceFromJournalLines,
  validateAccountBalanceChange,
} from "@/lib/ecosystem/financial-contracts";
import {
  CELEAI_SPECIALIZED_AGENTS,
  DEFAULT_CELEAI_SAFETY_GUARDRAIL,
} from "@/lib/ecosystem/celeai-contracts";

after(async () => {
  const { prisma } = await import("@/lib/prisma");
  await prisma.$disconnect().catch(() => {});
  fs.rmSync(tmpDir, { recursive: true, force: true });
});

test("Phase 10.1B: Encryption fails closed in production when ENCRYPTION_KEY is missing and preflight reports readiness", () => {
  const prevNodeEnv = process.env.NODE_ENV;
  const prevKey = process.env.ENCRYPTION_KEY;
  const prevNextAuth = process.env.NEXTAUTH_SECRET;
  const prevAllow = process.env.ALLOW_NEXTAUTH_ENCRYPTION_FALLBACK;
  try {
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    delete process.env.ENCRYPTION_KEY;
    delete process.env.ALLOW_NEXTAUTH_ENCRYPTION_FALLBACK;
    process.env.NEXTAUTH_SECRET = "legacy-secret-should-not-silently-pass";

    const status = getEncryptionPreflightStatus();
    assert.equal(status.productionReady, false);
    assert.ok(status.warnings.length > 0);
    assert.throws(() => encryptForDomain("payouts", "secret-data"), /ENCRYPTION_KEY is required/);

    process.env.ENCRYPTION_KEY = "prod-strong-key-material-at-least-32-chars!!";
    const readyStatus = getEncryptionPreflightStatus();
    assert.equal(readyStatus.productionReady, true);
    assert.equal(readyStatus.usingFallback, false);
  } finally {
    (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
    if (prevKey === undefined) delete process.env.ENCRYPTION_KEY;
    else process.env.ENCRYPTION_KEY = prevKey;
    if (prevNextAuth === undefined) delete process.env.NEXTAUTH_SECRET;
    else process.env.NEXTAUTH_SECRET = prevNextAuth;
    if (prevAllow === undefined) delete process.env.ALLOW_NEXTAUTH_ENCRYPTION_FALLBACK;
    else process.env.ALLOW_NEXTAUTH_ENCRYPTION_FALLBACK = prevAllow;
  }
});

test("Phase 10.1B: Legacy payout destination migrates cleanly to v2 AES-256-GCM and logs stay redacted", () => {
  const plain = { payoutPhone: "+233241234567", bankAccountNumber: "0123456789012" };
  const legacy = Buffer.from(JSON.stringify({ v: 1, payload: plain }), "utf8").toString("base64url");
  assert.equal(isLegacyPayoutDestination(legacy), true);

  const migrated = reencryptLegacyPayoutDestination(legacy);
  assert.equal(migrated.migrated, true);
  assert.ok(migrated.ciphertext.startsWith("v2:"));
  assert.equal(isLegacyPayoutDestination(migrated.ciphertext), false);
  assert.deepEqual(decryptPayoutDestination(migrated.ciphertext), plain);

  const redacted = redactPayoutDestinationForLogs(plain);
  assert.ok(!redacted.payoutPhone.includes("241234"));
  assert.ok(!redacted.bankAccountNumber.includes("345678"));
});

test("Phase 10.1B: OAuth linking policy disables dangerous email collision linking and auth.ts enforces false", () => {
  const authSource = fs.readFileSync(path.join(process.cwd(), "src/lib/auth.ts"), "utf8");
  assert.ok(
    !authSource.includes("allowDangerousEmailAccountLinking: true"),
    "allowDangerousEmailAccountLinking: true must be removed"
  );
  assert.ok(authSource.includes("allowDangerousEmailAccountLinking: false"));

  // Blocks unverified OAuth email
  const unverified = evaluateOAuthSignInPolicy({
    provider: "google",
    providerEmailVerified: false,
    normalizedEmail: "victim@celeventic.com",
    existingUser: null,
  });
  assert.equal(unverified.allowed, false);
  assert.equal(unverified.reason, "UNVERIFIED_OAUTH_EMAIL");

  // Blocks implicit email-collision account takeover on existing password account
  const collision = evaluateOAuthSignInPolicy({
    provider: "google",
    providerEmailVerified: true,
    normalizedEmail: "victim@celeventic.com",
    existingUser: {
      id: "u1",
      status: "ACTIVE",
      hasPasswordHash: true,
      hasLinkedProviderAccount: false,
    },
  });
  assert.equal(collision.allowed, false);
  assert.equal(collision.reason, "EMAIL_COLLISION_REQUIRES_EXPLICIT_LINK");

  // Permits already-linked legitimate OAuth account
  const linked = evaluateOAuthSignInPolicy({
    provider: "google",
    providerEmailVerified: true,
    normalizedEmail: "member@celeventic.com",
    existingUser: {
      id: "u2",
      status: "ACTIVE",
      hasPasswordHash: false,
      hasLinkedProviderAccount: true,
    },
  });
  assert.equal(linked.allowed, true);
});

test("Phase 10.1B: Distributed rate limiter fails closed on high-risk endpoints when Redis is unavailable", async () => {
  const standard = await rateLimit(`test-std:${randomUUID()}`, 2, 60);
  assert.equal(standard.success, true);

  const highRiskFailClosed = await rateLimitHighRisk(`test-hr:${randomUUID()}`, 5, 60, true);
  assert.equal(highRiskFailClosed.success, false);
  assert.equal(highRiskFailClosed.failClosed, true);
  assert.equal(highRiskFailClosed.reason, "DISTRIBUTED_LIMITER_UNAVAILABLE");
});

test("Phase 10.1B: 2FA backup code matching removes consumed code for single-use semantics", () => {
  const stored = [hashBackupCode("CODE-1111"), hashBackupCode("CODE-2222")];
  const first = matchAndRemoveBackupCode(stored, "CODE-1111");
  assert.equal(first.matched, true);
  assert.equal(first.remainingCodes.length, 1);

  const replay = matchAndRemoveBackupCode(first.remainingCodes, "CODE-1111");
  assert.equal(replay.matched, false);
});

test("Phase 10.1A: Financial ledger accounting classes, normal balances, spendable policies, and CeleAI guardrails", () => {
  assert.equal(getNormalBalanceForAccountClass("ASSET"), "DEBIT");
  assert.equal(getNormalBalanceForAccountClass("EXPENSE"), "DEBIT");
  assert.equal(getNormalBalanceForAccountClass("LIABILITY"), "CREDIT");
  assert.equal(getNormalBalanceForAccountClass("EQUITY"), "CREDIT");
  assert.equal(getNormalBalanceForAccountClass("REVENUE"), "CREDIT");

  // Customer spendable cannot go negative
  const overdraft = validateAccountBalanceChange({
    accountClass: "LIABILITY",
    purpose: "USER_AVAILABLE",
    currentBalanceMinor: BigInt(500),
    direction: "DEBIT",
    amountMinor: BigInt(800),
  });
  assert.equal(overdraft.allowed, false);

  // Provider clearing / contra GL account is NOT blindly blocked by a blanket non-negative constraint
  assert.equal(getBalancePolicyForPurpose("PROVIDER_CLEARING"), "ALLOW_NEGATIVE_CONTRA");
  const clearingMove = validateAccountBalanceChange({
    accountClass: "ASSET",
    purpose: "PROVIDER_CLEARING",
    currentBalanceMinor: BigInt(100),
    direction: "CREDIT",
    amountMinor: BigInt(300),
  });
  assert.equal(clearingMove.allowed, true);
  assert.equal(clearingMove.nextBalanceMinor, BigInt(-200));

  // Balance projection reconciles against journal lines
  const recon = reconcileBalanceFromJournalLines(
    "LIABILITY",
    [
      { direction: "CREDIT", amountMinor: BigInt(1000) },
      { direction: "DEBIT", amountMinor: BigInt(250) },
    ],
    BigInt(750)
  );
  assert.equal(recon.reconciled, true);
  assert.equal(recon.driftMinor, BigInt(0));

  // CeleAI guardrails cover 11 agents & block direct DB/balance mutation
  assert.equal(CELEAI_SPECIALIZED_AGENTS.length, 11);
  const forbidden = DEFAULT_CELEAI_SAFETY_GUARDRAIL.evaluateToolInvocation({
    actorUserId: "u1",
    agentId: "financial_assistant",
    tool: {
      toolId: "raw_sql_balance_update",
      riskLevel: "FORBIDDEN_DIRECT_MUTATION",
      requiresExplicitUserApproval: true,
      backingDomainService: "",
    },
    hasValidUserApproval: true,
    withinCostBudget: true,
  });
  assert.equal(forbidden.allowed, false);
  assert.equal(forbidden.blockedCategory, "DIRECT_DB_MUTATION_FORBIDDEN");

  const needsApproval = DEFAULT_CELEAI_SAFETY_GUARDRAIL.evaluateToolInvocation({
    actorUserId: "u1",
    agentId: "communication_copilot",
    tool: {
      toolId: "send_celeme_message",
      riskLevel: "SENSITIVE_MUTATION",
      requiresExplicitUserApproval: true,
      backingDomainService: "celeme.messaging.service",
    },
    hasValidUserApproval: false,
    withinCostBudget: true,
  });
  assert.equal(needsApproval.allowed, false);
  assert.equal(needsApproval.requiresApproval, true);
});

test("Phase 10.1B Regression: Username reservation followed by failed user deletion rolls back atomically preserving public profile", async () => {
  const { prisma } = await import("@/lib/prisma");
  const {
    anonymizeAccount,
    deactivateAccount,
    permanentlyDeleteAccount,
    preflightAccountLifecycle,
    restoreAccount,
    suspendAccount,
  } = await import("@/services/ecosystem/account-lifecycle.service");
  const tag = randomUUID().slice(0, 8);
  const email = `lifecycle-rollback-${tag}@celeventic.test`;
  const username = `rollbacktest${tag}`;
  const actor = await prisma.user.create({
    data: {
      email: `actor-${tag}@celeventic.test`,
      name: "Lifecycle Actor",
      role: "ADMIN",
      status: "ACTIVE",
    },
  });
  const victim = await prisma.user.create({
    data: {
      email,
      name: "Rollback Target",
      username,
      role: "ORGANIZER",
      status: "ACTIVE",
    },
  });
  await prisma.celeYouUsernameRecord.create({
    data: {
      normalized: username,
      kind: "ACTIVE",
      user: { connect: { id: victim.id } },
    },
  });

  try {
    // 1. Reproduce failure right after username hold — MUST roll back atomically!
    await assert.rejects(
      () =>
        permanentlyDeleteAccount(victim.id, actor.id, "Regression rollback test", {
          afterUsernameHoldHook: async () => {
            throw new Error("Simulated foreign-key failure after username hold");
          },
        }),
      /Simulated foreign-key failure/
    );

    // User AND ACTIVE username record MUST remain intact!
    const stillExists = await prisma.user.findUnique({ where: { id: victim.id } });
    assert.ok(stillExists, "User must still exist after failed delete");
    assert.equal(stillExists?.status, "ACTIVE");

    const unameAfterFailure = await prisma.celeYouUsernameRecord.findUnique({
      where: { normalized: username },
    });
    assert.equal(
      unameAfterFailure?.kind,
      "ACTIVE",
      "Username MUST remain ACTIVE after failed deletion rollback so public profile stays accessible"
    );
    assert.equal(unameAfterFailure?.holdUntil, null);

    // 2. Test separated lifecycle operations: suspend -> restore -> deactivate -> anonymize
    const suspended = await suspendAccount(victim.id, actor.id, "Test suspend");
    assert.equal(suspended.actionPerformed, "SUSPENDED");
    const restored = await restoreAccount(victim.id, actor.id, "Test restore");
    assert.equal(restored.actionPerformed, "RESTORED");
    const deactivated = await deactivateAccount(victim.id, actor.id, "Test deactivate");
    assert.equal(deactivated.actionPerformed, "DEACTIVATED");
    await restoreAccount(victim.id, actor.id, "Restore before preflight");

    const preflight = await preflightAccountLifecycle(victim.id);
    assert.equal(preflight.canPermanentlyDelete, true);

    // 3. Test lawful anonymization scrubs PII
    const anon = await anonymizeAccount(victim.id, actor.id, "GDPR/Ghana DPA privacy request");
    assert.equal(anon.actionPerformed, "ANONYMIZED");
    const anonUser = await prisma.user.findUnique({ where: { id: victim.id } });
    assert.equal(anonUser?.name, "Anonymized User");
    assert.ok(anonUser?.email?.endsWith("@anonymized.celeventic.invalid"));
  }   finally {
    await prisma.celeYouUsernameEvent.deleteMany({ where: { username } }).catch(() => {});
    await prisma.celeYouUsernameRecord.deleteMany({ where: { normalized: username } }).catch(() => {});
    await prisma.auditLog.deleteMany({ where: { entityId: victim.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: { in: [victim.id, actor.id] } } }).catch(() => {});
  }
});

test("Phase 10.1B Concurrency: Two simultaneous 2FA backup-code verifications allow at most ONE consumption", async () => {
  const { prisma } = await import("@/lib/prisma");
  const { twoFactorService } = await import("@/services/auth/two-factor.service");
  const { encrypt } = await import("@/lib/encryption");

  const tag = randomUUID().slice(0, 8);
  const user = await prisma.user.create({
    data: {
      email: `2fa-race-${tag}@celeventic.test`,
      name: "2FA Concurrency User",
      role: "ORGANIZER",
      status: "ACTIVE",
    },
  });

  const oneTimeCode = "RACE9988";
  await prisma.twoFactorAuth.create({
    data: {
      userId: user.id,
      secret: encrypt("JBSWY3DPEHPK3PXP"),
      isEnabled: true,
      backupCodes: [hashBackupCode(oneTimeCode), hashBackupCode("OTHER7766")],
    },
  });

  try {
    const [r1, r2] = await Promise.all([
      twoFactorService.verify(user.id, oneTimeCode),
      twoFactorService.verify(user.id, oneTimeCode),
    ]);
    const successes = [r1, r2].filter(Boolean).length;
    assert.equal(successes, 1, "Concurrent replay of one backup code MUST succeed at most once");

    // Subsequent replay MUST fail
    const replay = await twoFactorService.verify(user.id, oneTimeCode);
    assert.equal(replay, false);
  } finally {
    await prisma.twoFactorAuth.deleteMany({ where: { userId: user.id } }).catch(() => {});
    await prisma.user.deleteMany({ where: { id: user.id } }).catch(() => {});
  }
});
