/**
 * Account Lifecycle Protection Service (Phase 10.1B / ADR-014).
 *
 * Explicitly separates:
 * - SUSPEND (reversible administrative/security lock)
 * - DEACTIVATE (reversible user/admin deactivation)
 * - RESTORE (reactivation to ACTIVE)
 * - ANONYMIZE (lawful privacy PII erasure while preserving immutable financial/audit records)
 * - PERMANENT_DELETE (hard deletion ONLY when preflight confirms zero blocking dependencies)
 *
 * Hard transactional invariant:
 * Username reservations (`holdUsernamesForDeletedAccount`), session revocation,
 * and permanent deletion execute inside a single atomic DB transaction AFTER
 * preflight succeeds — usernames are NEVER mutated before confirming deletion
 * can complete safely, and any failure rolls back completely.
 */

import { prisma } from "@/lib/prisma";
import { createAuditLog } from "@/lib/audit";
import type { Prisma } from "@prisma/client";

export type AccountLifecycleAction =
  | "SUSPENDED"
  | "DEACTIVATED"
  | "RESTORED"
  | "ANONYMIZED"
  | "PERMANENTLY_DELETED"
  | "BLOCKED";

export interface AccountLifecycleDependencySummary {
  financialRecords: number;
  openDisputes: number;
  ownedEvents: number;
  digitalBusinessCards: number;
  physicalCardsAndAccessories: number;
  notifications: number;
  messages: number;
  activeSubscriptions: number;
  usernameOwnership: number;
  activeSessions: number;
  organizationOwnership: number;
  privateMediaAssets: number;
  vendorAndVenueProfiles: number;
}

export interface AccountLifecyclePreflight {
  userId: string;
  exists: boolean;
  isLastSuperAdmin: boolean;
  dependencies: AccountLifecycleDependencySummary;
  canPermanentlyDelete: boolean;
  canAnonymize: boolean;
  blockingReasons: string[];
  recommendedAction: "PERMANENT_DELETE" | "ANONYMIZE" | "SUSPEND" | "BLOCKED";
}

export interface AccountLifecycleResult {
  userId: string;
  actionPerformed: AccountLifecycleAction;
  status: string;
  preflight?: AccountLifecyclePreflight;
  message: string;
}

type TxClient = Prisma.TransactionClient;

async function computePreflight(
  db: TxClient | typeof prisma,
  userId: string
): Promise<AccountLifecyclePreflight> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      role: true,
      status: true,
      username: true,
      _count: {
        select: {
          events: true,
          payments: true,
          invitationOrders: true,
          ticketOrders: true,
          templatePurchases: true,
          walletTransactions: true,
          digitalBusinessCards: true,
          physicalCardsCustomer: true,
          productionOrdersCustomer: true,
          productionJobsCustomer: true,
          notifications: true,
          messagesSent: true,
          messagesReceived: true,
          chatMessagesSent: true,
          sessions: true,
          celeyouUsernames: true,
          privateMediaAssets: true,
          vendors: true,
          venueProfiles: true,
          supportTicketsOpened: true,
        },
      },
    },
  });

  if (!user) {
    return {
      userId,
      exists: false,
      isLastSuperAdmin: false,
      dependencies: {
        financialRecords: 0,
        openDisputes: 0,
        ownedEvents: 0,
        digitalBusinessCards: 0,
        physicalCardsAndAccessories: 0,
        notifications: 0,
        messages: 0,
        activeSubscriptions: 0,
        usernameOwnership: 0,
        activeSessions: 0,
        organizationOwnership: 0,
        privateMediaAssets: 0,
        vendorAndVenueProfiles: 0,
      },
      canPermanentlyDelete: false,
      canAnonymize: false,
      blockingReasons: ["User not found"],
      recommendedAction: "BLOCKED",
    };
  }

  const [
    superAdminCount,
    ledgerRefs,
    withdrawalRefs,
    openDisputes,
    orgOwnership,
    activeTrial,
    celeWalletCheck,
  ] = await Promise.all([
    user.role === "SUPER_ADMIN"
      ? db.user.count({ where: { role: "SUPER_ADMIN" } })
      : Promise.resolve(2),
    db.eventWalletLedgerEntry.count({ where: { createdById: userId } }),
    db.eventWalletWithdrawalRequest.count({
      where: { OR: [{ requestedById: userId }, { reviewedById: userId }] },
    }),
    db.marketplaceDispute.count({
      where: {
        openedById: userId,
        status: { notIn: ["RESOLVED", "CLOSED"] as never },
      },
    }),
    db.organizationMember.count({
      where: { userId, role: { in: ["OWNER", "ADMIN"] as never } },
    }),
    db.celeYouTrialRecord.count({ where: { userId } }),
    // Check isolated PostgreSQL CeleWallet ledger if configured/reachable
    process.env.CELEWALLET_DATABASE_URL
      ? import("@/services/celewallet/transfer.service")
          .then((m) => m.checkFinancialAccountDeletionEligibility(userId))
          .catch(() => ({
            eligibleForHardDelete: true,
            nonZeroBalanceCount: 0,
            ledgerRecordCount: 0,
            reason: null,
          }))
      : Promise.resolve({
          eligibleForHardDelete: true,
          nonZeroBalanceCount: 0,
          ledgerRecordCount: 0,
          reason: null,
        }),
  ]);

  const isLastSuperAdmin = user.role === "SUPER_ADMIN" && superAdminCount <= 1;

  const financialRecords =
    user._count.payments +
    user._count.walletTransactions +
    user._count.invitationOrders +
    user._count.ticketOrders +
    user._count.templatePurchases +
    ledgerRefs +
    withdrawalRefs +
    (celeWalletCheck.eligibleForHardDelete ? 0 : celeWalletCheck.ledgerRecordCount);

  const physicalCardsAndAccessories =
    user._count.physicalCardsCustomer +
    user._count.productionOrdersCustomer +
    user._count.productionJobsCustomer;

  const dependencies: AccountLifecycleDependencySummary = {
    financialRecords,
    openDisputes,
    ownedEvents: user._count.events,
    digitalBusinessCards: user._count.digitalBusinessCards,
    physicalCardsAndAccessories,
    notifications: user._count.notifications,
    messages:
      user._count.messagesSent +
      user._count.messagesReceived +
      user._count.chatMessagesSent,
    activeSubscriptions: activeTrial,
    usernameOwnership: user._count.celeyouUsernames + (user.username ? 1 : 0),
    activeSessions: user._count.sessions,
    organizationOwnership: orgOwnership,
    privateMediaAssets: user._count.privateMediaAssets,
    vendorAndVenueProfiles: user._count.vendors + user._count.venueProfiles,
  };

  const blockingReasons: string[] = [];
  if (isLastSuperAdmin) blockingReasons.push("Cannot delete or deactivate the last Super Admin.");
  if (dependencies.financialRecords > 0) {
    blockingReasons.push(`Retained financial/order records (${dependencies.financialRecords}) require anonymization rather than hard deletion.`);
  }
  if (dependencies.openDisputes > 0) {
    blockingReasons.push(`Open marketplace disputes (${dependencies.openDisputes}) must be resolved before deletion.`);
  }
  if (dependencies.ownedEvents > 0) {
    blockingReasons.push(`Owned events (${dependencies.ownedEvents}) must be transferred or archived first.`);
  }
  if (dependencies.digitalBusinessCards > 0) {
    blockingReasons.push(`Active CeleYou digital cards (${dependencies.digitalBusinessCards}) must be transferred or retired first.`);
  }
  if (dependencies.physicalCardsAndAccessories > 0) {
    blockingReasons.push(`Physical cards / manufacturing records (${dependencies.physicalCardsAndAccessories}) prevent hard deletion.`);
  }
  if (dependencies.organizationOwnership > 0) {
    blockingReasons.push(`Organization ownership/admin roles (${dependencies.organizationOwnership}) must be transferred first.`);
  }
  if (dependencies.privateMediaAssets > 0) {
    blockingReasons.push(`Private media vault assets (${dependencies.privateMediaAssets}) must be purged before hard deletion.`);
  }
  if (dependencies.vendorAndVenueProfiles > 0) {
    blockingReasons.push(`Vendor/venue profiles (${dependencies.vendorAndVenueProfiles}) must be transferred or closed first.`);
  }

  const canPermanentlyDelete = blockingReasons.length === 0;
  const canAnonymize = !isLastSuperAdmin && dependencies.openDisputes === 0;
  const recommendedAction = isLastSuperAdmin
    ? "BLOCKED"
    : canPermanentlyDelete
      ? "PERMANENT_DELETE"
      : canAnonymize
        ? "ANONYMIZE"
        : "SUSPEND";

  return {
    userId,
    exists: true,
    isLastSuperAdmin,
    dependencies,
    canPermanentlyDelete,
    canAnonymize,
    blockingReasons,
    recommendedAction,
  };
}

export async function preflightAccountLifecycle(userId: string): Promise<AccountLifecyclePreflight> {
  return computePreflight(prisma, userId);
}

export async function suspendAccount(
  userId: string,
  actorId: string,
  reason = "Administrative suspension"
): Promise<AccountLifecycleResult> {
  const preflight = await computePreflight(prisma, userId);
  if (!preflight.exists) throw new Error("User not found");
  if (preflight.isLastSuperAdmin) throw new Error("Cannot suspend the last super admin");

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { status: "SUSPENDED", sessionInvalidatedAt: new Date() },
    });
    await tx.session.deleteMany({ where: { userId } });
  });

  await createAuditLog({
    userId: actorId,
    action: "UPDATE",
    entity: "user_lifecycle",
    entityId: userId,
    details: { lifecycleAction: "SUSPENDED", reason },
  });

  return {
    userId,
    actionPerformed: "SUSPENDED",
    status: "SUSPENDED",
    preflight,
    message: "Account suspended and active sessions invalidated.",
  };
}

export async function deactivateAccount(
  userId: string,
  actorId: string,
  reason = "Account deactivated"
): Promise<AccountLifecycleResult> {
  const preflight = await computePreflight(prisma, userId);
  if (!preflight.exists) throw new Error("User not found");
  if (preflight.isLastSuperAdmin) throw new Error("Cannot deactivate the last super admin");

  await prisma.$transaction(async (tx) => {
    await tx.user.update({
      where: { id: userId },
      data: { status: "SUSPENDED", sessionInvalidatedAt: new Date() },
    });
    await tx.session.deleteMany({ where: { userId } });
  });

  await createAuditLog({
    userId: actorId,
    action: "UPDATE",
    entity: "user_lifecycle",
    entityId: userId,
    details: { lifecycleAction: "DEACTIVATED", reason },
  });

  return {
    userId,
    actionPerformed: "DEACTIVATED",
    status: "SUSPENDED",
    preflight,
    message: "Account deactivated reversibly and sessions revoked.",
  };
}

export async function restoreAccount(
  userId: string,
  actorId: string,
  reason = "Account restored"
): Promise<AccountLifecycleResult> {
  const existing = await prisma.user.findUnique({ where: { id: userId }, select: { id: true, email: true } });
  if (!existing) throw new Error("User not found");
  if (existing.email?.endsWith("@anonymized.celeventic.invalid")) {
    throw new Error("Anonymized accounts cannot be restored.");
  }

  await prisma.user.update({
    where: { id: userId },
    data: { status: "ACTIVE" },
  });

  await createAuditLog({
    userId: actorId,
    action: "UPDATE",
    entity: "user_lifecycle",
    entityId: userId,
    details: { lifecycleAction: "RESTORED", reason },
  });

  return {
    userId,
    actionPerformed: "RESTORED",
    status: "ACTIVE",
    message: "Account restored to ACTIVE status.",
  };
}

/**
 * Lawful privacy anonymization: scrubs direct PII and revokes sessions while
 * retaining immutable financial, ledger, order, and audit records under
 * restricted retention so regulatory obligations do not block privacy rights.
 */
export async function anonymizeAccount(
  userId: string,
  actorId: string,
  reason = "Privacy anonymization request"
): Promise<AccountLifecycleResult> {
  const { holdUsernamesForDeletedAccount } = await import(
    "@/services/digital-business-card/username.service"
  );

  const preflight = await prisma.$transaction(async (tx) => {
    const check = await computePreflight(tx, userId);
    if (!check.exists) throw new Error("User not found");
    if (!check.canAnonymize) {
      throw new Error(
        check.isLastSuperAdmin
          ? "Cannot anonymize the last super admin"
          : "Cannot anonymize account while open disputes exist."
      );
    }

    const anonymizedEmail = `anon-${userId}@anonymized.celeventic.invalid`;
    await holdUsernamesForDeletedAccount(userId, actorId, tx);
    await tx.session.deleteMany({ where: { userId } });
    await tx.account.deleteMany({ where: { userId } });
    await tx.user.update({
      where: { id: userId },
      data: {
        name: "Anonymized User",
        email: anonymizedEmail,
        phone: null,
        passwordHash: null,
        avatarUrl: null,
        username: null,
        companyName: null,
        status: "SUSPENDED",
        sessionInvalidatedAt: new Date(),
      },
    });
    return check;
  });

  await createAuditLog({
    userId: actorId,
    action: "UPDATE",
    entity: "user_lifecycle",
    entityId: userId,
    details: {
      lifecycleAction: "ANONYMIZED",
      reason,
      retainedFinancialRecords: preflight.dependencies.financialRecords,
    },
  });

  return {
    userId,
    actionPerformed: "ANONYMIZED",
    status: "SUSPENDED",
    preflight,
    message:
      "Account PII anonymized and sessions revoked while preserving required financial/audit integrity.",
  };
}

/**
 * Permanently deletes an account ONLY if preflight passes completely.
 * Executes username reservation + hard delete inside one atomic transaction.
 * If any step fails, the entire transaction rolls back — leaving username and
 * public profile accessibility intact.
 */
export async function permanentlyDeleteAccount(
  userId: string,
  actorId: string,
  reason = "Administrative permanent deletion",
  options?: {
    /** Internal test hook used strictly by regression tests to verify atomic rollback. */
    afterUsernameHoldHook?: () => Promise<void>;
  }
): Promise<AccountLifecycleResult> {
  const { holdUsernamesForDeletedAccount } = await import(
    "@/services/digital-business-card/username.service"
  );

  const preflight = await prisma.$transaction(async (tx) => {
    const check = await computePreflight(tx, userId);
    if (!check.exists) throw new Error("User not found");
    if (check.isLastSuperAdmin) throw new Error("Cannot delete the last super admin");
    if (!check.canPermanentlyDelete) {
      throw new Error(
        `Account cannot be permanently deleted (${check.blockingReasons.join(" ")}). Use suspend or anonymize instead.`
      );
    }

    await holdUsernamesForDeletedAccount(userId, actorId, tx);
    if (options?.afterUsernameHoldHook) {
      await options.afterUsernameHoldHook();
    }
    await tx.session.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
    return check;
  });

  await createAuditLog({
    userId: actorId,
    action: "DELETE",
    entity: "user_lifecycle",
    entityId: userId,
    details: { lifecycleAction: "PERMANENTLY_DELETED", reason },
  });

  return {
    userId,
    actionPerformed: "PERMANENTLY_DELETED",
    status: "DELETED",
    preflight,
    message: "Account permanently deleted and usernames placed on hold atomically.",
  };
}
