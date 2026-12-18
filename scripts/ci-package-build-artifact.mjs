#!/usr/bin/env node
/**
 * Package a Next.js production dist into a downloadable CI artifact with
 * SHA-256 checksums, BUILD_ID, and a build manifest. Does not deploy.
 */
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { pipeline } from "node:stream/promises";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const distDirName = process.env.NEXT_DIST_DIR || ".next-verify";
const distDir = join(root, distDirName);
const outDir = process.env.CELEVENTIC_CI_ARTIFACT_DIR || join(root, "ci-artifacts");
const candidate = process.env.CELEVENTIC_CI_CANDIDATE || "integration";

if (!existsSync(distDir)) {
  console.error(`dist dir missing: ${distDir}`);
  process.exit(1);
}

const buildIdPath = join(distDir, "BUILD_ID");
if (!existsSync(buildIdPath)) {
  console.error(`BUILD_ID missing in ${distDir}`);
  process.exit(1);
}

mkdirSync(outDir, { recursive: true });

function cmd(command) {
  return execSync(command, { cwd: root, encoding: "utf8" }).trim();
}

async function sha256File(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

function walk(dir, acc = []) {
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

const buildId = readFileSync(buildIdPath, "utf8").trim();
const sourceCommit = cmd("git rev-parse HEAD");
const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const files = walk(distDir).sort();
const checksums = [];
for (const file of files) {
  checksums.push({
    path: relative(distDir, file).replaceAll("\\", "/"),
    sha256: await sha256File(file),
    bytes: statSync(file).size,
  });
}

const archiveName = `${candidate}-${sourceCommit.slice(0, 12)}-${buildId}.tar.gz`;
const archivePath = join(outDir, archiveName);
execSync(`tar -C "${root}" -czf "${archivePath}" "${distDirName}"`, { stdio: "inherit" });
const archiveSha = await sha256File(archivePath);

const manifest = {
  candidate,
  sourceCommit,
  sourceCommitShort: sourceCommit.slice(0, 12),
  buildId,
  builtAt: new Date().toISOString(),
  node: process.versions.node,
  platform: process.platform,
  arch: process.arch,
  nextDistDir: distDirName,
  prisma: pkg.devDependencies?.prisma ?? pkg.dependencies?.prisma ?? null,
  lockfileSha256: await sha256File(join(root, "package-lock.json")),
  packageLockPrisma: lock.packages?.["node_modules/prisma"]?.version ?? null,
  next: pkg.dependencies?.next ?? null,
  artifact: {
    archive: archiveName,
    sha256: archiveSha,
    bytes: statSync(archivePath).size,
    fileCount: checksums.length,
  },
  deploy: false,
  productionSecretsUsed: false,
  retentionDays: Number(process.env.CELEVENTIC_CI_RETENTION_DAYS || 14),
};

writeFileSync(join(outDir, "BUILD_ID"), `${buildId}\n`);
writeFileSync(join(outDir, "SHA256SUMS"), `${archiveSha}  ${archiveName}\n`);
writeFileSync(join(outDir, "dist-SHA256SUMS.json"), `${JSON.stringify(checksums, null, 2)}\n`);
writeFileSync(join(outDir, "build-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ ok: true, buildId, archive: archiveName, sha256: archiveSha }, null, 2));
