#!/usr/bin/env node
/**
 * Verifies that the native hardware modules load under ELECTRON's runtime (its own ABI), headlessly.
 * No window is opened, no workstation is paired, no reader is touched.
 *
 * Usage:
 *   node scripts/verify-native-runtime.cjs                       # development tree (desktop/node_modules)
 *   node scripts/verify-native-runtime.cjs --packaged <path>     # a packaged build: .app bundle, .exe, or unpacked dir
 *
 * Exit code 0 only if every REQUIRED module loads. `@pokusew/pcsclite` is required (it is ABI-specific);
 * the N-API modules are reported and also required unless --allow-optional-missing is passed.
 */
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

const MODULES = ["@pokusew/pcsclite", "node-hid", "serialport", "usb"];
const args = process.argv.slice(2);
const packagedIdx = args.indexOf("--packaged");
const allowOptionalMissing = args.includes("--allow-optional-missing");

function fail(msg) {
  console.error("VERIFY FAILED: " + msg);
  process.exit(1);
}

function resolvePackagedExecutable(p) {
  const abs = path.resolve(p);
  if (!fs.existsSync(abs)) fail(`packaged path not found: ${abs}`);
  if (abs.endsWith(".app")) {
    const macos = path.join(abs, "Contents", "MacOS");
    const exe = fs.readdirSync(macos)[0];
    return { exe: path.join(macos, exe), resources: path.join(abs, "Contents", "Resources") };
  }
  if (fs.statSync(abs).isFile()) return { exe: abs, resources: path.join(path.dirname(abs), "resources") };
  // unpacked dir (win-unpacked / linux-unpacked)
  const exe = fs.readdirSync(abs).find((f) => /\.exe$/i.test(f) || f === "celeyou-connect-desktop" || f === "ceyou-connect");
  if (!exe) fail(`no executable found in ${abs}`);
  return { exe: path.join(abs, exe), resources: path.join(abs, "resources") };
}

let exe;
let moduleBase;
let mode;
if (packagedIdx > -1) {
  const target = args[packagedIdx + 1];
  if (!target) fail("--packaged requires a path");
  const r = resolvePackagedExecutable(target);
  exe = r.exe;
  moduleBase = path.join(r.resources, "app.asar", "node_modules");
  mode = "packaged";
} else {
  const desktopDir = path.resolve(__dirname, "..");
  const agentDir = path.join(desktopDir, "node_modules", "@celeyou", "connect-agent");
  if (!fs.existsSync(agentDir)) fail("agent is not installed in desktop/node_modules. Run `npm ci` in apps/celeyou-connect/desktop.");
  if (fs.lstatSync(agentDir).isSymbolicLink()) {
    fail(
      "desktop/node_modules/@celeyou/connect-agent is a SYMLINK to ../agent. The desktop (Electron ABI) and the standalone agent (Node ABI) would then share one set of native binaries and break each other. Run `npm ci` in desktop/ (desktop/.npmrc sets install-links=true so the agent is copied)."
    );
  }
  // Native modules are hoisted into desktop/node_modules by npm.
  exe = require("electron");
  moduleBase = path.join(desktopDir, "node_modules");
  mode = "development";
}

const probe = `
const path = require("path");
const base = process.env.CELEYOU_PROBE_BASE;
const mods = ${JSON.stringify(MODULES)};
const out = { electron: process.versions.electron || null, node: process.versions.node, abi: process.versions.modules, platform: process.platform, arch: process.arch, results: {} };
for (const m of mods) {
  try { require(path.join(base, m)); out.results[m] = { ok: true }; }
  catch (e) { out.results[m] = { ok: false, error: String(e && e.message || e).split("\\n")[0].slice(0, 200) }; }
}
process.stdout.write("CELEYOU_PROBE " + JSON.stringify(out) + "\\n");
`;
const probeFile = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "celeyou-probe-")), "probe.js");
fs.writeFileSync(probeFile, probe);

const run = spawnSync(exe, [probeFile], {
  env: { ...process.env, ELECTRON_RUN_AS_NODE: "1", CELEYOU_PROBE_BASE: moduleBase },
  encoding: "utf8",
  timeout: 60_000,
});
fs.rmSync(path.dirname(probeFile), { recursive: true, force: true });

const line = (run.stdout || "").split("\n").find((l) => l.startsWith("CELEYOU_PROBE "));
if (!line) fail(`probe produced no result (exit ${run.status}). stderr: ${(run.stderr || "").slice(0, 300)}`);
const out = JSON.parse(line.slice("CELEYOU_PROBE ".length));

console.log(`mode=${mode} electron=${out.electron} node=${out.node} abi=${out.abi} ${out.platform}-${out.arch}`);
let bad = 0;
for (const m of MODULES) {
  const r = out.results[m];
  const required = m === "@pokusew/pcsclite" || !allowOptionalMissing;
  console.log(`  ${r.ok ? "OK  " : "FAIL"} ${m}${r.ok ? "" : "  -> " + r.error}`);
  if (!r.ok && required) bad++;
}
if (bad) {
  console.error(`\n${bad} required native module(s) failed to load under Electron ABI ${out.abi}.`);
  console.error("Rebuild with `npm run rebuild:native` (development) or rebuild the installer; do not distribute this build.");
  process.exit(1);
}
console.log("NATIVE RUNTIME OK");
