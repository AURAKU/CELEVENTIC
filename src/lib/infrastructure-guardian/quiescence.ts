/**
 * Quiescence assessment for SQLite backups.
 *
 * A backup is "quiesced" only when every independent piece of evidence agrees:
 *   1. the caller asserts which writers it stopped (e.g. "pm2 stop celeventic exited 0");
 *   2. an open-handle probe (lsof/fuser) found no process holding the database files;
 *   3. the probe could see every possible writer — either it ran as root, or the
 *      database file is owned by the probing user and not group/world writable;
 *   4. the logical content hash was identical before the backup, after the backup,
 *      and inside the backup artifact (nothing committed while it was taken).
 *
 * Stopping the web process alone is not sufficient: celeventic-video-worker is a
 * second SQLite writer under PM2, and criterion 2 is what detects it.
 */

export type OpenHandleProbeMethod = "lsof" | "fuser" | "unavailable";

export interface OpenHandleProbeResult {
  method: OpenHandleProbeMethod;
  attempts: number;
  checkedPaths: string[];
  holderPids: number[];
  probedAt: string;
  probeUid: number | null;
  error: string | null;
}

export interface DatabaseFilePermissions {
  ownerUid: number;
  mode: number;
}

export interface QuiescenceEvidence {
  writersStoppedAssertion: string | null;
  openHandleProbe: OpenHandleProbeResult | null;
  filePermissions: DatabaseFilePermissions | null;
  preBackupContentSha3: string | null;
  postBackupContentSha3: string | null;
  artifactContentSha3: string | null;
}

export interface QuiescenceAssessment {
  quiesced: boolean;
  reasons: string[];
}

const GROUP_OR_WORLD_WRITABLE = 0o022;

export function assessQuiescence(evidence: QuiescenceEvidence): QuiescenceAssessment {
  const failures: string[] = [];
  const proofs: string[] = [];

  const assertion = evidence.writersStoppedAssertion?.trim() ?? "";
  if (!assertion) {
    failures.push("no writer-stop assertion: the caller did not state which writers were stopped before the backup");
  } else {
    proofs.push(`writers stopped: ${assertion}`);
  }

  const probe = evidence.openHandleProbe;
  if (!probe) {
    failures.push("open-handle probe did not run");
  } else if (probe.method === "unavailable") {
    failures.push("open-handle probe unavailable (neither lsof nor fuser found); writer absence cannot be confirmed");
  } else if (probe.error) {
    failures.push(`open-handle probe failed: ${probe.error}`);
  } else if (probe.holderPids.length > 0) {
    failures.push(
      `database files still open by pid(s) ${probe.holderPids.join(", ")}; another writer (for example celeventic-video-worker) may still commit`
    );
  } else {
    proofs.push(`${probe.method} found no open handles on ${probe.checkedPaths.length} database file(s) after ${probe.attempts} attempt(s)`);
    if (probe.probeUid === 0) {
      proofs.push("probe ran as root and could see every process");
    } else {
      const perms = evidence.filePermissions;
      if (!perms) {
        failures.push("probe ran without root and database file ownership is unknown");
      } else if (perms.ownerUid !== probe.probeUid) {
        failures.push(
          `probe ran as uid ${String(probe.probeUid)} without root but the database is owned by uid ${perms.ownerUid}; other users' handles may be invisible`
        );
      } else if ((perms.mode & GROUP_OR_WORLD_WRITABLE) !== 0) {
        failures.push("database file is group/world writable and the probe ran without root; other writers may be invisible");
      } else {
        proofs.push("probe ran as the database owner and the file is not group/world writable");
      }
    }
  }

  const { preBackupContentSha3: pre, postBackupContentSha3: post, artifactContentSha3: artifact } = evidence;
  if (!pre || !post || !artifact) {
    failures.push("content hashes before/after the backup were not all captured");
  } else if (pre !== post || post !== artifact) {
    failures.push(
      "logical content changed while the backup was being taken; transactions landed during the snapshot window"
    );
  } else {
    proofs.push("logical content hash identical before the backup, after the backup, and in the artifact");
  }

  if (failures.length > 0) {
    return {
      quiesced: false,
      reasons: [
        ...failures,
        "NOT QUIESCED: transactions may have landed after the snapshot started, so automatic database rollback to this backup is refused even when checksums match",
      ],
    };
  }
  return { quiesced: true, reasons: proofs };
}
