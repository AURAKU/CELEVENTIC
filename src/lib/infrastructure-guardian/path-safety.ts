/**
 * Path classification for every guardian operation that reads or writes a file.
 *
 * Production and developer databases are refused by name and location. A test
 * double that merely shares a protected name (for example
 * /tmp/<rehearsal>/app/prisma/production.db) is permitted only when BOTH the
 * requested path and its resolved real path sit strictly inside a temporary
 * rehearsal base, so a symlink out of /tmp cannot smuggle a live path through.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

function resolveTempBases(): readonly string[] {
  const found = new Set<string>(["/tmp", "/private/tmp"]);
  const tmp = os.tmpdir();
  found.add(path.resolve(tmp));
  try {
    found.add(fs.realpathSync.native(tmp));
  } catch {
    // os.tmpdir() may not exist yet; the unresolved path remains.
  }
  return [...found];
}

/** Includes the platform temp directory. On macOS that is under /var/folders, not /tmp. */
export const DEFAULT_TEMP_REHEARSAL_BASES: readonly string[] = resolveTempBases();

/** Hostinger production application root used by the deploy scripts. */
export const PRODUCTION_APPLICATION_ROOTS: readonly string[] = ["/var/www/celeventic"];

export type GuardedPathClass =
  | "TEMP_REHEARSAL"
  | "PROTECTED_PRODUCTION"
  | "PROTECTED_DEVELOPMENT"
  | "UNPROTECTED"
  | "INVALID";

export interface GuardedPathEvaluation {
  requestedPath: string;
  realPath: string;
  classification: GuardedPathClass;
  reasons: string[];
}

const CONTROL_CHARACTERS = /[\u0000-\u001f\u007f]/;
const DEVELOPMENT_DATABASE = /(^|\/)prisma\/dev\.db(-wal|-shm|-journal)?$/;

export function isStrictlyWithin(child: string, parent: string): boolean {
  const rel = path.relative(parent, child);
  if (rel === "" || path.isAbsolute(rel)) return false;
  return rel !== ".." && !rel.startsWith(`..${path.sep}`);
}

function isStrictlyWithinAny(candidate: string, bases: readonly string[]): boolean {
  return bases.some((base) => isStrictlyWithin(candidate, base));
}

function protectedFindings(p: string): { classification: GuardedPathClass; reason: string }[] {
  const lower = p.replace(/\\/g, "/").toLowerCase();
  const segments = lower.split("/").filter(Boolean);
  const findings: { classification: GuardedPathClass; reason: string }[] = [];

  for (const root of PRODUCTION_APPLICATION_ROOTS) {
    if (lower === root || lower.startsWith(`${root}/`)) {
      findings.push({
        classification: "PROTECTED_PRODUCTION",
        reason: `${p} is inside the Hostinger production application root ${root}`,
      });
    }
  }
  if (segments.some((segment) => segment.includes("production"))) {
    findings.push({
      classification: "PROTECTED_PRODUCTION",
      reason: `${p} contains "production"; production paths are never guardian targets`,
    });
  }
  if (segments.some((segment) => segment.includes("hostinger"))) {
    findings.push({
      classification: "PROTECTED_PRODUCTION",
      reason: `${p} contains "hostinger"; Hostinger paths are never guardian targets`,
    });
  }
  if (DEVELOPMENT_DATABASE.test(lower)) {
    findings.push({
      classification: "PROTECTED_DEVELOPMENT",
      reason: `${p} is a developer prisma/dev.db; tests must create their own temporary databases`,
    });
  }
  return findings;
}

/**
 * Pure classification. `realPath` must come from {@link resolveRealPathForGuard}
 * (or an equivalent injected value in tests).
 */
export function classifyGuardedPath(
  requestedPath: string,
  realPath: string,
  tempBases: readonly string[] = DEFAULT_TEMP_REHEARSAL_BASES
): GuardedPathEvaluation {
  const reasons: string[] = [];
  const invalid = (reason: string): GuardedPathEvaluation => ({
    requestedPath,
    realPath,
    classification: "INVALID",
    reasons: [reason],
  });

  if (!requestedPath || !realPath) return invalid("path is empty");
  if (CONTROL_CHARACTERS.test(requestedPath) || CONTROL_CHARACTERS.test(realPath)) {
    return invalid("path contains control characters");
  }
  if (!path.isAbsolute(requestedPath) || !path.isAbsolute(realPath)) {
    return invalid(`path must be absolute: ${requestedPath}`);
  }

  const normalizedRequest = path.resolve(requestedPath);
  const normalizedReal = path.resolve(realPath);
  const findings = [...protectedFindings(normalizedRequest), ...protectedFindings(normalizedReal)];

  if (
    isStrictlyWithinAny(normalizedRequest, tempBases) &&
    isStrictlyWithinAny(normalizedReal, tempBases)
  ) {
    reasons.push(`${normalizedReal} is inside a temporary rehearsal base (${tempBases.join(", ")})`);
    if (findings.length > 0) {
      reasons.push("protected-looking name accepted only as a temporary test double");
    }
    return { requestedPath, realPath, classification: "TEMP_REHEARSAL", reasons };
  }

  const production = findings.filter((f) => f.classification === "PROTECTED_PRODUCTION");
  if (production.length > 0) {
    return {
      requestedPath,
      realPath,
      classification: "PROTECTED_PRODUCTION",
      reasons: production.map((f) => f.reason),
    };
  }
  const development = findings.filter((f) => f.classification === "PROTECTED_DEVELOPMENT");
  if (development.length > 0) {
    return {
      requestedPath,
      realPath,
      classification: "PROTECTED_DEVELOPMENT",
      reasons: development.map((f) => f.reason),
    };
  }
  return {
    requestedPath,
    realPath,
    classification: "UNPROTECTED",
    reasons: [`${normalizedReal} matches no protected pattern and is outside temporary rehearsal bases`],
  };
}

/**
 * Writes and restores are allowed only inside a temporary rehearsal base.
 * An unprotected path is still refused: this phase has no authorization to
 * create backups, manifests, or restored databases anywhere else.
 */
export function permitsGuardianWrite(evaluation: GuardedPathEvaluation): boolean {
  return evaluation.classification === "TEMP_REHEARSAL";
}

/**
 * Resolves symlinks for the deepest existing ancestor and appends the
 * remainder, so not-yet-created destinations are classified by where they
 * would really land.
 */
export function resolveRealPathForGuard(inputPath: string): string {
  const absolute = path.resolve(inputPath);
  const pending: string[] = [];
  let cursor = absolute;
  for (;;) {
    try {
      const real = fs.realpathSync.native(cursor);
      return pending.length > 0 ? path.join(real, ...pending.reverse()) : real;
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code;
      if (code !== "ENOENT" && code !== "ENOTDIR") throw error;
      const parent = path.dirname(cursor);
      if (parent === cursor) return absolute;
      pending.push(path.basename(cursor));
      cursor = parent;
    }
  }
}

export function evaluateGuardedPath(
  inputPath: string,
  tempBases: readonly string[] = DEFAULT_TEMP_REHEARSAL_BASES
): GuardedPathEvaluation {
  if (!inputPath || !path.isAbsolute(inputPath)) {
    return classifyGuardedPath(inputPath, inputPath, tempBases);
  }
  return classifyGuardedPath(inputPath, resolveRealPathForGuard(inputPath), tempBases);
}
