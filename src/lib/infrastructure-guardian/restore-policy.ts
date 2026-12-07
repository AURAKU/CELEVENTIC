/**
 * Failure-recovery decisions for deployments (GUARDIAN-04).
 *
 * The default answer to "copy the pre-deploy database back over the live one"
 * is NO. The previous deploy scripts did exactly that with `cp -a`, which
 * silently discarded every transaction committed after the backup, could undo
 * applied migrations, and ignored the -wal/-shm files.
 *
 * A database restore is permitted in only two situations, and both require a
 * local rehearsal target inside a temporary rehearsal root:
 *   A. VERIFIED_UNCHANGED_REHEARSAL — the manifest proves the backup was
 *      quiesced AND the live database has not diverged since (logical content
 *      hash, schema/user version, data_version) AND the caller is a local
 *      rehearsal. Restoring then discards nothing.
 *   B. EXPLICIT_DESTRUCTIVE_OVERRIDE_REHEARSAL — the destructive override AND
 *      the separate transaction-loss acknowledgement are both set to their
 *      exact values. This exists to rehearse the destructive path. It is
 *      forbidden in real production, and this implementation does not arm it
 *      there: production or unclassified targets are refused before overrides
 *      are even considered.
 * A backup that fails verification is never restored, with or without override.
 *
 * Application rollback (.next) and database rollback are independent decisions.
 */
import { compareGenerationStamps, type SqliteGenerationStamp } from "./generation";
import type { BackupVerification, DatabaseBackupManifest } from "./manifest";
import { isStrictlyWithin, type GuardedPathEvaluation } from "./path-safety";
import type { GuardianCallerContext } from "./status";

export const DESTRUCTIVE_RESTORE_OVERRIDE_ENV = "CELEVENTIC_GUARDIAN_DESTRUCTIVE_DB_RESTORE";
export const DESTRUCTIVE_RESTORE_OVERRIDE_VALUE = "OVERWRITE_LIVE_DATABASE_FROM_BACKUP";
export const TRANSACTION_LOSS_ACK_ENV = "CELEVENTIC_GUARDIAN_ACK_TRANSACTION_LOSS";
export const TRANSACTION_LOSS_ACK_VALUE = "I_ACCEPT_LOSS_OF_TRANSACTIONS_COMMITTED_AFTER_THE_BACKUP";

export interface RestoreOverrides {
  destructiveOverride: boolean;
  transactionLossAcknowledged: boolean;
}

export const NO_RESTORE_OVERRIDES: RestoreOverrides = {
  destructiveOverride: false,
  transactionLossAcknowledged: false,
};

/** Exact-value match only; "1", "true", or a partial phrase arms nothing. */
export function readRestoreOverrides(env: Record<string, string | undefined>): RestoreOverrides {
  return {
    destructiveOverride: env[DESTRUCTIVE_RESTORE_OVERRIDE_ENV] === DESTRUCTIVE_RESTORE_OVERRIDE_VALUE,
    transactionLossAcknowledged: env[TRANSACTION_LOSS_ACK_ENV] === TRANSACTION_LOSS_ACK_VALUE,
  };
}

export type DatabaseRestoreRefusalCode =
  | "NOT_LOCAL_REHEARSAL"
  | "TARGET_NOT_REHEARSAL_PATH"
  | "TARGET_OUTSIDE_REHEARSAL_ROOT"
  | "MANIFEST_MISSING"
  | "BACKUP_VERIFICATION_FAILED"
  | "BACKUP_SOURCE_MISMATCH"
  | "INCOMPLETE_OVERRIDE"
  | "NOT_QUIESCED"
  | "LIVE_GENERATION_UNKNOWN"
  | "LIVE_DIVERGED";

export type DatabaseRestoreMode = "VERIFIED_UNCHANGED_REHEARSAL" | "EXPLICIT_DESTRUCTIVE_OVERRIDE_REHEARSAL";

export type DatabaseRestoreDecision =
  | { action: "RESTORE"; mode: DatabaseRestoreMode; reasons: string[]; warnings: string[] }
  | { action: "REFUSE"; code: DatabaseRestoreRefusalCode; reasons: string[] };

export interface DatabaseRestoreDecisionInput {
  callerContext: GuardianCallerContext;
  target: GuardedPathEvaluation | null;
  rehearsalRootRealPath: string | null;
  manifest: DatabaseBackupManifest | null;
  backupVerification: BackupVerification | null;
  liveGeneration: SqliteGenerationStamp | null;
  overrides: RestoreOverrides;
}

function refuse(code: DatabaseRestoreRefusalCode, ...reasons: string[]): DatabaseRestoreDecision {
  return {
    action: "REFUSE",
    code,
    reasons: [...reasons, "the live database is left exactly as it is; no backup is copied over it"],
  };
}

export function decideDatabaseRestore(input: DatabaseRestoreDecisionInput): DatabaseRestoreDecision {
  if (input.callerContext !== "local-rehearsal") {
    return refuse(
      "NOT_LOCAL_REHEARSAL",
      `caller context is "${input.callerContext}"; automatic restore of an older database over a live database is refused by default`
    );
  }

  const target = input.target;
  if (!target || target.classification !== "TEMP_REHEARSAL") {
    return refuse(
      "TARGET_NOT_REHEARSAL_PATH",
      `restore target is ${target ? target.classification : "unclassified"}; only temporary rehearsal databases may ever be overwritten`,
      ...(target ? target.reasons : [])
    );
  }
  if (!input.rehearsalRootRealPath || !isStrictlyWithin(target.realPath, input.rehearsalRootRealPath)) {
    return refuse(
      "TARGET_OUTSIDE_REHEARSAL_ROOT",
      `restore target ${target.realPath} is not inside the declared rehearsal root ${String(input.rehearsalRootRealPath)}`
    );
  }

  const manifest = input.manifest;
  if (!manifest) return refuse("MANIFEST_MISSING", "no verified database backup manifest is available");

  const verification = input.backupVerification;
  if (!verification || !verification.ok) {
    return refuse(
      "BACKUP_VERIFICATION_FAILED",
      "the backup failed verification; a corrupt, tampered, or incomplete backup is never restored (no override applies)",
      ...(verification ? verification.failures : ["verification did not run"])
    );
  }
  if (manifest.source.realPath !== target.realPath) {
    return refuse(
      "BACKUP_SOURCE_MISMATCH",
      `backup ${manifest.backupId} was taken from ${manifest.source.realPath}, not from the restore target ${target.realPath}`
    );
  }

  const { destructiveOverride, transactionLossAcknowledged } = input.overrides;
  if (destructiveOverride !== transactionLossAcknowledged) {
    return refuse(
      "INCOMPLETE_OVERRIDE",
      "only one of the destructive override and the transaction-loss acknowledgement is set; both are required, so nothing is armed"
    );
  }
  if (destructiveOverride && transactionLossAcknowledged) {
    const comparison = compareGenerationStamps(manifest.generation.postBackup, input.liveGeneration);
    return {
      action: "RESTORE",
      mode: "EXPLICIT_DESTRUCTIVE_OVERRIDE_REHEARSAL",
      reasons: [
        "destructive override and transaction-loss acknowledgement are both set for a temporary rehearsal database",
      ],
      warnings: [
        `every transaction committed after backup ${manifest.backupId} (${manifest.createdAt}) will be discarded`,
        `backup quiesced: ${manifest.quiescence.quiesced}; live generation verdict: ${comparison.verdict}`,
        "this override is forbidden in real production and is not armed there by this implementation",
      ],
    };
  }

  if (!manifest.quiescence.quiesced) {
    return refuse(
      "NOT_QUIESCED",
      "the backup was not taken with writes quiesced; transactions may have landed after the snapshot started, so automatic rollback is refused even though checksums match",
      ...manifest.quiescence.reasons
    );
  }

  const comparison = compareGenerationStamps(manifest.generation.postBackup, input.liveGeneration);
  if (comparison.verdict === "UNKNOWN") {
    return refuse(
      "LIVE_GENERATION_UNKNOWN",
      "the live database generation could not be established, so divergence cannot be ruled out",
      ...comparison.reasons
    );
  }
  if (comparison.verdict === "DIVERGED") {
    return refuse(
      "LIVE_DIVERGED",
      "the live database changed after the backup; restoring would discard those changes",
      ...comparison.reasons,
      ...comparison.observations
    );
  }
  return {
    action: "RESTORE",
    mode: "VERIFIED_UNCHANGED_REHEARSAL",
    reasons: [
      "local rehearsal, quiesced verified backup, live database unchanged since the backup",
      ...comparison.proofs,
    ],
    warnings: comparison.observations,
  };
}

export type ApplicationRollbackAction =
  | "NO_ACTION"
  | "KEEP_CURRENT_BUILD"
  | "RESTORE_PREVIOUS_BUILD"
  | "MANUAL_INTERVENTION_REQUIRED";

export interface ApplicationRollbackInput {
  buildReplacedByThisDeploy: boolean;
  previousBuildBackupPresent: boolean;
  currentBuildMatchesTargetCommit: boolean;
}

export interface ApplicationRollbackDecision {
  action: ApplicationRollbackAction;
  reasons: string[];
}

export function decideApplicationRollback(input: ApplicationRollbackInput): ApplicationRollbackDecision {
  if (!input.buildReplacedByThisDeploy) {
    return { action: "NO_ACTION", reasons: ["the live application build was not replaced by this deploy"] };
  }
  if (input.currentBuildMatchesTargetCommit) {
    return {
      action: "KEEP_CURRENT_BUILD",
      reasons: ["the swapped-in build matches the target commit; a slow start is not a reason to discard a good build"],
    };
  }
  if (input.previousBuildBackupPresent) {
    return {
      action: "RESTORE_PREVIOUS_BUILD",
      reasons: ["restore the previous application build; this does not roll the database back"],
    };
  }
  return {
    action: "MANUAL_INTERVENTION_REQUIRED",
    reasons: ["the build was replaced and no previous build backup exists"],
  };
}

export type ProcessRecoveryAction = "NO_ACTION" | "RESTART_APP_ONLY" | "KEEP_STOPPED_FOR_OPERATOR";

export interface ProcessRecoveryInput {
  appStoppedByThisDeploy: boolean;
  liveDatabaseIntegrityOk: boolean | null;
  application: ApplicationRollbackDecision;
}

export interface ProcessRecoveryDecision {
  action: ProcessRecoveryAction;
  reasons: string[];
}

export function decideProcessRecovery(input: ProcessRecoveryInput): ProcessRecoveryDecision {
  if (!input.appStoppedByThisDeploy) {
    return { action: "NO_ACTION", reasons: ["the application process was not stopped by this deploy"] };
  }
  if (input.liveDatabaseIntegrityOk === null) {
    return {
      action: "KEEP_STOPPED_FOR_OPERATOR",
      reasons: ["live database integrity could not be checked after the failure; restarting could compound damage"],
    };
  }
  if (!input.liveDatabaseIntegrityOk) {
    return {
      action: "KEEP_STOPPED_FOR_OPERATOR",
      reasons: ["live database failed integrity_check after the failure; restart refused pending operator recovery"],
    };
  }
  if (input.application.action === "MANUAL_INTERVENTION_REQUIRED") {
    return {
      action: "KEEP_STOPPED_FOR_OPERATOR",
      reasons: ["no runnable application build is available"],
    };
  }
  return {
    action: "RESTART_APP_ONLY",
    reasons: [
      "restart only the named application process (never `pm2 restart all`)",
      "the database is kept at its post-failure state; the running build must tolerate the forward schema",
    ],
  };
}

export interface FailureRecoveryPlan {
  database: DatabaseRestoreDecision;
  application: ApplicationRollbackDecision;
  process: ProcessRecoveryDecision;
}

export interface FailureRecoveryInput {
  database: DatabaseRestoreDecisionInput | null;
  application: ApplicationRollbackInput;
  appStoppedByThisDeploy: boolean;
  /** Integrity of the live database AFTER any permitted restore. */
  liveDatabaseIntegrityOk: boolean | null;
}

export function planFailureRecovery(input: FailureRecoveryInput): FailureRecoveryPlan {
  const database: DatabaseRestoreDecision = input.database
    ? decideDatabaseRestore(input.database)
    : refuse("MANIFEST_MISSING", "no database backup was taken before the failure, so the database was not modified by this deploy's guarded steps");
  const application = decideApplicationRollback(input.application);
  const process = decideProcessRecovery({
    appStoppedByThisDeploy: input.appStoppedByThisDeploy,
    liveDatabaseIntegrityOk: input.liveDatabaseIntegrityOk,
    application,
  });
  return { database, application, process };
}
