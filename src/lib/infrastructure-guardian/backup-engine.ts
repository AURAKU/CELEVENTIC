/**
 * Standardized backup engine (GUARDIAN-01/02/03).
 *
 * Database backups go through the SQLite backup API from a read-only source
 * connection, so committed WAL frames are included without checkpointing or
 * copying the live -wal/-shm files. Every backup records quiescence evidence,
 * integrity results, and generation stamps captured before and immediately
 * after the snapshot. Application builds get their own manifest type.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DATA_VERSION_SCOPE_NOTE } from "./generation";
import {
  MANIFEST_LABEL,
  MANIFEST_VERSION,
  assertNoSecretLikeContent,
  classifyBackupDestination,
  newBackupId,
  type ApplicationBuildManifest,
  type DatabaseBackupManifest,
  type FailureDomain,
} from "./manifest";
import { evaluateGuardedPath, permitsGuardianWrite } from "./path-safety";
import { assessQuiescence, type QuiescenceEvidence } from "./quiescence";
import {
  backupDatabase,
  captureGenerationStamp,
  criticalTableCounts,
  databaseFilePermissions,
  foreignKeyViolationCount,
  integrityCheck,
  normalizeBackupJournalMode,
  probeOpenHandles,
  sha256File,
  sqliteCliVersion,
} from "./sqlite-adapter";
import { GUARDIAN_ENGINE_NAME, GUARDIAN_ENGINE_VERSION } from "./status";

/** Tables whose row counts are recorded when present (Prisma @@map names). */
export const DEFAULT_CRITICAL_TABLES: readonly string[] = [
  "users",
  "events",
  "invitations",
  "guests",
  "tickets",
  "ticket_orders",
  "payments",
  "digital_business_cards",
  "event_wallet_accounts",
  "event_wallet_ledger_entries",
  "_prisma_migrations",
];

const ASSERTION_TEXT = /^[\x20-\x7e]{1,200}$/;

export interface DatabaseBackupOptions {
  sourcePath: string;
  destinationDir: string;
  label: string;
  writersStoppedAssertion: string | null;
  failureDomain: FailureDomain;
  criticalTables?: readonly string[];
  probe?: { attempts: number; intervalMs: number };
  now?: () => Date;
}

export interface DatabaseBackupResult {
  manifest: DatabaseBackupManifest;
  manifestPath: string;
  artifactPath: string;
}

function requireWritablePath(label: string, p: string): string {
  const evaluation = evaluateGuardedPath(p);
  if (!permitsGuardianWrite(evaluation)) {
    throw new Error(`${label} refused (${evaluation.classification}): ${evaluation.reasons.join("; ")}`);
  }
  return evaluation.realPath;
}

function writeReadOnlyJson(filePath: string, value: unknown): void {
  const serialized = `${JSON.stringify(value, null, 2)}\n`;
  assertNoSecretLikeContent(serialized);
  fs.writeFileSync(filePath, serialized, { encoding: "utf8", flag: "wx", mode: 0o440 });
}

export function createDatabaseBackup(options: DatabaseBackupOptions): DatabaseBackupResult {
  const now = options.now ?? (() => new Date());
  if (!MANIFEST_LABEL.test(options.label)) throw new Error(`invalid backup label: ${options.label}`);
  if (options.writersStoppedAssertion !== null && !ASSERTION_TEXT.test(options.writersStoppedAssertion)) {
    throw new Error("writers-stopped assertion must be 1-200 printable ASCII characters");
  }

  const sourceReal = requireWritablePath("backup source", options.sourcePath);
  const destinationReal = requireWritablePath("backup destination", options.destinationDir);
  if (!fs.existsSync(sourceReal) || !fs.statSync(sourceReal).isFile()) {
    throw new Error(`backup source is not a regular file: ${sourceReal}`);
  }
  fs.mkdirSync(destinationReal, { recursive: true, mode: 0o750 });

  const createdAt = now();
  const backupId = newBackupId("database", createdAt, crypto.randomBytes(4).toString("hex"));
  const artifactName = `${backupId}.sqlite`;
  const artifactPath = path.join(destinationReal, artifactName);
  const manifestPath = path.join(destinationReal, `${backupId}.manifest.json`);
  if (path.resolve(artifactPath) === path.resolve(sourceReal)) throw new Error("backup artifact would overwrite its source");

  const preBackup = captureGenerationStamp(sourceReal, now);
  const openHandleProbe = probeOpenHandles(sourceReal, {
    attempts: options.probe?.attempts ?? 5,
    intervalMs: options.probe?.intervalMs ?? 1000,
    now,
  });

  let snapshot: {
    postBackup: ReturnType<typeof captureGenerationStamp>;
    artifactStamp: ReturnType<typeof captureGenerationStamp>;
    integrity: string[];
    fkViolations: number;
    tables: ReturnType<typeof criticalTableCounts>;
    digest: ReturnType<typeof sha256File>;
  };
  try {
    backupDatabase(sourceReal, artifactPath);
    const postBackup = captureGenerationStamp(sourceReal, now);
    normalizeBackupJournalMode(artifactPath);
    snapshot = {
      postBackup,
      artifactStamp: captureGenerationStamp(artifactPath, now),
      integrity: integrityCheck(artifactPath),
      fkViolations: foreignKeyViolationCount(artifactPath),
      tables: criticalTableCounts(artifactPath, options.criticalTables ?? DEFAULT_CRITICAL_TABLES),
      digest: sha256File(artifactPath),
    };
    fs.chmodSync(artifactPath, 0o440);
  } catch (error) {
    for (const leftover of [artifactPath, `${artifactPath}-wal`, `${artifactPath}-shm`, `${artifactPath}-journal`]) {
      fs.rmSync(leftover, { force: true });
    }
    throw error;
  }
  const { postBackup, artifactStamp, integrity, fkViolations, tables, digest } = snapshot;

  const evidence: QuiescenceEvidence = {
    writersStoppedAssertion: options.writersStoppedAssertion,
    openHandleProbe,
    filePermissions: databaseFilePermissions(sourceReal),
    preBackupContentSha3: preBackup.contentSha3_256,
    postBackupContentSha3: postBackup.contentSha3_256,
    artifactContentSha3: artifactStamp.contentSha3_256,
  };
  const quiescence = assessQuiescence(evidence);
  const destination = classifyBackupDestination({
    artifactType: "database",
    failureDomain: options.failureDomain,
    encryptedClientSide: false,
    restoreVerifiedFromDestination: false,
  });
  const integrityOk = integrity.length === 1 && integrity[0] === "ok";

  const notes = [DATA_VERSION_SCOPE_NOTE, ...destination.reasons];
  if (!quiescence.quiesced) notes.push(...quiescence.reasons);

  const manifest: DatabaseBackupManifest = {
    manifestVersion: MANIFEST_VERSION,
    engine: { name: GUARDIAN_ENGINE_NAME, version: GUARDIAN_ENGINE_VERSION, sqliteCliVersion: sqliteCliVersion() },
    backupId,
    createdAt: createdAt.toISOString(),
    artifactType: "database",
    source: {
      kind: "sqlite-file",
      label: options.label,
      realPath: sourceReal,
      fileName: path.basename(sourceReal),
      hostname: os.hostname(),
    },
    artifact: { fileName: artifactName, sha256: digest.sha256, bytes: digest.bytes, journalMode: "delete" },
    quiescence: { ...quiescence, evidence },
    verification: {
      integrityCheck: integrity,
      integrityOk,
      foreignKeyViolationCount: fkViolations,
      foreignKeyOk: fkViolations === 0,
      criticalTableCounts: tables.counts,
      criticalTablesAbsent: tables.absent,
    },
    generation: { preBackup, postBackup, artifact: artifactStamp },
    destination,
    notes,
  };
  writeReadOnlyJson(manifestPath, manifest);
  return { manifest, manifestPath, artifactPath };
}

export interface BuildBackupOptions {
  /** The copied build directory inside the backup folder. */
  backupDir: string;
  /** The build directory it was copied from (identity only). */
  sourceDir: string;
  label: string;
  failureDomain: FailureDomain;
  now?: () => Date;
}

interface TreeDigest {
  fileCount: number;
  totalBytes: number;
  treeSha256: string;
}

function digestTree(root: string): TreeDigest {
  const entries: string[] = [];
  let fileCount = 0;
  let totalBytes = 0;
  const walk = (dir: string) => {
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name);
      const rel = path.relative(root, full);
      const stats = fs.lstatSync(full);
      if (stats.isSymbolicLink()) {
        entries.push(`link\u0000${rel}\u0000${fs.readlinkSync(full)}`);
      } else if (stats.isDirectory()) {
        entries.push(`dir\u0000${rel}`);
        walk(full);
      } else if (stats.isFile()) {
        const { sha256, bytes } = sha256File(full);
        entries.push(`file\u0000${rel}\u0000${sha256}`);
        fileCount += 1;
        totalBytes += bytes;
      }
    }
  };
  walk(root);
  return {
    fileCount,
    totalBytes,
    treeSha256: crypto.createHash("sha256").update(entries.join("\n")).digest("hex"),
  };
}

function readOptional(filePath: string): string | null {
  try {
    return fs.readFileSync(filePath, "utf8").trim() || null;
  } catch {
    return null;
  }
}

export function createApplicationBuildManifest(options: BuildBackupOptions): {
  manifest: ApplicationBuildManifest;
  manifestPath: string;
} {
  const now = options.now ?? (() => new Date());
  if (!MANIFEST_LABEL.test(options.label)) throw new Error(`invalid backup label: ${options.label}`);
  const backupReal = requireWritablePath("build backup", options.backupDir);
  if (!fs.existsSync(backupReal) || !fs.statSync(backupReal).isDirectory()) {
    throw new Error(`build backup directory does not exist: ${backupReal}`);
  }
  const createdAt = now();
  const backupId = newBackupId("application_build", createdAt, crypto.randomBytes(4).toString("hex"));
  const manifestPath = `${backupReal}.manifest.json`;

  let buildCommit: string | null = null;
  const meta = readOptional(path.join(backupReal, "celeventic-build-meta.json"));
  if (meta) {
    try {
      const parsed = JSON.parse(meta) as { commit?: unknown };
      buildCommit = typeof parsed.commit === "string" && /^[0-9a-f]{7,40}$/.test(parsed.commit) ? parsed.commit : null;
    } catch {
      buildCommit = null;
    }
  }
  const tree = digestTree(backupReal);
  const manifest: ApplicationBuildManifest = {
    manifestVersion: MANIFEST_VERSION,
    engine: { name: GUARDIAN_ENGINE_NAME, version: GUARDIAN_ENGINE_VERSION },
    backupId,
    createdAt: createdAt.toISOString(),
    artifactType: "application_build",
    source: {
      kind: "next-build-directory",
      label: options.label,
      realPath: path.resolve(options.sourceDir),
      hostname: os.hostname(),
      buildId: readOptional(path.join(backupReal, "BUILD_ID")),
      buildCommit,
    },
    artifact: { directoryName: path.basename(backupReal), ...tree },
    destination: classifyBackupDestination({
      artifactType: "application_build",
      failureDomain: options.failureDomain,
      encryptedClientSide: false,
      restoreVerifiedFromDestination: false,
    }),
    notes: [
      "application_build artifact: enables application rollback only; it contains no database state and is not disaster-recovery protection",
    ],
  };
  writeReadOnlyJson(manifestPath, manifest);
  return { manifest, manifestPath };
}
