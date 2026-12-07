/**
 * Recovery execution (GUARDIAN-04/05/08).
 *
 * Gathers evidence, asks the pure decision module, and only then acts. The
 * single destructive action available here — restoring a verified backup over
 * a database — happens only when decideDatabaseRestore returns RESTORE, and it
 * goes through the SQLite backup API (`.restore`), never a file copy.
 *
 * The restore drill writes to a brand-new file in a temporary directory and
 * proves the backup artifact and the original source were not modified.
 */
import fs from "node:fs";
import path from "node:path";
import type { SqliteGenerationStamp } from "./generation";
import {
  validateDatabaseBackupManifest,
  verifyDatabaseBackup,
  type BackupVerification,
  type DatabaseBackupManifest,
  type ObservedDatabaseArtifact,
} from "./manifest";
import { evaluateGuardedPath, resolveRealPathForGuard } from "./path-safety";
import {
  decideDatabaseRestore,
  type DatabaseRestoreDecision,
  type RestoreOverrides,
} from "./restore-policy";
import {
  captureGenerationStamp,
  foreignKeyViolationCount,
  integrityCheck,
  probeOpenHandles,
  restoreDatabase,
  sha256File,
} from "./sqlite-adapter";
import type { GuardianCallerContext } from "./status";

export interface LoadedBackup {
  manifest: DatabaseBackupManifest | null;
  artifactPath: string | null;
  verification: BackupVerification;
}

export function inspectArtifact(artifactPath: string): ObservedDatabaseArtifact | null {
  try {
    const digest = sha256File(artifactPath);
    return {
      sha256: digest.sha256,
      bytes: digest.bytes,
      integrityCheck: integrityCheck(artifactPath),
      foreignKeyViolationCount: foreignKeyViolationCount(artifactPath),
      contentSha3_256: captureGenerationStamp(artifactPath).contentSha3_256,
    };
  } catch {
    return null;
  }
}

export function loadAndVerifyBackup(manifestPath: string): LoadedBackup {
  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(manifestPath, "utf8"));
  } catch (error) {
    return {
      manifest: null,
      artifactPath: null,
      verification: { ok: false, failures: [`manifest unreadable: ${(error as Error).message}`], manifest: null },
    };
  }
  const shape = validateDatabaseBackupManifest(raw);
  if (!shape.ok) {
    return { manifest: null, artifactPath: null, verification: verifyDatabaseBackup(raw, null) };
  }
  const artifactPath = path.join(path.dirname(manifestPath), shape.manifest.artifact.fileName);
  const observed = fs.existsSync(artifactPath) ? inspectArtifact(artifactPath) : null;
  const verification = verifyDatabaseBackup(raw, observed);
  return { manifest: verification.manifest, artifactPath, verification };
}

export interface DatabaseRecoveryOptions {
  callerContext: GuardianCallerContext;
  rehearsalRoot: string | null;
  liveDbPath: string;
  manifestPath: string | null;
  overrides: RestoreOverrides;
  execute: boolean;
  probe?: { attempts: number; intervalMs: number };
}

export interface DatabaseRecoveryOutcome {
  decision: DatabaseRestoreDecision;
  executed: boolean;
  postRestoreContentMatchesBackup: boolean | null;
  errors: string[];
}

export function runDatabaseRecovery(options: DatabaseRecoveryOptions): DatabaseRecoveryOutcome {
  const target = evaluateGuardedPath(options.liveDbPath);
  const rehearsalRootRealPath = options.rehearsalRoot ? resolveRealPathForGuard(options.rehearsalRoot) : null;
  const loaded = options.manifestPath ? loadAndVerifyBackup(options.manifestPath) : null;

  let liveGeneration: SqliteGenerationStamp | null = null;
  const errors: string[] = [];
  try {
    liveGeneration = fs.existsSync(target.realPath) ? captureGenerationStamp(target.realPath) : null;
  } catch (error) {
    errors.push(`live generation capture failed: ${(error as Error).message}`);
  }

  let decision = decideDatabaseRestore({
    callerContext: options.callerContext,
    target,
    rehearsalRootRealPath,
    manifest: loaded?.manifest ?? null,
    backupVerification: loaded?.verification ?? null,
    liveGeneration,
    overrides: options.overrides,
  });

  if (decision.action !== "RESTORE" || !options.execute || !loaded?.artifactPath || !loaded.manifest) {
    return { decision, executed: false, postRestoreContentMatchesBackup: null, errors };
  }

  const recheck = probeOpenHandles(target.realPath, {
    attempts: options.probe?.attempts ?? 3,
    intervalMs: options.probe?.intervalMs ?? 500,
  });
  if (recheck.method === "unavailable" || recheck.error || recheck.holderPids.length > 0) {
    decision = {
      action: "REFUSE",
      code: "NOT_QUIESCED",
      reasons: [
        "a writer may have reappeared immediately before the restore (open-handle re-check did not come back clean)",
        recheck.error ?? `holders: ${recheck.holderPids.join(", ") || "probe unavailable"}`,
        "the live database is left exactly as it is; no backup is copied over it",
      ],
    };
    return { decision, executed: false, postRestoreContentMatchesBackup: null, errors };
  }

  try {
    restoreDatabase(target.realPath, loaded.artifactPath, { allowCreate: false });
  } catch (error) {
    errors.push(`restore failed: ${(error as Error).message}`);
    return { decision, executed: false, postRestoreContentMatchesBackup: null, errors };
  }
  let matches: boolean | null = null;
  try {
    matches = captureGenerationStamp(target.realPath).contentSha3_256 === loaded.manifest.generation.artifact.contentSha3_256;
  } catch (error) {
    errors.push(`post-restore verification failed: ${(error as Error).message}`);
  }
  return { decision, executed: true, postRestoreContentMatchesBackup: matches, errors };
}

export function liveIntegrityOk(dbPath: string): boolean | null {
  try {
    const result = integrityCheck(dbPath);
    return result.length === 1 && result[0] === "ok";
  } catch {
    return null;
  }
}

export interface RestoreDrillCheck {
  name: string;
  passed: boolean;
  detail: string;
}

export interface RestoreDrillReport {
  drill: "LOCAL_RESTORE_DRILL";
  status: "PASS" | "FAIL";
  backupId: string | null;
  restoredPath: string | null;
  checks: RestoreDrillCheck[];
  applicationRestorationDemonstrated: false;
  productionDisasterRecoveryRehearsal: false;
  independentOffsiteCopy: false;
  evidenceGaps: string[];
}

const DRILL_EVIDENCE_GAPS = [
  "full application restoration (code, build, media, configuration, DNS/TLS) is NOT demonstrated by this drill",
  "this is a local drill on disposable files, not a production disaster-recovery rehearsal",
  "the backup is a same-server local copy; independent offsite recovery is not demonstrated",
];

export function runRestoreDrill(options: { manifestPath: string; workDir: string; sourceDbPath?: string | null }): RestoreDrillReport {
  const checks: RestoreDrillCheck[] = [];
  const record = (name: string, passed: boolean, detail: string) => checks.push({ name, passed, detail });
  const finish = (backupId: string | null, restoredPath: string | null): RestoreDrillReport => ({
    drill: "LOCAL_RESTORE_DRILL",
    status: checks.length > 0 && checks.every((c) => c.passed) ? "PASS" : "FAIL",
    backupId,
    restoredPath,
    checks,
    applicationRestorationDemonstrated: false,
    productionDisasterRecoveryRehearsal: false,
    independentOffsiteCopy: false,
    evidenceGaps: DRILL_EVIDENCE_GAPS,
  });

  const work = evaluateGuardedPath(options.workDir);
  record(
    "drill destination is disposable",
    work.classification === "TEMP_REHEARSAL",
    `${work.realPath} classified ${work.classification}`
  );
  if (work.classification !== "TEMP_REHEARSAL") return finish(null, null);

  const loaded = loadAndVerifyBackup(options.manifestPath);
  record("backup verifies against its manifest", loaded.verification.ok, loaded.verification.failures.join("; ") || "sha256, size, integrity, foreign keys, content hash all match");
  if (!loaded.verification.ok || !loaded.manifest || !loaded.artifactPath) return finish(null, null);
  const manifest = loaded.manifest;

  fs.mkdirSync(work.realPath, { recursive: true });
  const restoredPath = path.join(work.realPath, `restore-drill-${manifest.backupId}.sqlite`);
  if (fs.existsSync(restoredPath)) {
    record("restore destination is new", false, `${restoredPath} already exists; drills never overwrite`);
    return finish(manifest.backupId, null);
  }
  const forbidden = [loaded.artifactPath, manifest.source.realPath, options.sourceDbPath ?? null]
    .filter((p): p is string => typeof p === "string")
    .map((p) => path.resolve(p));
  if (forbidden.includes(path.resolve(restoredPath))) {
    record("restore destination is new", false, "drill destination collides with the backup or its source");
    return finish(manifest.backupId, null);
  }
  record("restore destination is new", true, restoredPath);

  const artifactBefore = sha256File(loaded.artifactPath).sha256;
  const sourceBefore =
    options.sourceDbPath && fs.existsSync(options.sourceDbPath) ? sha256File(options.sourceDbPath).sha256 : null;

  try {
    restoreDatabase(restoredPath, loaded.artifactPath, { allowCreate: true });
    record("restore into disposable database", true, "sqlite3 .restore completed");
  } catch (error) {
    record("restore into disposable database", false, (error as Error).message);
    return finish(manifest.backupId, restoredPath);
  }

  const integrity = integrityCheck(restoredPath);
  record("restored integrity_check", integrity.length === 1 && integrity[0] === "ok", integrity.slice(0, 3).join("; "));
  const fk = foreignKeyViolationCount(restoredPath);
  record("restored foreign_key_check", fk === 0, `${fk} violation(s)`);
  const restoredStamp = captureGenerationStamp(restoredPath);
  record(
    "restored content matches backup",
    restoredStamp.contentSha3_256 === manifest.generation.artifact.contentSha3_256 &&
      restoredStamp.schemaVersion === manifest.generation.artifact.schemaVersion,
    `content ${restoredStamp.contentSha3_256.slice(0, 16)}…, schema_version ${restoredStamp.schemaVersion}`
  );
  const artifactAfter = sha256File(loaded.artifactPath).sha256;
  record("backup artifact bytes unchanged", artifactAfter === artifactBefore, artifactAfter);
  if (options.sourceDbPath) {
    const sourceAfter = fs.existsSync(options.sourceDbPath) ? sha256File(options.sourceDbPath).sha256 : null;
    record("source database bytes unchanged", sourceBefore !== null && sourceAfter === sourceBefore, String(sourceAfter));
  }
  return finish(manifest.backupId, restoredPath);
}
