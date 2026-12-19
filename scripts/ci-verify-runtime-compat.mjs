#!/usr/bin/env node
/**
 * Record Ubuntu / Node / Prisma / architecture compatibility for a CI candidate.
 * Prisma is resolved from the candidate lockfile and installed packages.
 * Does not require every candidate package.json pin to be 6.19.3.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import os from "node:os";
import { parseCliArgs, resolveCandidateWorkspace, resolveOutDir } from "./ci-workspace.mjs";

const args = parseCliArgs();
const root = resolveCandidateWorkspace(args.workspace);
const outDir = resolveOutDir(root, args.out);
mkdirSync(outDir, { recursive: true });

function cmd(command) {
  try {
    return execSync(command, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (error) {
    return `ERROR: ${error instanceof Error ? error.message : String(error)}`;
  }
}

function readInstalledVersion(pkgName) {
  const path = join(root, "node_modules", pkgName, "package.json");
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf8")).version ?? null;
}

function majorMinor(version) {
  const match = String(version || "").match(/^(\d+)\.(\d+)/);
  return match ? `${match[1]}.${match[2]}` : null;
}

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const expectedNode = process.env.CELEVENTIC_CI_EXPECTED_NODE || "24.23.0";
const actualNode = process.versions.node;
const prismaCli = cmd("npx prisma --version");
const prismaClientDir = join(root, "node_modules", ".prisma", "client");
const engineFiles = existsSync(prismaClientDir)
  ? cmd(`ls -1 "${prismaClientDir}"`).split("\n").filter((name) => name.includes("query_engine") || name.endsWith(".node"))
  : [];

const lockPrisma = lock.packages?.["node_modules/prisma"]?.version ?? lock.dependencies?.prisma?.version ?? null;
const lockClient = lock.packages?.["node_modules/@prisma/client"]?.version ?? lock.dependencies?.["@prisma/client"]?.version ?? null;
const installedPrisma = readInstalledVersion("prisma");
const installedClient = readInstalledVersion("@prisma/client");
const databaseUrl = process.env.DATABASE_URL || "";
const disposableSqlite =
  databaseUrl === "file:ci.db" ||
  databaseUrl.startsWith("file:/tmp/") ||
  databaseUrl.includes("/prisma/ci-") ||
  databaseUrl.endsWith("/prisma/ci.db");

const report = {
  capturedAt: new Date().toISOString(),
  candidate: process.env.CELEVENTIC_CI_CANDIDATE || "integration",
  workspace: root,
  sourceCommit: process.env.CELEVENTIC_BUILD_COMMIT || cmd("git rev-parse HEAD"),
  node: {
    expected: expectedNode,
    actual: actualNode,
    engines: pkg.engines ?? null,
    match: actualNode === expectedNode,
  },
  os: {
    platform: process.platform,
    release: os.release(),
    arch: process.arch,
    uname: cmd("uname -a"),
    osRelease: existsSync("/etc/os-release") ? readFileSync("/etc/os-release", "utf8") : null,
  },
  prisma: {
    packageJson: pkg.devDependencies?.prisma ?? pkg.dependencies?.prisma ?? null,
    clientPackageJson: pkg.dependencies?.["@prisma/client"] ?? pkg.devDependencies?.["@prisma/client"] ?? null,
    lockfile: lockPrisma,
    clientLockfile: lockClient,
    installedCli: installedPrisma,
    installedClient,
    cliVersionOutput: prismaCli,
    generatedClientPresent: existsSync(prismaClientDir),
    engineFiles,
  },
  lockfilePresent: existsSync(join(root, "package-lock.json")),
  syntheticCredentials: {
    DATABASE_URL: databaseUrl,
    disposableSqlite,
    NEXTAUTH_SECRET_is_placeholder: process.env.NEXTAUTH_SECRET === "ci-placeholder-not-a-real-secret",
    NEXTAUTH_URL: process.env.NEXTAUTH_URL ?? null,
    productionSecretsRead: false,
  },
};

const failures = [];
if (!report.node.match) failures.push(`Node ${actualNode} != ${expectedNode}`);
if (process.platform !== "linux") failures.push(`platform ${process.platform} is not linux`);
if (!["x64", "arm64"].includes(process.arch)) failures.push(`unsupported arch ${process.arch}`);
if (!report.lockfilePresent) failures.push("package-lock.json missing");
if (!lockPrisma) failures.push("lockfile Prisma CLI version missing");
if (!lockClient) failures.push("lockfile @prisma/client version missing");
if (lockPrisma && installedPrisma && lockPrisma !== installedPrisma) {
  failures.push(`installed prisma ${installedPrisma} != lockfile ${lockPrisma}`);
}
if (lockClient && installedClient && lockClient !== installedClient) {
  failures.push(`installed @prisma/client ${installedClient} != lockfile ${lockClient}`);
}
if (lockPrisma && lockClient && lockPrisma !== lockClient) {
  failures.push(`lockfile prisma ${lockPrisma} != @prisma/client ${lockClient}`);
}
if (lockPrisma && majorMinor(lockPrisma)?.startsWith("6.") !== true) {
  failures.push(`resolved Prisma ${lockPrisma} is not a 6.x runtime compatible with this deployment`);
}
if (!engineFiles.some((name) => name.includes("debian-openssl-3.0.x") || name.includes("linux"))) {
  failures.push("generated Prisma query engine for this Linux runtime is missing");
}
if (!report.syntheticCredentials.disposableSqlite) {
  failures.push("DATABASE_URL is not a disposable CI sqlite placeholder");
}
if (!report.syntheticCredentials.NEXTAUTH_SECRET_is_placeholder) {
  failures.push("NEXTAUTH_SECRET is not the CI placeholder");
}

report.ok = failures.length === 0;
report.failures = failures;

const outFile = join(outDir, "runtime-compat.json");
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ ok: report.ok, outFile, failures, prisma: report.prisma }, null, 2));
if (!report.ok) process.exit(1);
