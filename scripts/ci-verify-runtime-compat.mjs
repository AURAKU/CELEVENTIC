#!/usr/bin/env node
/**
 * Record Ubuntu / Node / Prisma / architecture compatibility for a CI candidate.
 * Uses only process and lockfile facts. Does not deploy or read production secrets.
 */
import { execSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = process.env.CELEVENTIC_CI_ARTIFACT_DIR || join(root, "ci-artifacts");
mkdirSync(outDir, { recursive: true });

function cmd(command) {
  try {
    return execSync(command, { cwd: root, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
  } catch (error) {
    return `ERROR: ${error instanceof Error ? error.message : String(error)}`;
  }
}

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const expectedNode = "24.23.0";
const actualNode = process.versions.node;
const prismaCli = cmd("npx prisma --version");
const prismaClientDir = join(root, "node_modules", ".prisma", "client");
const engineFiles = existsSync(prismaClientDir)
  ? cmd(`ls -1 "${prismaClientDir}"`).split("\n").filter((name) => name.includes("query_engine") || name.endsWith(".node"))
  : [];

const report = {
  capturedAt: new Date().toISOString(),
  candidate: process.env.CELEVENTIC_CI_CANDIDATE || "integration",
  sourceCommit: cmd("git rev-parse HEAD"),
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
    lockfile: lock.packages?.["node_modules/prisma"]?.version ?? lock.dependencies?.prisma?.version ?? null,
    cliVersionOutput: prismaCli,
    generatedClientPresent: existsSync(prismaClientDir),
    engineFiles,
  },
  lockfilePresent: existsSync(join(root, "package-lock.json")),
  syntheticCredentials: {
    DATABASE_URL: process.env.DATABASE_URL === "file:ci.db",
    NEXTAUTH_SECRET_is_placeholder: process.env.NEXTAUTH_SECRET === "ci-placeholder-not-a-real-secret",
    NEXTAUTH_URL: process.env.NEXTAUTH_URL ?? null,
    productionSecretsRead: false,
  },
};

const failures = [];
if (!report.node.match) failures.push(`Node ${actualNode} != ${expectedNode}`);
if (process.platform !== "linux") failures.push(`platform ${process.platform} is not linux`);
if (!["x64", "arm64"].includes(process.arch)) failures.push(`unsupported arch ${process.arch}`);
if (report.prisma.packageJson !== "6.19.3") failures.push(`prisma package ${report.prisma.packageJson} != 6.19.3`);
if (!report.lockfilePresent) failures.push("package-lock.json missing");
if (!report.syntheticCredentials.DATABASE_URL) failures.push("DATABASE_URL is not the CI sqlite placeholder");
if (!report.syntheticCredentials.NEXTAUTH_SECRET_is_placeholder) {
  failures.push("NEXTAUTH_SECRET is not the CI placeholder");
}

report.ok = failures.length === 0;
report.failures = failures;

const outFile = join(outDir, "runtime-compat.json");
writeFileSync(outFile, `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify({ ok: report.ok, outFile, failures }, null, 2));
if (!report.ok) process.exit(1);
