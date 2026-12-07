/**
 * Storage protection gate (GUARDIAN-06).
 *
 * Exists because the Hostinger VPS previously reached 94% storage utilization
 * (owner-reported; now 37% with 61 GB available after remediation). Backups and
 * builds written onto a nearly full disk can fail half-way and take the
 * database and every site on the host down with them.
 *
 * The decision is a pure function over an injected measurement, so tests never
 * depend on the disk of the machine running them. Policies are constants, not
 * environment-tunable, so the gate cannot be loosened at run time.
 */
import fs from "node:fs";
import path from "node:path";

export const GIB = 1024 * 1024 * 1024;

export interface FilesystemMeasurement {
  measuredPath: string;
  availableBytes: number;
  totalBytes: number;
  measuredAt: string;
  method: "statfs";
}

export type StoragePolicyId = "local-rehearsal" | "production-server";

export interface StoragePolicy {
  id: StoragePolicyId;
  absoluteFloorBytes: number;
  maxUsedRatioAfterOperation: number;
  rationale: string;
}

export const STORAGE_POLICIES: Readonly<Record<StoragePolicyId, StoragePolicy>> = {
  "local-rehearsal": {
    id: "local-rehearsal",
    absoluteFloorBytes: 3 * GIB,
    maxUsedRatioAfterOperation: 1,
    rationale:
      "Owner rule for the storage-constrained MacBook: stop when free space would fall below 3 GiB. Rehearsals write kilobytes, so only the absolute floor applies.",
  },
  "production-server": {
    id: "production-server",
    absoluteFloorBytes: 10 * GIB,
    maxUsedRatioAfterOperation: 0.85,
    rationale:
      "Refuse well before the 94% utilization previously observed on Hostinger; keep at least 10 GiB for npm ci, the Next build, logs and a second database copy.",
  },
};

export interface StorageGateDecision {
  allowed: boolean;
  policy: StoragePolicyId;
  reasons: string[];
  availableAfterBytes: number | null;
  usedRatioAfter: number | null;
}

function isFiniteNonNegative(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

export function evaluateStorageGate(
  measurement: FilesystemMeasurement | null,
  requiredBytes: number,
  policy: StoragePolicy
): StorageGateDecision {
  const deny = (...reasons: string[]): StorageGateDecision => ({
    allowed: false,
    policy: policy.id,
    reasons,
    availableAfterBytes: null,
    usedRatioAfter: null,
  });

  if (!isFiniteNonNegative(requiredBytes) || !Number.isInteger(requiredBytes)) {
    return deny("required bytes must be a non-negative integer estimate");
  }
  if (!measurement) return deny("filesystem could not be measured; refusing without evidence of free space");
  const { availableBytes, totalBytes } = measurement;
  if (!isFiniteNonNegative(availableBytes) || !isFiniteNonNegative(totalBytes) || totalBytes === 0) {
    return deny("filesystem measurement is invalid");
  }
  if (availableBytes > totalBytes) return deny("filesystem measurement is inconsistent (available exceeds total)");

  const availableAfterBytes = availableBytes - requiredBytes;
  const usedRatioAfter = (totalBytes - availableAfterBytes) / totalBytes;
  const reasons: string[] = [];
  if (availableAfterBytes < policy.absoluteFloorBytes) {
    reasons.push(
      `free space after the operation would be ${availableAfterBytes} bytes, below the ${policy.id} floor of ${policy.absoluteFloorBytes} bytes`
    );
  }
  if (usedRatioAfter > policy.maxUsedRatioAfterOperation) {
    reasons.push(
      `utilization after the operation would be ${(usedRatioAfter * 100).toFixed(1)}%, above the ${policy.id} ceiling of ${(policy.maxUsedRatioAfterOperation * 100).toFixed(0)}%`
    );
  }
  if (reasons.length > 0) {
    return { allowed: false, policy: policy.id, reasons, availableAfterBytes, usedRatioAfter };
  }
  return {
    allowed: true,
    policy: policy.id,
    reasons: [`${availableAfterBytes} bytes would remain free (floor ${policy.absoluteFloorBytes})`],
    availableAfterBytes,
    usedRatioAfter,
  };
}

/** Measures the filesystem holding `target` (or its nearest existing ancestor). */
export function measureFilesystem(target: string, now: Date = new Date()): FilesystemMeasurement {
  let cursor = path.resolve(target);
  while (!fs.existsSync(cursor)) {
    const parent = path.dirname(cursor);
    if (parent === cursor) break;
    cursor = parent;
  }
  const stats = fs.statfsSync(cursor);
  return {
    measuredPath: cursor,
    availableBytes: Number(stats.bavail) * Number(stats.bsize),
    totalBytes: Number(stats.blocks) * Number(stats.bsize),
    measuredAt: now.toISOString(),
    method: "statfs",
  };
}
