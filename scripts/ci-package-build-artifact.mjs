#!/usr/bin/env node
/**
 * Package a versioned Next.js runtime bundle.
 *
 * Chosen architecture: keep the current `next start` deployment model and ship a
 * complete runtime directory rather than switching production to standalone
 * output. Standalone tracing is a poor fit for this app's Prisma engines,
 * worker process, and existing rollback procedure, and would require a
 * next.config change plus a fresh compile.
 *
 * The archive contains compiled application files, public/static assets,
 * package metadata, Prisma schema, generated engines, worker sources, and a
 * lockfile so runtime dependencies can be reproduced. It does not contain
 * secrets, databases, uploads, or engineering evidence.
 */
import { createHash } from "node:crypto";
import { execSync } from "node:child_process";
import {
  cpSync,
  createReadStream,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  rmSync,
  statSync,
  symlinkSync,
  unlinkSync,
  writeFileSync,
} from "node:fs";
import { basename, dirname, isAbsolute, join, relative, resolve as pathResolve } from "node:path";
import { pipeline } from "node:stream/promises";
import { parseCliArgs, resolveCandidateWorkspace, resolveOutDir } from "./ci-workspace.mjs";
import { assertRuntimeArtifactCompleteness } from "./ci-artifact-required-files.mjs";

const args = parseCliArgs();
const root = resolveCandidateWorkspace(args.workspace);
const distDirName = String(args.dist || process.env.NEXT_DIST_DIR || ".next-verify");
const distDir = join(root, distDirName);
const outDir = resolveOutDir(root, args.out);
const candidate = process.env.CELEVENTIC_CI_CANDIDATE || "integration";
const bundleNodeModules = String(process.env.CELEVENTIC_CI_BUNDLE_NODE_MODULES || "0") === "1";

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

function cmd(command, cwd = root) {
  return execSync(command, { cwd, encoding: "utf8" }).trim();
}

async function sha256File(path) {
  const hash = createHash("sha256");
  await pipeline(createReadStream(path), hash);
  return hash.digest("hex");
}

function walk(dir, acc = []) {
  if (!existsSync(dir)) return acc;
  for (const name of readdirSync(dir)) {
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) walk(full, acc);
    else acc.push(full);
  }
  return acc;
}

function copyPath(from, to) {
  cpSync(from, to, { recursive: true, dereference: false });
}

/**
 * Node's cpSync rewrites relative node_modules/.bin links into absolute paths
 * that still point at the packaging workspace. Restore relative links so the
 * extracted runtime cannot start from the original tree.
 */
function restoreCopiedNodeModuleSymlinks(sourceRoot, stageRoot) {
  const sourceNm = pathResolve(sourceRoot, "node_modules");
  const stageNm = pathResolve(stageRoot, "node_modules");
  if (!existsSync(stageNm)) return { rewritten: 0, remainingHostLinks: [] };

  let rewritten = 0;
  const remainingHostLinks = [];

  function walkLinks(dir) {
    for (const name of readdirSync(dir)) {
      const full = join(dir, name);
      let st;
      try {
        st = lstatSync(full);
      } catch {
        continue;
      }
      if (st.isSymbolicLink()) {
        const target = readlinkSync(full);
        const absTarget = isAbsolute(target) ? target : pathResolve(dirname(full), target);
        if (absTarget === sourceNm || absTarget.startsWith(`${sourceNm}/`)) {
          const mapped = join(stageNm, relative(sourceNm, absTarget));
          const rel = relative(dirname(full), mapped) || ".";
          unlinkSync(full);
          symlinkSync(rel, full);
          rewritten += 1;
          continue;
        }
        if (isAbsolute(target) || absTarget.startsWith("/tmp/") || absTarget.includes("/home/celeadmin/apps/")) {
          remainingHostLinks.push(`${relative(stageRoot, full)} -> ${target}`);
        }
      } else if (st.isDirectory()) {
        walkLinks(full);
      }
    }
  }

  walkLinks(stageNm);
  return { rewritten, remainingHostLinks };
}

function shouldSkipPublic(src) {
  const rel = relative(join(root, "public"), src).replaceAll("\\", "/");
  if (!rel || rel === ".") return false;
  if (rel === "uploads" || rel.startsWith("uploads/")) {
    return !rel.endsWith(".gitkeep") && rel !== "uploads";
  }
  return false;
}

const buildId = readFileSync(buildIdPath, "utf8").trim();
const sourceCommit = (process.env.CELEVENTIC_BUILD_COMMIT || cmd("git rev-parse HEAD")).trim();
if (!/^[0-9a-f]{40}$/i.test(sourceCommit)) {
  console.error(`invalid source commit: ${sourceCommit}`);
  process.exit(1);
}

const pkg = JSON.parse(readFileSync(join(root, "package.json"), "utf8"));
const lock = JSON.parse(readFileSync(join(root, "package-lock.json"), "utf8"));
const stageName = `runtime-${candidate}-${sourceCommit.slice(0, 12)}-${buildId}`;
const stageDir = join(outDir, stageName);
rmSync(stageDir, { recursive: true, force: true });
mkdirSync(stageDir, { recursive: true });

const requiredRootFiles = [
  "package.json",
  "package-lock.json",
  "next.config.ts",
  "tsconfig.json",
  "postcss.config.mjs",
];
for (const name of requiredRootFiles) {
  const from = join(root, name);
  if (existsSync(from)) copyPath(from, join(stageDir, name));
}

if (existsSync(join(root, "public"))) {
  cpSync(join(root, "public"), join(stageDir, "public"), {
    recursive: true,
    filter: (src) => !shouldSkipPublic(src),
  });
}

mkdirSync(join(stageDir, "prisma"), { recursive: true });
copyPath(join(root, "prisma", "schema.prisma"), join(stageDir, "prisma", "schema.prisma"));
if (existsSync(join(root, "prisma", "celewallet-pg"))) {
  cpSync(join(root, "prisma", "celewallet-pg"), join(stageDir, "prisma", "celewallet-pg"), {
    recursive: true,
    filter: (src) => !src.endsWith(".db") && !src.includes(".db-"),
  });
}
// Product SQLite history, isolated tickets-pg SQL, and additive compatibility
// scripts are required for restore/migrate procedures. The 713e005a artifact
// omitted them; packaging must fail if they are absent after copy.
for (const rel of ["migrations", "tickets-pg", "additive"]) {
  const from = join(root, "prisma", rel);
  if (existsSync(from)) {
    cpSync(from, join(stageDir, "prisma", rel), {
      recursive: true,
      filter: (src) => !src.endsWith(".db") && !src.includes(".db-"),
    });
  }
}

const distSkip = new Set(["cache", "trace", "types", "diagnostics"]);
mkdirSync(join(stageDir, distDirName), { recursive: true });
for (const name of readdirSync(distDir)) {
  if (distSkip.has(name)) continue;
  copyPath(join(distDir, name), join(stageDir, distDirName, name));
}

if (existsSync(join(root, "src"))) {
  cpSync(join(root, "src"), join(stageDir, "src"), {
    recursive: true,
    filter: (src) => !src.includes("/__tests__/") && !src.endsWith(".test.ts") && !src.endsWith(".test.tsx"),
  });
}

mkdirSync(join(stageDir, "scripts"), { recursive: true });
// scripts/ is copied by whitelist, not wholesale. That whitelist previously
// omitted scripts/fixtures/, so packaged runtimes lacked
// scripts/fixtures/edwin-lordina-design.json and live recovery/public paths
// threw ENOENT even though the file is git-tracked.
for (const name of [
  "video-jobs-worker.ts",
  "generate-prisma-clients.sh",
  "ci-relocate-runtime.mjs",
  "ci-workspace.mjs",
  "ci-provision-disposable-sqlite.mjs",
  "ci-artifact-required-files.mjs",
]) {
  const from = join(root, "scripts", name);
  if (existsSync(from)) copyPath(from, join(stageDir, "scripts", name));
}

const fixturesDir = join(root, "scripts", "fixtures");
if (existsSync(fixturesDir)) {
  mkdirSync(join(stageDir, "scripts", "fixtures"), { recursive: true });
  cpSync(fixturesDir, join(stageDir, "scripts", "fixtures"), { recursive: true });
}

assertRuntimeArtifactCompleteness(stageDir, root);

if (existsSync(join(root, ".env.runtime.template"))) {
  copyPath(join(root, ".env.runtime.template"), join(stageDir, ".env.runtime.template"));
}

const prismaClientDir = join(root, "node_modules", ".prisma");
if (existsSync(prismaClientDir)) {
  mkdirSync(join(stageDir, "prisma-generated"), { recursive: true });
  copyPath(prismaClientDir, join(stageDir, "prisma-generated", ".prisma"));
}

if (bundleNodeModules) {
  if (!existsSync(join(root, "node_modules"))) {
    console.error("CELEVENTIC_CI_BUNDLE_NODE_MODULES=1 but node_modules is missing");
    process.exit(1);
  }
  cpSync(join(root, "node_modules"), join(stageDir, "node_modules"), {
    recursive: true,
    filter: (src) => !src.includes("/node_modules/.cache/") && !src.endsWith("/node_modules/.cache"),
  });
  const symlinkRepair = restoreCopiedNodeModuleSymlinks(root, stageDir);
  if (symlinkRepair.remainingHostLinks.length) {
    console.error(
      `refusing to package host-absolute node_modules links: ${symlinkRepair.remainingHostLinks.slice(0, 10).join(", ")}`
    );
    process.exit(1);
  }
  if (symlinkRepair.rewritten) {
    console.error(`[ci-package] restored ${symlinkRepair.rewritten} node_modules symlinks to relative targets`);
  }
}

writeFileSync(
  join(stageDir, "start-runtime.sh"),
  `#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"
export NODE_ENV=production
export NEXT_DIST_DIR="\${NEXT_DIST_DIR:-${distDirName}}"
export PORT="\${PORT:-3000}"
if [[ ! -d node_modules ]]; then
  echo "node_modules missing. Reproduce runtime dependencies with: npm ci" >&2
  echo "Then generate Prisma clients: bash scripts/generate-prisma-clients.sh" >&2
  exit 1
fi
if [[ -d prisma-generated/.prisma && ! -d node_modules/.prisma ]]; then
  mkdir -p node_modules
  cp -a prisma-generated/.prisma node_modules/.prisma
fi
# Persistent customer media is outside the overlay extract. Bind UPLOAD_DIR so
# canonical /uploads/... URLs keep original files. Never copy or replace media.
if [[ -n "\${UPLOAD_DIR:-}" && -d "\$UPLOAD_DIR" ]]; then
  dest="\$ROOT/public/uploads"
  target="\$(readlink -f "\$UPLOAD_DIR")"
  if [[ -L "\$dest" ]]; then
    current="\$(readlink -f "\$dest" || true)"
    if [[ "\$current" != "\$target" ]]; then
      rm -f "\$dest"
      ln -s "\$UPLOAD_DIR" "\$dest"
    fi
  elif [[ ! -e "\$dest" ]]; then
    mkdir -p "\$(dirname "\$dest")"
    ln -s "\$UPLOAD_DIR" "\$dest"
  elif [[ -d "\$dest" && -z "\$(find "\$dest" -type f -print -quit 2>/dev/null)" ]]; then
    rmdir "\$dest" 2>/dev/null || rm -rf "\$dest"
    ln -s "\$UPLOAD_DIR" "\$dest"
  fi
fi
node scripts/ci-relocate-runtime.mjs --workspace "$ROOT" --dist "$NEXT_DIST_DIR"
exec ./node_modules/.bin/next start -H "\${HOST:-127.0.0.1}" -p "$PORT"
`,
  { mode: 0o755 }
);

const forbiddenHits = [];
for (const file of walk(stageDir)) {
  const rel = relative(stageDir, file).replaceAll("\\", "/");
  const base = basename(file);
  if (
    base === ".env" ||
    base.startsWith(".env.") && base !== ".env.runtime.template" ||
    base.endsWith(".db") ||
    base.endsWith(".pem") ||
    rel.startsWith("public/uploads/") && !rel.endsWith(".gitkeep") ||
    rel.includes("/artifacts/")
  ) {
    forbiddenHits.push(rel);
  }
}
if (forbiddenHits.length) {
  console.error(`refusing to package forbidden runtime files: ${forbiddenHits.slice(0, 20).join(", ")}`);
  process.exit(1);
}

const files = walk(stageDir).sort();
const checksums = [];
for (const file of files) {
  checksums.push({
    path: relative(stageDir, file).replaceAll("\\", "/"),
    sha256: await sha256File(file),
    bytes: statSync(file).size,
  });
}

const archiveName = `${candidate}-${sourceCommit.slice(0, 12)}-${buildId}.tar.gz`;
const archivePath = join(outDir, archiveName);
execSync(`tar -C "${outDir}" -czf "${archivePath}" "${stageName}"`, { stdio: "inherit" });
const archiveSha = await sha256File(archivePath);

const prismaLock = lock.packages?.["node_modules/prisma"]?.version ?? lock.dependencies?.prisma?.version ?? null;
const prismaClientLock = lock.packages?.["node_modules/@prisma/client"]?.version ?? null;

const manifest = {
  candidate,
  packaging: "versioned-next-start-runtime",
  standaloneOutput: false,
  sourceCommit,
  sourceCommitShort: sourceCommit.slice(0, 12),
  buildId,
  builtAt: new Date().toISOString(),
  node: process.versions.node,
  platform: process.platform,
  arch: process.arch,
  nextDistDir: distDirName,
  workspace: root,
  bundledNodeModules: bundleNodeModules,
  runtimeDependencies: bundleNodeModules
    ? "contained in artifact node_modules"
    : "reproducibly provided by package-lock.json via npm ci, then prisma generate",
  prisma: {
    packageJson: pkg.devDependencies?.prisma ?? pkg.dependencies?.prisma ?? null,
    clientPackageJson: pkg.dependencies?.["@prisma/client"] ?? pkg.devDependencies?.["@prisma/client"] ?? null,
    lockfile: prismaLock,
    clientLockfile: prismaClientLock,
    schema: "prisma/schema.prisma",
    productMigrations: "prisma/migrations",
    ticketsPg: "prisma/tickets-pg",
    celewalletPg: "prisma/celewallet-pg",
    additiveSql: "prisma/additive",
    generatedEnginesIncluded: existsSync(join(stageDir, "prisma-generated", ".prisma")),
  },
  lockfileSha256: await sha256File(join(root, "package-lock.json")),
  next: pkg.dependencies?.next ?? null,
  osRelease: existsSync("/etc/os-release") ? readFileSync("/etc/os-release", "utf8") : null,
  excluded: [
    "production environment secrets",
    "disposable and customer databases",
    "private keys",
    "customer uploads",
    "development credentials",
    "engineering evidence",
    "Next build cache/trace/types",
  ],
  requiredExternalConfig: [
    "DATABASE_URL pointing at persistent storage outside the artifact",
    "NEXTAUTH_SECRET and other host-only secrets",
    "NEXTAUTH_URL / NEXT_PUBLIC_APP_URL canonical origin",
    "REDIS_URL for production credentials login",
    "optional CELEWALLET_DATABASE_URL for isolated wallet ledger access",
  ],
  persistentDataOutsideArtifact: [
    "DATABASE_URL target",
    "REDIS_URL target",
    "NEXTAUTH_SECRET and other runtime secrets",
    "customer uploads",
  ],
  testResults: process.env.CELEVENTIC_CI_TEST_RESULTS_JSON
    ? JSON.parse(process.env.CELEVENTIC_CI_TEST_RESULTS_JSON)
    : {
        recordedBy: "packager",
        note: "GitHub CI records stage results in the workflow run; local packager proof is labeled separately",
      },
  rollback: {
    deploy: false,
    restoreRequiresVerifiedArtifact: true,
    restoreProcedure: [
      "Keep the current runtime directory and process identity recorded.",
      "Verify artifact SHA-256 against SHA256SUMS.",
      "Extract the previous verified runtime into a new directory.",
      "Point the process at the existing persistent database and secrets.",
      "Start with start-runtime.sh. Do not reset or replace production data.",
    ],
    productionMustRemainUnchangedByThisPipeline: true,
  },
  artifact: {
    archive: archiveName,
    sha256: archiveSha,
    bytes: statSync(archivePath).size,
    fileCount: checksums.length,
    stageDirectory: stageName,
  },
  deploy: false,
  productionSecretsUsed: false,
  retentionDays: Number(process.env.CELEVENTIC_CI_RETENTION_DAYS || 14),
};

writeFileSync(join(outDir, "BUILD_ID"), `${buildId}\n`);
writeFileSync(join(outDir, "SHA256SUMS"), `${archiveSha}  ${archiveName}\n`);
writeFileSync(join(outDir, "runtime-SHA256SUMS.json"), `${JSON.stringify(checksums, null, 2)}\n`);
writeFileSync(join(outDir, "build-manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`);
console.log(JSON.stringify({ ok: true, buildId, archive: archiveName, sha256: archiveSha, packaging: manifest.packaging }, null, 2));
