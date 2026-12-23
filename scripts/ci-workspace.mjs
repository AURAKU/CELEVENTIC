/**
 * Resolve and validate an explicit CI candidate workspace.
 * Scripts must not infer the repository root from their own copied location.
 */
import { existsSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";

const REQUIRED_FILES = ["package.json", "package-lock.json", "prisma/schema.prisma"];
const FORBIDDEN_WORKSPACES = [
  "/home/celeadmin/apps/celeventic-production",
];

export function parseCliArgs(argv = process.argv) {
  const parsed = {};
  for (let i = 2; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (!next || next.startsWith("--")) {
      parsed[key] = true;
      continue;
    }
    parsed[key] = next;
    i += 1;
  }
  return parsed;
}

export function resolveCandidateWorkspace(explicit) {
  const raw = String(
    explicit ||
      process.env.CELEVENTIC_CI_WORKSPACE ||
      process.cwd()
  ).trim();
  if (!raw) {
    throw new Error("candidate workspace path is empty");
  }
  const root = resolve(raw);
  if (!isAbsolute(root)) {
    throw new Error(`candidate workspace must resolve to an absolute path: ${raw}`);
  }
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`candidate workspace is not a directory: ${root}`);
  }
  if (FORBIDDEN_WORKSPACES.includes(root)) {
    throw new Error(`refusing to package or verify the live production workspace: ${root}`);
  }
  for (const relative of REQUIRED_FILES) {
    if (!existsSync(join(root, relative))) {
      throw new Error(`candidate workspace missing ${relative}: ${root}`);
    }
  }
  return root;
}

export function resolveOutDir(root, explicit) {
  return resolve(explicit || process.env.CELEVENTIC_CI_ARTIFACT_DIR || join(root, "ci-artifacts"));
}
