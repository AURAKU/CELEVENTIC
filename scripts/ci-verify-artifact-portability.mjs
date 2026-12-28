#!/usr/bin/env node
/**
 * Extract a packaged runtime into a clean directory and start it using only
 * packaged files plus documented external dependencies. Does not deploy.
 */
import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { createRequire } from "node:module";
import { parseCliArgs, resolveCandidateWorkspace, resolveOutDir } from "./ci-workspace.mjs";
import { assertRuntimeArtifactCompleteness } from "./ci-artifact-required-files.mjs";

const args = parseCliArgs();
const root = resolveCandidateWorkspace(args.workspace);
const outDir = resolveOutDir(root, args.out);
const evidenceDir = resolve(args.evidence || process.env.CELEVENTIC_CI_PORTABILITY_EVIDENCE || join(outDir, "portability"));
mkdirSync(evidenceDir, { recursive: true });

function fail(message, extra = {}) {
  const report = { ok: false, error: message, ...extra };
  writeFileSync(join(evidenceDir, "portability-report.json"), `${JSON.stringify(report, null, 2)}\n`);
  console.error(JSON.stringify(report, null, 2));
  process.exit(1);
}

function sha256File(path) {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

async function sleep(ms) {
  await new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
}

async function waitFor(url, timeoutMs) {
  const start = Date.now();
  let last = null;
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url, { redirect: "manual" });
      return res;
    } catch (error) {
      last = error;
      await sleep(500);
    }
  }
  throw last || new Error(`timeout waiting for ${url}`);
}

function cookieHeader(res) {
  const raw = typeof res.headers.getSetCookie === "function" ? res.headers.getSetCookie() : [];
  return raw.map((item) => item.split(";")[0]).join("; ");
}

const manifestPath = join(outDir, "build-manifest.json");
if (!existsSync(manifestPath)) fail(`missing build manifest: ${manifestPath}`);
const manifest = JSON.parse(readFileSync(manifestPath, "utf8"));
const archivePath = join(outDir, manifest.artifact.archive);
if (!existsSync(archivePath)) fail(`missing archive: ${archivePath}`);
const archiveSha = sha256File(archivePath);
if (archiveSha !== manifest.artifact.sha256) {
  fail("archive checksum mismatch", { archiveSha, expected: manifest.artifact.sha256 });
}

const extractRoot = mkdtempSync(join(tmpdir(), "celeventic-runtime-"));
execFileSync("tar", ["-xzf", archivePath, "-C", extractRoot], { stdio: "inherit" });
const stageName = manifest.artifact.stageDirectory;
const runtimeDir = join(extractRoot, stageName);
if (!existsSync(join(runtimeDir, "start-runtime.sh"))) {
  fail("extracted runtime is missing start-runtime.sh", { runtimeDir });
}
try {
  assertRuntimeArtifactCompleteness(runtimeDir, root);
} catch (error) {
  fail(error instanceof Error ? error.message : String(error), { runtimeDir });
}
if (runtimeDir.startsWith(root)) {
  fail("extract directory is inside the original workspace", { runtimeDir, root });
}

const originalNodeModules = resolve(root, "node_modules");
if (!existsSync(join(runtimeDir, "node_modules"))) {
  execFileSync("npm", ["ci"], { cwd: runtimeDir, stdio: "inherit", env: { ...process.env, NODE_ENV: "development" } });
  execFileSync("bash", ["scripts/generate-prisma-clients.sh"], {
    cwd: runtimeDir,
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: "file:/tmp/celeventic-portability-generate.db",
      CELEWALLET_DATABASE_URL:
        process.env.CELEWALLET_DATABASE_URL ||
        "postgresql://celewallet_ci:ci-celewallet-placeholder@127.0.0.1:55432/celewallet_generate_placeholder",
    },
  });
}
if (resolve(runtimeDir, "node_modules") === originalNodeModules) {
  fail("extracted runtime is using the original repository node_modules");
}
if (lstatSync(join(runtimeDir, "node_modules")).isSymbolicLink()) {
  fail("extracted runtime node_modules is a symlink");
}
const nextBin = join(runtimeDir, "node_modules", ".bin", "next");
if (!existsSync(nextBin)) fail("extracted runtime is missing node_modules/.bin/next");
const nextBinReal = realpathSync(nextBin);
if (!nextBinReal.startsWith(`${resolve(runtimeDir)}/`)) {
  fail("extracted next binary resolves outside the packaged runtime", {
    nextBinReal,
    runtimeDir,
  });
}

const prohibited = [];
function walkExtract(dir) {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, name.name);
    if (name.isDirectory()) {
      if (name.name === "node_modules" || name.name === ".git") continue;
      walkExtract(full);
      continue;
    }
    const rel = full.slice(runtimeDir.length + 1).replaceAll("\\", "/");
    if (
      name.name === ".env" ||
      (name.name.startsWith(".env.") && name.name !== ".env.runtime.template") ||
      name.name.endsWith(".db") ||
      name.name.endsWith(".pem") ||
      name.name.endsWith(".key") ||
      rel.includes("production.db") ||
      rel.startsWith("public/uploads/") && !rel.endsWith(".gitkeep")
    ) {
      prohibited.push(rel);
    }
  }
}
walkExtract(runtimeDir);
if (prohibited.length) {
  fail("extracted archive contains prohibited files", { prohibited: prohibited.slice(0, 20) });
}

const dbPath = join(extractRoot, "portability.db");
execFileSync("node", ["scripts/ci-provision-disposable-sqlite.mjs", "--workspace", runtimeDir, "--db", dbPath], {
  cwd: runtimeDir,
  stdio: "inherit",
});

const requireFromRuntime = createRequire(join(runtimeDir, "package.json"));
const bcrypt = requireFromRuntime("bcryptjs");
const password = "portability-test-pass-12";
const passwordHash = bcrypt.hashSync(password, 12);
const now = new Date().toISOString();
const customerEmail = "portability.customer@example.test";
const adminEmail = "portability.admin@example.test";
const seedSql = `
INSERT INTO users (id, email, passwordHash, name, role, status, isVerified, emailVerified, onboardingCompletedAt, createdAt, updatedAt)
VALUES
  ('portcust000000000000000001', '${customerEmail}', '${passwordHash}', 'Portability Customer', 'ORGANIZER', 'ACTIVE', 1, '${now}', '${now}', '${now}', '${now}'),
  ('portadmin00000000000000001', '${adminEmail}', '${passwordHash}', 'Portability Admin', 'ADMIN', 'ACTIVE', 1, '${now}', '${now}', '${now}', '${now}');
`;
execFileSync("sqlite3", [dbPath], { input: seedSql, stdio: ["pipe", "pipe", "pipe"] });

const port = String(process.env.CELEVENTIC_PORTABILITY_PORT || "3020");
if (["3000", "3001"].includes(port)) fail(`refusing to bind portability server to reserved port ${port}`);
const redisUrl = String(process.env.REDIS_URL || "").trim();
if (!redisUrl) {
  fail("REDIS_URL is required. Production credentials login fails closed without Redis; do not weaken that control.");
}
const origin = `http://127.0.0.1:${port}`;
const logPath = join(evidenceDir, "runtime-start.log");
const child = spawn("bash", ["start-runtime.sh"], {
  cwd: runtimeDir,
  env: {
    ...process.env,
    NODE_ENV: "production",
    NEXT_DIST_DIR: manifest.nextDistDir,
    PORT: port,
    HOST: "127.0.0.1",
    DATABASE_URL: `file:${dbPath}`,
    NEXTAUTH_SECRET: "portability-placeholder-not-a-real-secret",
    NEXTAUTH_URL: origin,
    NEXT_PUBLIC_APP_URL: origin,
    AUTH_TRUST_HOST: "true",
    REDIS_URL: redisUrl,
    CELEME_CALLS_ENABLED: "false",
  },
  stdio: ["ignore", "pipe", "pipe"],
});
const logs = [];
child.stdout.on("data", (chunk) => logs.push(chunk.toString()));
child.stderr.on("data", (chunk) => logs.push(chunk.toString()));

const checks = {};
try {
  const healthRes = await waitFor(`${origin}/api/health`, 90000);
  const health = await healthRes.json();
  checks.startup = healthRes.status === 200 && health.ok === true;
  checks.health = health;
  checks.buildId = health?.build?.buildId === manifest.buildId;
  if (!checks.startup) fail("health endpoint did not become healthy", { health, logs: logs.join("").slice(-4000) });
  if (!checks.buildId) fail("health BUILD_ID does not match packaged BUILD_ID", { health, expected: manifest.buildId });

  const loginRes = await fetch(`${origin}/auth/login`);
  const loginHtml = await loginRes.text();
  checks.authPage = loginRes.status === 200 && /sign in|email|password/i.test(loginHtml);

  const staticMatch = loginHtml.match(/\/_next\/static\/[^"' ]+/);
  if (!staticMatch) fail("login page did not reference a Next static asset");
  const staticRes = await fetch(`${origin}${staticMatch[0]}`);
  checks.staticAsset = { path: staticMatch[0], status: staticRes.status, ok: staticRes.ok };

  const publicRes = await fetch(`${origin}/manifest.json`);
  checks.publicAsset = { path: "/manifest.json", status: publicRes.status, ok: publicRes.ok };

  const protectedRes = await fetch(`${origin}/dashboard`, { redirect: "manual" });
  const location = protectedRes.headers.get("location") || "";
  checks.protectedRoute = {
    status: protectedRes.status,
    location,
    redirectedToLogin: /\/auth\/login/.test(location),
    localhostLeak: /localhost:3001|https:\/\/localhost/.test(location),
  };

  async function login(email) {
    const csrfRes = await fetch(`${origin}/api/auth/csrf`);
    const csrfCookies = cookieHeader(csrfRes);
    const csrf = await csrfRes.json();
    const body = new URLSearchParams({
      csrfToken: csrf.csrfToken,
      identifier: email,
      password,
      callbackUrl: `${origin}/dashboard`,
      json: "true",
    });
    const loginPost = await fetch(`${origin}/api/auth/callback/credentials`, {
      method: "POST",
      headers: {
        "content-type": "application/x-www-form-urlencoded",
        cookie: csrfCookies,
      },
      body,
      redirect: "manual",
    });
    const sessionCookies = [csrfCookies, cookieHeader(loginPost)].filter(Boolean).join("; ");
    const sessionRes = await fetch(`${origin}/api/auth/session`, { headers: { cookie: sessionCookies } });
    const session = await sessionRes.json();
    return { status: loginPost.status, session, cookies: sessionCookies };
  }

  const customerLogin = await login(customerEmail);
  checks.customerLogin = {
    status: customerLogin.status,
    email: customerLogin.session?.user?.email || null,
    ok: customerLogin.session?.user?.email === customerEmail,
  };
  const customerDash = await fetch(`${origin}/dashboard`, {
    headers: { cookie: customerLogin.cookies },
    redirect: "manual",
  });
  checks.customerDashboard = { status: customerDash.status, location: customerDash.headers.get("location") };

  const adminLogin = await login(adminEmail);
  checks.adminLogin = {
    status: adminLogin.status,
    email: adminLogin.session?.user?.email || null,
    ok: adminLogin.session?.user?.email === adminEmail,
  };
  const adminPage = await fetch(`${origin}/admin`, {
    headers: { cookie: adminLogin.cookies },
    redirect: "manual",
  });
  checks.adminAccess = { status: adminPage.status, location: adminPage.headers.get("location") };
  const customerAdmin = await fetch(`${origin}/admin`, {
    headers: { cookie: customerLogin.cookies },
    redirect: "manual",
  });
  checks.customerAdminRejected = {
    status: customerAdmin.status,
    location: customerAdmin.headers.get("location"),
    rejected: customerAdmin.status === 307 || customerAdmin.status === 302 || customerAdmin.status === 303,
  };

  const csrfRes = await fetch(`${origin}/api/auth/csrf`);
  const csrf = await csrfRes.json();
  const invalidPost = await fetch(`${origin}/api/auth/callback/credentials`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      cookie: cookieHeader(csrfRes),
    },
    body: new URLSearchParams({
      csrfToken: csrf.csrfToken,
      identifier: customerEmail,
      password: "wrong-password",
      json: "true",
    }),
    redirect: "manual",
  });
  const invalidSession = await fetch(`${origin}/api/auth/session`, { headers: { cookie: cookieHeader(invalidPost) } });
  checks.invalidCredentials = {
    status: invalidPost.status,
    session: await invalidSession.json(),
  };

  const openMaps = execFileSync("bash", ["-lc", `ls -l /proc/${child.pid}/cwd; (command -v lsof >/dev/null && lsof -p ${child.pid} || true)`], {
    encoding: "utf8",
  });
  checks.processCwd = openMaps.split("\n")[0] || null;
  checks.originalRepoOpen = openMaps.includes(root) && !openMaps.includes(runtimeDir);
  writeFileSync(join(evidenceDir, "process-files.txt"), openMaps);

  let worker = { attempted: false };
  if (existsSync(join(runtimeDir, "scripts", "video-jobs-worker.ts")) && existsSync(join(runtimeDir, "node_modules", ".bin", "tsx"))) {
    worker.attempted = true;
    const workerProc = spawn("./node_modules/.bin/tsx", ["scripts/video-jobs-worker.ts"], {
      cwd: runtimeDir,
      env: {
        ...process.env,
        NODE_ENV: "production",
        DATABASE_URL: `file:${dbPath}`,
        NEXTAUTH_SECRET: "portability-placeholder-not-a-real-secret",
        JOB_WORKER_TICK_MS: "60000",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });
    await sleep(4000);
    worker.alive = workerProc.exitCode === null;
    workerProc.kill("SIGTERM");
    await sleep(1000);
    if (workerProc.exitCode === null) workerProc.kill("SIGKILL");
    worker.stopped = true;
  }
  checks.worker = worker;
} catch (error) {
  writeFileSync(logPath, logs.join(""));
  child.kill("SIGTERM");
  fail(error instanceof Error ? error.message : String(error), { logs: logs.join("").slice(-4000), checks });
}

child.kill("SIGTERM");
await sleep(1500);
if (child.exitCode === null) child.kill("SIGKILL");
checks.shutdown = true;
writeFileSync(logPath, logs.join(""));

const failures = [];
if (!checks.startup) failures.push("startup");
if (!checks.buildId) failures.push("BUILD_ID");
if (!checks.authPage) failures.push("auth page");
if (!checks.staticAsset?.ok) failures.push("static asset");
if (!checks.publicAsset?.ok) failures.push("public asset");
if (!checks.protectedRoute?.redirectedToLogin) failures.push("protected route");
if (checks.protectedRoute?.localhostLeak) failures.push("localhost redirect leak");
if (!checks.customerLogin?.ok) failures.push("customer login");
if (!checks.adminLogin?.ok) failures.push("admin login");
if (!checks.customerAdminRejected?.rejected) failures.push("admin rejection");
if (checks.originalRepoOpen) failures.push("process opened original repository");
if (checks.worker?.attempted && !checks.worker?.alive) failures.push("worker start");

const report = {
  ok: failures.length === 0,
  failures,
  archive: manifest.artifact.archive,
  sha256: archiveSha,
  buildId: manifest.buildId,
  sourceCommit: manifest.sourceCommit,
  extractRoot,
  runtimeDir,
  originalWorkspace: root,
  port,
  checks,
  capturedAt: new Date().toISOString(),
};
writeFileSync(join(evidenceDir, "portability-report.json"), `${JSON.stringify(report, null, 2)}\n`);
console.log(JSON.stringify(report, null, 2));
if (!report.ok) process.exit(1);

if (process.env.CELEVENTIC_CI_KEEP_PORTABILITY_EXTRACT !== "1") {
  rmSync(extractRoot, { recursive: true, force: true });
}
