/**
 * SQLite generation stamps and divergence comparison.
 *
 * PRAGMA data_version is connection-scoped: SQLite only guarantees that two
 * reads FROM THE SAME CONNECTION differ after another connection commits. Two
 * fresh sqlite3 processes report the same value no matter how many commits
 * happened in between (observed on SQLite 3.51.0 while building this module).
 * It is therefore recorded and any mismatch is treated as divergence, but an
 * equal value is never accepted as proof that nothing changed.
 *
 * Proof of "unchanged" comes from the logical content hash produced by the
 * sqlite3 CLI (`.sha3sum --schema --sha3-256`, every table row plus the schema)
 * together with the schema and user version cookies stored in the file header.
 * File size and mtime are supporting observations only.
 */

export interface SqliteFileObservation {
  bytes: number;
  mtimeMs: number;
  /** Size of the -wal file, or null when it does not exist. */
  walBytes: number | null;
}

export interface SqliteGenerationStamp {
  capturedAt: string;
  dataVersion: number;
  schemaVersion: number;
  userVersion: number;
  pageCount: number;
  pageSize: number;
  freelistCount: number;
  journalMode: string;
  contentSha3_256: string;
  file: SqliteFileObservation;
}

export const DATA_VERSION_SCOPE_NOTE =
  "PRAGMA data_version is connection-scoped; equal values across separate connections do not prove the database is unchanged. The logical content hash and schema version are the proof; data_version mismatches are still treated as divergence.";

export type GenerationComparison =
  | { verdict: "UNCHANGED"; proofs: string[]; observations: string[] }
  | { verdict: "DIVERGED"; reasons: string[]; observations: string[] }
  | { verdict: "UNKNOWN"; reasons: string[]; observations: string[] };

const SHA3_256_HEX = /^[0-9a-f]{64}$/;

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0;
}

export function isGenerationStamp(value: unknown): value is SqliteGenerationStamp {
  if (typeof value !== "object" || value === null) return false;
  const stamp = value as Record<string, unknown>;
  const file = stamp.file as Record<string, unknown> | undefined;
  return (
    typeof stamp.capturedAt === "string" &&
    !Number.isNaN(Date.parse(stamp.capturedAt)) &&
    isNonNegativeInteger(stamp.dataVersion) &&
    isNonNegativeInteger(stamp.schemaVersion) &&
    isNonNegativeInteger(stamp.userVersion) &&
    isNonNegativeInteger(stamp.pageCount) &&
    isNonNegativeInteger(stamp.pageSize) &&
    isNonNegativeInteger(stamp.freelistCount) &&
    typeof stamp.journalMode === "string" &&
    stamp.journalMode.length > 0 &&
    typeof stamp.contentSha3_256 === "string" &&
    SHA3_256_HEX.test(stamp.contentSha3_256) &&
    typeof file === "object" &&
    file !== null &&
    isNonNegativeInteger(file.bytes) &&
    typeof file.mtimeMs === "number" &&
    (file.walBytes === null || isNonNegativeInteger(file.walBytes))
  );
}

function supportingObservations(
  reference: SqliteGenerationStamp,
  live: SqliteGenerationStamp
): string[] {
  const observations: string[] = [];
  if (reference.file.bytes !== live.file.bytes) {
    observations.push(`main file size changed ${reference.file.bytes} -> ${live.file.bytes} bytes (supporting evidence only)`);
  }
  if (reference.file.mtimeMs !== live.file.mtimeMs) {
    observations.push("main file mtime changed (supporting evidence only; checkpoints change mtime without logical change)");
  }
  if (reference.file.walBytes !== live.file.walBytes) {
    observations.push(`-wal size changed ${String(reference.file.walBytes)} -> ${String(live.file.walBytes)} (supporting evidence only)`);
  }
  if (reference.pageCount !== live.pageCount || reference.freelistCount !== live.freelistCount) {
    observations.push(
      `page_count/freelist_count changed ${reference.pageCount}/${reference.freelistCount} -> ${live.pageCount}/${live.freelistCount}`
    );
  }
  if (reference.journalMode !== live.journalMode) {
    observations.push(`journal_mode changed ${reference.journalMode} -> ${live.journalMode}`);
  }
  return observations;
}

/**
 * Compares the stamp captured immediately after a backup with the live
 * database now. Anything that cannot be established is UNKNOWN, which every
 * caller must treat exactly like DIVERGED.
 */
export function compareGenerationStamps(
  reference: SqliteGenerationStamp | null,
  live: SqliteGenerationStamp | null
): GenerationComparison {
  if (!reference || !isGenerationStamp(reference)) {
    return { verdict: "UNKNOWN", reasons: ["post-backup generation stamp is missing or malformed"], observations: [] };
  }
  if (!live || !isGenerationStamp(live)) {
    return { verdict: "UNKNOWN", reasons: ["live generation stamp is missing or malformed"], observations: [] };
  }

  const observations = supportingObservations(reference, live);
  const reasons: string[] = [];
  if (reference.contentSha3_256 !== live.contentSha3_256) {
    reasons.push("logical content hash differs: rows or schema changed after the backup");
  }
  if (reference.schemaVersion !== live.schemaVersion) {
    reasons.push(`schema_version changed ${reference.schemaVersion} -> ${live.schemaVersion}: schema changed after the backup`);
  }
  if (reference.userVersion !== live.userVersion) {
    reasons.push(`user_version changed ${reference.userVersion} -> ${live.userVersion}`);
  }
  if (reference.dataVersion !== live.dataVersion) {
    reasons.push(`data_version differs ${reference.dataVersion} -> ${live.dataVersion} (treated as divergence)`);
  }
  if (reasons.length > 0) return { verdict: "DIVERGED", reasons, observations };

  return {
    verdict: "UNCHANGED",
    proofs: [
      "logical content hash identical (every table row and the schema)",
      "schema_version and user_version identical",
      "data_version equal (recorded; connection-scoped, not relied upon as proof)",
    ],
    observations,
  };
}
