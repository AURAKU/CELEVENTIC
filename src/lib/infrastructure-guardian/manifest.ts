/**
 * Backup manifests, destination classification, and fail-closed verification.
 *
 * Two artifact types exist and are never interchangeable:
 *   - "database"          — a SQLite backup taken through the SQLite backup API.
 *   - "application_build" — a copy of a Next.js build directory. It lets an
 *                           application roll back; it is NOT a database backup and
 *                           never counts as disaster-recovery protection.
 *
 * A copy on the same server (or any unverified location) is a LOCAL_COPY.
 * Independent disaster-recovery credit requires an independent provider,
 * client-side encryption, and a restore verified from that destination.
 */
import { isGenerationStamp, type SqliteGenerationStamp } from "./generation";
import type { QuiescenceAssessment, QuiescenceEvidence } from "./quiescence";

export const MANIFEST_VERSION = 1;

export type ArtifactType = "database" | "application_build";

export type FailureDomain =
  | "SAME_SERVER"
  | "SAME_PROVIDER_SEPARATE_HOST"
  | "INDEPENDENT_PROVIDER"
  | "UNKNOWN";

export type ProtectionClass =
  | "LOCAL_COPY"
  | "SECONDARY_COPY_SAME_PROVIDER"
  | "OFFSITE_INDEPENDENT_COPY"
  | "APPLICATION_ARTIFACT";

export interface DestinationClassification {
  failureDomain: FailureDomain;
  protectionClass: ProtectionClass;
  independentDisasterRecovery: boolean;
  reasons: string[];
}

export interface DestinationClassificationInput {
  artifactType: ArtifactType;
  failureDomain: FailureDomain;
  encryptedClientSide: boolean;
  restoreVerifiedFromDestination: boolean;
}

export function classifyBackupDestination(input: DestinationClassificationInput): DestinationClassification {
  if (input.artifactType === "application_build") {
    return {
      failureDomain: input.failureDomain,
      protectionClass: "APPLICATION_ARTIFACT",
      independentDisasterRecovery: false,
      reasons: ["an application build backup is not a database backup and never counts as disaster-recovery protection"],
    };
  }
  switch (input.failureDomain) {
    case "SAME_SERVER":
      return {
        failureDomain: "SAME_SERVER",
        protectionClass: "LOCAL_COPY",
        independentDisasterRecovery: false,
        reasons: ["the copy shares the server's failure domain (disk, host, account); it is a local copy, not independent disaster recovery"],
      };
    case "UNKNOWN":
      return {
        failureDomain: "UNKNOWN",
        protectionClass: "LOCAL_COPY",
        independentDisasterRecovery: false,
        reasons: ["an unverified destination is treated as the same failure domain"],
      };
    case "SAME_PROVIDER_SEPARATE_HOST":
      return {
        failureDomain: "SAME_PROVIDER_SEPARATE_HOST",
        protectionClass: "SECONDARY_COPY_SAME_PROVIDER",
        independentDisasterRecovery: false,
        reasons: ["a separate host at the same provider still shares the provider account and billing failure domain"],
      };
    case "INDEPENDENT_PROVIDER": {
      const reasons: string[] = [];
      if (!input.encryptedClientSide) reasons.push("not encrypted client-side before leaving the server");
      if (!input.restoreVerifiedFromDestination) reasons.push("no restore has been verified from this destination");
      if (reasons.length > 0) {
        return {
          failureDomain: "INDEPENDENT_PROVIDER",
          protectionClass: "LOCAL_COPY",
          independentDisasterRecovery: false,
          reasons: reasons.map((r) => `independent provider copy not credited: ${r}`),
        };
      }
      return {
        failureDomain: "INDEPENDENT_PROVIDER",
        protectionClass: "OFFSITE_INDEPENDENT_COPY",
        independentDisasterRecovery: true,
        reasons: ["independent provider, client-side encrypted, restore verified from destination"],
      };
    }
  }
}

export interface ManifestEngine {
  name: string;
  version: string;
  sqliteCliVersion: string;
}

export interface DatabaseBackupManifest {
  manifestVersion: typeof MANIFEST_VERSION;
  engine: ManifestEngine;
  backupId: string;
  createdAt: string;
  artifactType: "database";
  source: {
    kind: "sqlite-file";
    label: string;
    realPath: string;
    fileName: string;
    hostname: string;
  };
  artifact: {
    fileName: string;
    sha256: string;
    bytes: number;
    journalMode: "delete";
  };
  quiescence: QuiescenceAssessment & { evidence: QuiescenceEvidence };
  verification: {
    integrityCheck: string[];
    integrityOk: boolean;
    foreignKeyViolationCount: number;
    foreignKeyOk: boolean;
    criticalTableCounts: Record<string, number>;
    criticalTablesAbsent: string[];
  };
  generation: {
    preBackup: SqliteGenerationStamp;
    postBackup: SqliteGenerationStamp;
    artifact: SqliteGenerationStamp;
  };
  destination: DestinationClassification;
  notes: string[];
}

export interface ApplicationBuildManifest {
  manifestVersion: typeof MANIFEST_VERSION;
  engine: Omit<ManifestEngine, "sqliteCliVersion">;
  backupId: string;
  createdAt: string;
  artifactType: "application_build";
  source: {
    kind: "next-build-directory";
    label: string;
    realPath: string;
    hostname: string;
    buildId: string | null;
    buildCommit: string | null;
  };
  artifact: {
    directoryName: string;
    fileCount: number;
    totalBytes: number;
    treeSha256: string;
  };
  destination: DestinationClassification;
  notes: string[];
}

const SHA256_HEX = /^[0-9a-f]{64}$/;
const BACKUP_ID = /^(database|application_build)-\d{8}T\d{6}Z-[0-9a-f]{8}$/;
export const MANIFEST_LABEL = /^[A-Za-z0-9._ -]{1,64}$/;

export function newBackupId(artifactType: ArtifactType, at: Date, randomHex8: string): string {
  if (!/^[0-9a-f]{8}$/.test(randomHex8)) throw new Error("backup id entropy must be 8 lowercase hex characters");
  const stamp = at.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  return `${artifactType}-${stamp}-${randomHex8}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((v) => typeof v === "string");
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isDestination(value: unknown): value is DestinationClassification {
  return (
    isRecord(value) &&
    typeof value.failureDomain === "string" &&
    typeof value.protectionClass === "string" &&
    typeof value.independentDisasterRecovery === "boolean" &&
    isStringArray(value.reasons)
  );
}

function isQuiescenceEvidence(value: unknown): value is QuiescenceEvidence {
  if (!isRecord(value)) return false;
  const probe = value.openHandleProbe;
  const probeOk =
    probe === null ||
    (isRecord(probe) &&
      typeof probe.method === "string" &&
      isNonNegativeInteger(probe.attempts) &&
      isStringArray(probe.checkedPaths) &&
      Array.isArray(probe.holderPids) &&
      probe.holderPids.every((pid) => isNonNegativeInteger(pid)) &&
      typeof probe.probedAt === "string" &&
      (probe.probeUid === null || isNonNegativeInteger(probe.probeUid)) &&
      isNullableString(probe.error));
  const perms = value.filePermissions;
  const permsOk =
    perms === null || (isRecord(perms) && isNonNegativeInteger(perms.ownerUid) && isNonNegativeInteger(perms.mode));
  return (
    isNullableString(value.writersStoppedAssertion) &&
    probeOk &&
    permsOk &&
    isNullableString(value.preBackupContentSha3) &&
    isNullableString(value.postBackupContentSha3) &&
    isNullableString(value.artifactContentSha3)
  );
}

export type ManifestValidation<T> = { ok: true; manifest: T } | { ok: false; errors: string[] };

/** Structural validation. Any missing or mistyped field makes the manifest incomplete. */
export function validateDatabaseBackupManifest(value: unknown): ManifestValidation<DatabaseBackupManifest> {
  const errors: string[] = [];
  const need = (condition: boolean, message: string) => {
    if (!condition) errors.push(message);
  };
  if (!isRecord(value)) return { ok: false, errors: ["manifest is not a JSON object"] };

  need(value.manifestVersion === MANIFEST_VERSION, `manifestVersion must be ${MANIFEST_VERSION}`);
  const engine = value.engine;
  need(
    isRecord(engine) &&
      typeof engine.name === "string" &&
      typeof engine.version === "string" &&
      typeof engine.sqliteCliVersion === "string" &&
      engine.sqliteCliVersion.length > 0,
    "engine name/version/sqliteCliVersion missing"
  );
  need(typeof value.backupId === "string" && BACKUP_ID.test(value.backupId), "backupId missing or malformed");
  need(typeof value.createdAt === "string" && !Number.isNaN(Date.parse(value.createdAt)), "createdAt missing or invalid");
  need(value.artifactType === "database", "artifactType must be database");

  const source = value.source;
  need(
    isRecord(source) &&
      source.kind === "sqlite-file" &&
      typeof source.label === "string" &&
      MANIFEST_LABEL.test(source.label) &&
      typeof source.realPath === "string" &&
      source.realPath.startsWith("/") &&
      typeof source.fileName === "string" &&
      typeof source.hostname === "string",
    "source identity incomplete"
  );

  const artifact = value.artifact;
  need(
    isRecord(artifact) &&
      typeof artifact.fileName === "string" &&
      artifact.fileName.length > 0 &&
      !artifact.fileName.includes("/") &&
      typeof artifact.sha256 === "string" &&
      SHA256_HEX.test(artifact.sha256) &&
      isNonNegativeInteger(artifact.bytes) &&
      artifact.bytes > 0 &&
      artifact.journalMode === "delete",
    "artifact sha256/bytes/fileName/journalMode incomplete"
  );

  const quiescence = value.quiescence;
  need(
    isRecord(quiescence) &&
      typeof quiescence.quiesced === "boolean" &&
      isStringArray(quiescence.reasons) &&
      quiescence.reasons.length > 0 &&
      isQuiescenceEvidence(quiescence.evidence),
    "quiescence flag, reasons, or evidence incomplete"
  );

  const verification = value.verification;
  need(
    isRecord(verification) &&
      isStringArray(verification.integrityCheck) &&
      verification.integrityCheck.length > 0 &&
      typeof verification.integrityOk === "boolean" &&
      isNonNegativeInteger(verification.foreignKeyViolationCount) &&
      typeof verification.foreignKeyOk === "boolean" &&
      isRecord(verification.criticalTableCounts) &&
      Object.values(verification.criticalTableCounts).every((n) => isNonNegativeInteger(n)) &&
      isStringArray(verification.criticalTablesAbsent),
    "integrity_check / foreign_key_check / critical table results incomplete"
  );

  const generation = value.generation;
  need(
    isRecord(generation) &&
      isGenerationStamp(generation.preBackup) &&
      isGenerationStamp(generation.postBackup) &&
      isGenerationStamp(generation.artifact),
    "generation stamps (pre-backup, post-backup, artifact) incomplete"
  );

  need(isDestination(value.destination), "destination classification incomplete");
  need(isStringArray(value.notes), "notes must be a string array");

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, manifest: value as unknown as DatabaseBackupManifest };
}

export function validateApplicationBuildManifest(value: unknown): ManifestValidation<ApplicationBuildManifest> {
  const errors: string[] = [];
  const need = (condition: boolean, message: string) => {
    if (!condition) errors.push(message);
  };
  if (!isRecord(value)) return { ok: false, errors: ["manifest is not a JSON object"] };
  need(value.manifestVersion === MANIFEST_VERSION, `manifestVersion must be ${MANIFEST_VERSION}`);
  need(value.artifactType === "application_build", "artifactType must be application_build");
  need(typeof value.backupId === "string" && BACKUP_ID.test(value.backupId), "backupId missing or malformed");
  need(typeof value.createdAt === "string" && !Number.isNaN(Date.parse(value.createdAt)), "createdAt missing or invalid");
  const source = value.source;
  need(
    isRecord(source) &&
      source.kind === "next-build-directory" &&
      typeof source.realPath === "string" &&
      isNullableString(source.buildId) &&
      isNullableString(source.buildCommit),
    "source identity incomplete"
  );
  const artifact = value.artifact;
  need(
    isRecord(artifact) &&
      isNonNegativeInteger(artifact.fileCount) &&
      isNonNegativeInteger(artifact.totalBytes) &&
      typeof artifact.treeSha256 === "string" &&
      SHA256_HEX.test(artifact.treeSha256),
    "artifact tree hash / counts incomplete"
  );
  need(
    isDestination(value.destination) &&
      value.destination.protectionClass === "APPLICATION_ARTIFACT" &&
      value.destination.independentDisasterRecovery === false,
    "an application build must be classified APPLICATION_ARTIFACT without disaster-recovery credit"
  );
  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, manifest: value as unknown as ApplicationBuildManifest };
}

export interface ObservedDatabaseArtifact {
  sha256: string;
  bytes: number;
  integrityCheck: string[];
  foreignKeyViolationCount: number;
  contentSha3_256: string;
}

export interface BackupVerification {
  ok: boolean;
  failures: string[];
  manifest: DatabaseBackupManifest | null;
}

/** Fails closed: an incomplete manifest, a recorded failure, or any observed mismatch rejects the backup. */
export function verifyDatabaseBackup(
  manifestValue: unknown,
  observed: ObservedDatabaseArtifact | null
): BackupVerification {
  const validation = validateDatabaseBackupManifest(manifestValue);
  if (!validation.ok) {
    return { ok: false, failures: validation.errors.map((e) => `manifest incomplete: ${e}`), manifest: null };
  }
  const manifest = validation.manifest;
  const failures: string[] = [];

  if (!manifest.verification.integrityOk) failures.push("backup was recorded with a failing integrity_check");
  if (!manifest.verification.foreignKeyOk || manifest.verification.foreignKeyViolationCount > 0) {
    failures.push("backup was recorded with foreign key violations");
  }
  if (manifest.generation.artifact.contentSha3_256 !== manifest.quiescence.evidence.artifactContentSha3) {
    failures.push("manifest is internally inconsistent: artifact content hash differs from quiescence evidence");
  }

  if (!observed) {
    failures.push("backup artifact could not be inspected");
  } else {
    if (observed.sha256 !== manifest.artifact.sha256) {
      failures.push("sha256 mismatch: the backup artifact was modified or corrupted after the manifest was written");
    }
    if (observed.bytes !== manifest.artifact.bytes) {
      failures.push(`byte size mismatch: manifest ${manifest.artifact.bytes}, observed ${observed.bytes}`);
    }
    if (observed.integrityCheck.length !== 1 || observed.integrityCheck[0] !== "ok") {
      failures.push(`integrity_check of the artifact is not ok: ${observed.integrityCheck.slice(0, 3).join("; ")}`);
    }
    if (observed.foreignKeyViolationCount > 0) {
      failures.push(`foreign_key_check of the artifact reports ${observed.foreignKeyViolationCount} violation(s)`);
    }
    if (observed.contentSha3_256 !== manifest.generation.artifact.contentSha3_256) {
      failures.push("logical content hash of the artifact differs from the manifest");
    }
  }
  return { ok: failures.length === 0, failures, manifest };
}

const SECRET_PATTERNS: readonly { name: string; pattern: RegExp }[] = [
  { name: "credentialed connection URL", pattern: /\b[a-z][a-z0-9+.-]*:\/\/[^\s"'/@:]+:[^\s"'/@]+@/i },
  { name: "AWS access key id", pattern: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "private key block", pattern: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: "payment provider key", pattern: /\b(sk|pk|rk)_(live|test)_[0-9A-Za-z]{8,}/ },
  {
    name: "secret-like environment assignment",
    pattern: /\b[A-Z0-9_]*(SECRET|PASSWORD|TOKEN|PRIVATE_KEY|ACCESS_KEY)[A-Z0-9_]*\s*=/,
  },
];

/** Returns the names of secret-like patterns found. Manifests must produce an empty list. */
export function findSecretLikeContent(serialized: string): string[] {
  return SECRET_PATTERNS.filter(({ pattern }) => pattern.test(serialized)).map(({ name }) => name);
}

export function assertNoSecretLikeContent(serialized: string): void {
  const found = findSecretLikeContent(serialized);
  if (found.length > 0) {
    throw new Error(`refusing to write manifest containing secret-like content: ${found.join(", ")}`);
  }
}
