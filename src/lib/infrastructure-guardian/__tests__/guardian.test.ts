import test from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createDatabaseBackup } from "../backup-engine";
import { classifyBackupDestination, verifyDatabaseBackup } from "../manifest";
import { evaluateStorageGate, GIB, measureFilesystem, STORAGE_POLICIES } from "../storage-gate";
import { createProviderRegistry, INFRASTRUCTURE_CAPABILITIES } from "../providers";
import { decideDatabaseRestore, NO_RESTORE_OVERRIDES } from "../restore-policy";
import { evaluateGuardedPath, permitsGuardianWrite } from "../path-safety";
import { inspectArtifact, runDatabaseRecovery, runRestoreDrill } from "../recovery-engine";
import { captureGenerationStamp, runSqlite } from "../sqlite-adapter";
import { historicalInventoryIsConsistent, HISTORICAL_BACKUP_INVENTORY, HISTORICAL_DIRECTORIES_MISSING_COMPILED_ARTIFACTS } from "../historical-inventory";
import { evaluateBudget, unobserved } from "../cost-intelligence";
import { CONSOLE_FORBIDDEN_CAPABILITIES, CONSOLE_SECTIONS, emptyConsolePage } from "../console-contract";
import { ECOSYSTEM_PRODUCT_IDS, ecosystemRegisterCoversEveryProduct, ECOSYSTEM_PRODUCTS } from "../ecosystem-register";
import { everyRequirementHasANextAction, GUARDIAN_REQUIREMENTS, requirementIdsAreUnique } from "../requirements-register";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../..");

function writeSyntheticDatabase(dbPath: string): void {
  runSqlite(
    dbPath,
    [
      "CREATE TABLE users (id INTEGER PRIMARY KEY, email TEXT NOT NULL);",
      "CREATE TABLE events (id INTEGER PRIMARY KEY, owner INTEGER NOT NULL REFERENCES users(id));",
      "INSERT INTO users (id, email) VALUES (1, 'synthetic@example.test');",
      "INSERT INTO events (id, owner) VALUES (1, 1);",
    ],
    { readonly: false, allowCreate: true }
  );
}

test("historical inventory uses the corrected four missing directories and does not call them restorable", () => {
  assert.equal(historicalInventoryIsConsistent(), true);
  assert.deepEqual(
    [...HISTORICAL_DIRECTORIES_MISSING_COMPILED_ARTIFACTS],
    ["20261126-153027", "20261126-155636", "20261126-160859", "20261127-043712"]
  );
  assert.equal(HISTORICAL_BACKUP_INVENTORY.directoriesContainingCompiledServerAndStaticArtifacts, 32);
  assert.equal(HISTORICAL_BACKUP_INVENTORY.fullyRestorable, false);
  assert.equal(HISTORICAL_BACKUP_INVENTORY.restorationTested, false);
});

test("storage gate refuses the local floor and the production utilization ceiling", () => {
  const now = "2026-12-07T00:00:00.000Z";
  const localDeny = evaluateStorageGate(
    {
      measuredPath: "/tmp",
      availableBytes: 4 * GIB,
      totalBytes: 228 * GIB,
      measuredAt: now,
      method: "statfs",
    },
    2 * GIB,
    STORAGE_POLICIES["local-rehearsal"]
  );
  assert.equal(localDeny.allowed, false);

  const productionDeny = evaluateStorageGate(
    {
      measuredPath: "/var",
      availableBytes: 6 * GIB,
      totalBytes: 100 * GIB,
      measuredAt: now,
      method: "statfs",
    },
    GIB,
    STORAGE_POLICIES["production-server"]
  );
  assert.equal(productionDeny.allowed, false);

  const measured = measureFilesystem("/tmp");
  assert.equal(measured.method, "statfs");
  assert.equal(Number.isFinite(measured.availableBytes), true);
  assert.ok(measured.availableBytes > 0);
});

test("remote providers are NOT_CONFIGURED and every capability name exists", () => {
  assert.equal(INFRASTRUCTURE_CAPABILITIES.length, 14);
  const registry = createProviderRegistry({
    now: () => new Date("2026-12-07T00:00:00.000Z"),
    identity: () => ({ hostname: "fixture", platform: "test", arch: "arm64", nodeVersion: "test" }),
    resources: () => ({ totalMemoryBytes: 1, freeMemoryBytes: 1, logicalCpuCount: 1, loadAverage: [0, 0, 0] }),
    storage: () => ({ measuredPath: "/tmp", availableBytes: 1, totalBytes: 2 }),
    database: () => ({ path: "/tmp/x", integrityOk: true, foreignKeyViolationCount: 0, journalMode: "delete" }),
  });
  for (const id of ["hetzner-cloud", "hetzner-dedicated", "aws", "hostinger-vps", "cloudflare-edge", "s3-compatible-object-storage"] as const) {
    const report = registry.get(id).report("serverInventory");
    assert.equal(report.status, "NOT_CONFIGURED");
  }
  const identity = registry.get("local-host").report("identity");
  assert.equal(identity.status, "MEASURED");
});

test("same-server and application-build copies are not independent disaster recovery", () => {
  const databaseCopy = classifyBackupDestination({
    artifactType: "database",
    failureDomain: "SAME_SERVER",
    encryptedClientSide: true,
    restoreVerifiedFromDestination: true,
  });
  assert.equal(databaseCopy.independentDisasterRecovery, false);
  assert.equal(databaseCopy.protectionClass, "LOCAL_COPY");
  const build = classifyBackupDestination({
    artifactType: "application_build",
    failureDomain: "INDEPENDENT_PROVIDER",
    encryptedClientSide: true,
    restoreVerifiedFromDestination: true,
  });
  assert.equal(build.protectionClass, "APPLICATION_ARTIFACT");
  assert.equal(build.independentDisasterRecovery, false);
});

test("production paths and unprotected paths are refused", () => {
  const production = evaluateGuardedPath("/var/www/CELEVENTIC/prisma/production.db");
  assert.equal(production.classification, "PROTECTED_PRODUCTION");
  assert.equal(permitsGuardianWrite(production), false);
  const devDb = evaluateGuardedPath("/Users/auratheking/not-a-guardian-target/prisma/dev.db");
  assert.equal(devDb.classification, "PROTECTED_DEVELOPMENT");
  assert.equal(permitsGuardianWrite(devDb), false);
  const readme = evaluateGuardedPath(path.join(root, "package.json"));
  assert.notEqual(readme.classification, "TEMP_REHEARSAL");
  assert.equal(permitsGuardianWrite(readme), false);
});

test("synthetic backup, tamper refusal, divergence refusal, and disposable restore drill", () => {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), "guardian-"));
  try {
    const dbPath = path.join(work, "synthetic.sqlite");
    const backupDir = path.join(work, "backups");
    writeSyntheticDatabase(dbPath);
    const created = createDatabaseBackup({
      sourcePath: dbPath,
      destinationDir: backupDir,
      label: "synthetic rehearsal",
      writersStoppedAssertion: null,
      failureDomain: "SAME_SERVER",
      criticalTables: ["users", "events", "payments"],
      probe: { attempts: 1, intervalMs: 0 },
      now: () => new Date("2026-12-07T12:00:00.000Z"),
    });
    assert.equal(created.manifest.quiescence.quiesced, false);
    assert.equal(created.manifest.destination.independentDisasterRecovery, false);
    assert.equal(created.manifest.verification.integrityOk, true);
    assert.equal(created.manifest.verification.foreignKeyOk, true);
    assert.equal(created.manifest.verification.criticalTableCounts.users, 1);
    assert.ok(created.manifest.verification.criticalTablesAbsent.includes("payments"));

    const nonQuiesced = runDatabaseRecovery({
      callerContext: "local-rehearsal",
      rehearsalRoot: work,
      liveDbPath: dbPath,
      manifestPath: created.manifestPath,
      overrides: NO_RESTORE_OVERRIDES,
      execute: true,
      probe: { attempts: 1, intervalMs: 0 },
    });
    assert.equal(nonQuiesced.decision.action, "REFUSE");
    assert.equal(nonQuiesced.executed, false);
    if (nonQuiesced.decision.action === "REFUSE") assert.equal(nonQuiesced.decision.code, "NOT_QUIESCED");

    runSqlite(dbPath, ["INSERT INTO users (id, email) VALUES (2, 'later@example.test');"], { readonly: false });
    const diverged = decideDatabaseRestore({
      callerContext: "local-rehearsal",
      target: evaluateGuardedPath(dbPath),
      rehearsalRootRealPath: fs.realpathSync(work),
      manifest: { ...created.manifest, quiescence: { ...created.manifest.quiescence, quiesced: true } },
      backupVerification: { ok: true, failures: [], manifest: created.manifest },
      liveGeneration: captureGenerationStamp(dbPath),
      overrides: NO_RESTORE_OVERRIDES,
    });
    assert.equal(diverged.action, "REFUSE");
    if (diverged.action === "REFUSE") assert.equal(diverged.code, "LIVE_DIVERGED");

    const artifact = fs.readFileSync(created.artifactPath);
    artifact[artifact.length - 1] ^= 0xff;
    fs.chmodSync(created.artifactPath, 0o600);
    fs.writeFileSync(created.artifactPath, artifact);
    const observed = inspectArtifact(created.artifactPath);
    const tampered = verifyDatabaseBackup(created.manifest, observed);
    assert.equal(tampered.ok, false);

    writeSyntheticDatabase(path.join(work, "fresh.sqlite"));
    const clean = createDatabaseBackup({
      sourcePath: path.join(work, "fresh.sqlite"),
      destinationDir: path.join(work, "clean-backups"),
      label: "clean drill",
      writersStoppedAssertion: null,
      failureDomain: "SAME_SERVER",
      probe: { attempts: 1, intervalMs: 0 },
    });
    const drill = runRestoreDrill({
      manifestPath: clean.manifestPath,
      workDir: path.join(work, "drill"),
      sourceDbPath: path.join(work, "fresh.sqlite"),
    });
    assert.equal(drill.status, "PASS");
    assert.equal(drill.applicationRestorationDemonstrated, false);
    assert.equal(drill.productionDisasterRecoveryRehearsal, false);
    assert.equal(drill.independentOffsiteCopy, false);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
});

test("deploy scripts refuse automatic database rollback and production activation", () => {
  for (const relative of ["scripts/deploy-production-sqlite.sh", "scripts/deploy-vps.sh"]) {
    const file = path.join(root, relative);
    const source = fs.readFileSync(file, "utf8");
    assert.equal(source.includes('cp -a "${BACKUP_DIR}/production.db"'), false);
    assert.match(source, /DATABASE ROLLBACK REFUSED/);
    execFileSync("bash", ["-n", file], { stdio: "pipe" });
  }
  const gate = path.join(root, "scripts/infrastructure-guardian/deploy-activation-gate.sh");
  execFileSync("bash", ["-n", gate], { stdio: "pipe" });
  const refused = execFileSync(
    "bash",
    ["-c", 'source "$1"; APP_DIR=/var/www/CELEVENTIC; guardian_assert_deploy_allowed 2>&1; printf "exit:%s" "$?"', "bash", gate],
    { encoding: "utf8" }
  );
  assert.match(refused, /DATABASE AND DEPLOY REFUSED/);
  assert.match(refused, /exit:2/);
  const rehearsal = execFileSync(
    "bash",
    ["-c", 'source "$1"; APP_DIR=/tmp/guardian-rehearsal CELEVENTIC_DEPLOY_ACK=local-rehearsal guardian_assert_deploy_allowed; printf "%s" "$?"', "bash", gate],
    { encoding: "utf8" }
  );
  assert.equal(rehearsal.trim(), "0");
});

test("remote development script does not provision", () => {
  const script = path.join(root, "scripts/infrastructure-guardian/remote-dev-status.sh");
  const plain = execFileSync("bash", [script], { encoding: "utf8" });
  assert.match(plain, /NOT_PROVISIONED/);
  assert.match(plain, /does not contact Hetzner/);
  const authorized = execFileSync("bash", [script], {
    encoding: "utf8",
    env: { ...process.env, CELEVENTIC_REMOTE_DEV_AUTHORIZED: "1" },
  });
  assert.match(authorized, /provisioning=REFUSED/);
});

test("cost, console, ecosystem, and traceability registers stay closed", () => {
  const budget = evaluateBudget(unobserved("no invoice connected"), { currency: "EUR", limitMinor: 100 });
  assert.equal(budget.purchaseAuthorized, false);
  assert.match(budget.reasons.join(" "), /not zero/);
  assert.equal(emptyConsolePage("tlsHealth").fabricated, false);
  assert.ok(CONSOLE_SECTIONS.includes("migrationReadiness"));
  assert.ok(CONSOLE_FORBIDDEN_CAPABILITIES.includes("unrestrictedShell"));
  assert.equal(ecosystemRegisterCoversEveryProduct(), true);
  assert.equal(ECOSYSTEM_PRODUCTS.length, ECOSYSTEM_PRODUCT_IDS.length);
  assert.equal(ECOSYSTEM_PRODUCTS.every((product) => product.productionAcceptance === "NOT_ACCEPTED"), true);
  assert.equal(requirementIdsAreUnique(), true);
  assert.equal(everyRequirementHasANextAction(), true);
  assert.ok(GUARDIAN_REQUIREMENTS.some((item) => item.id === "REQ-DIRECTIVE-01-19" && item.engineeringStatus === "BLOCKED"));
  assert.ok(GUARDIAN_REQUIREMENTS.some((item) => item.id === "GUARDIAN-08" && item.verificationDisposition === "BLOCKED_LOCAL_RESOURCES"));
});

test("directives are preserved without replacing sections 1-19, and node_modules is a symlink", () => {
  const missing = fs.readFileSync(
    path.join(root, "docs/architecture/infrastructure-guardian/directives/SECTIONS-01-19-NOT-SUPPLIED.md"),
    "utf8"
  );
  assert.match(missing, /not a summary/i);
  assert.match(missing, /has not been supplied/i);
  assert.equal(missing.includes("GUARDIAN-01 — Standardized backup engine"), false);
  const amendment = fs.readFileSync(
    path.join(root, "docs/architecture/infrastructure-guardian/directives/SECTIONS-20-35-HETZNER-FIRST-AMENDMENT.md"),
    "utf8"
  );
  assert.match(amendment, /Hetzner First, AWS Ready/);
  assert.match(amendment, /GUARDIAN-21 — HOSTINGER TO HETZNER MIGRATION/);
  assert.match(amendment, /Do not provision Hetzner, AWS or other paid cloud resources/);
  const link = fs.lstatSync(path.join(root, "node_modules"));
  assert.equal(link.isSymbolicLink(), true);
});
