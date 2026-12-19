#!/usr/bin/env node
/**
 * Relocate Next.js baked absolute workspace paths inside a packaged runtime.
 * Does not start the application and does not read production secrets.
 */
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseCliArgs, resolveCandidateWorkspace } from "./ci-workspace.mjs";

const TEXT_EXT = new Set([".js", ".json", ".mjs", ".cjs", ".map", ".ts", ".txt"]);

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

function extname(path) {
  const idx = path.lastIndexOf(".");
  return idx >= 0 ? path.slice(idx) : "";
}

const args = parseCliArgs();
const root = resolveCandidateWorkspace(args.workspace);
const distDirName = String(args.dist || process.env.NEXT_DIST_DIR || ".next");
const distDir = join(root, distDirName);
const requiredPath = join(distDir, "required-server-files.json");

if (!existsSync(requiredPath)) {
  console.error(`required-server-files.json missing in ${distDir}`);
  process.exit(1);
}

const required = JSON.parse(readFileSync(requiredPath, "utf8"));
const originalAppDir = String(required.appDir || "").trim();
if (!originalAppDir) {
  console.error("required-server-files.json is missing appDir");
  process.exit(1);
}

let rewrittenFiles = 0;
if (originalAppDir !== root) {
  for (const file of walk(distDir)) {
    if (!TEXT_EXT.has(extname(file))) continue;
    const before = readFileSync(file, "utf8");
    if (!before.includes(originalAppDir)) continue;
    writeFileSync(file, before.split(originalAppDir).join(root));
    rewrittenFiles += 1;
  }
}

const relocated = JSON.parse(readFileSync(requiredPath, "utf8"));
relocated.appDir = root;
if (relocated.config && typeof relocated.config === "object") {
  relocated.config.distDir = distDirName;
}
writeFileSync(requiredPath, `${JSON.stringify(relocated, null, 2)}\n`);

console.log(JSON.stringify({
  ok: true,
  workspace: root,
  distDir: distDirName,
  originalAppDir,
  rewrittenFiles,
}, null, 2));
