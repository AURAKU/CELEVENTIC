/**
 * Owner-corrected Hostinger historical deployment inventory.
 * 7 December 2026 correction: an earlier report counted five directories
 * missing compiled server and static artifacts. The supplied server inventory
 * establishes exactly four. The directory 20261127-050155 contains both.
 *
 * These counts are owner-supplied evidence. This module does not SSH to
 * Hostinger and does not re-measure the server.
 *
 * Directories that contain compiled artifacts are not classified as fully
 * restorable. Restoration has not been tested.
 */

export const HISTORICAL_DIRECTORIES_MISSING_COMPILED_ARTIFACTS = [
  "20261126-153027",
  "20261126-155636",
  "20261126-160859",
  "20261127-043712",
] as const;

export const HISTORICAL_DIRECTORY_WITH_COMPILED_ARTIFACTS_SAMPLE = "20261127-050155";

export const HISTORICAL_BACKUP_INVENTORY = {
  totalHistoricalDeploymentDirectories: 36,
  databaseSnapshots: 36,
  environmentBackups: 36,
  directoriesContainingCompiledServerAndStaticArtifacts: 32,
  directoriesMissingCompiledComponents: 4,
  databaseIntegrityChecksPassed: 36,
  foreignKeyViolations: 0,
  restorationTested: false,
  fullyRestorable: false,
  earlierErroneousMissingDirectoryCount: 5,
} as const;

export function historicalInventoryIsConsistent(): boolean {
  const missing = HISTORICAL_DIRECTORIES_MISSING_COMPILED_ARTIFACTS.length;
  const inventory = HISTORICAL_BACKUP_INVENTORY;
  return (
    missing === inventory.directoriesMissingCompiledComponents &&
    missing === 4 &&
    inventory.totalHistoricalDeploymentDirectories -
      inventory.directoriesMissingCompiledComponents ===
      inventory.directoriesContainingCompiledServerAndStaticArtifacts &&
    inventory.databaseSnapshots === 36 &&
    inventory.environmentBackups === 36 &&
    inventory.databaseIntegrityChecksPassed === 36 &&
    inventory.foreignKeyViolations === 0 &&
    inventory.restorationTested === false &&
    inventory.fullyRestorable === false &&
    HISTORICAL_DIRECTORY_WITH_COMPILED_ARTIFACTS_SAMPLE === "20261127-050155" &&
    !(HISTORICAL_DIRECTORIES_MISSING_COMPILED_ARTIFACTS as readonly string[]).includes(
      HISTORICAL_DIRECTORY_WITH_COMPILED_ARTIFACTS_SAMPLE
    )
  );
}
