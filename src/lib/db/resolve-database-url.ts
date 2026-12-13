import fs from "node:fs";
import path from "node:path";

export type ResolvedDatabaseUrl = {
  /** Value written to process.env.DATABASE_URL (never log for non-file URLs). */
  url: string;
  /** Absolute filesystem path when SQLite file URL; otherwise null. */
  absolutePath: string | null;
  /** Safe diagnostic label (no credentials). */
  diagnostic: string;
  /** Corrections applied for common misconfiguration. */
  notes: string[];
};

function stripQuery(fileUrl: string): { base: string; query: string } {
  const q = fileUrl.indexOf("?");
  if (q === -1) return { base: fileUrl, query: "" };
  return { base: fileUrl.slice(0, q), query: fileUrl.slice(q) };
}

/**
 * Prisma resolves relative `file:./…` URLs against the **schema directory**
 * (`prisma/`), not `process.cwd()`.
 *
 * Common Error 14 causes on this repo:
 * - `file:./prisma/dev.db` → looks for `prisma/prisma/dev.db` (missing)
 * - Creating an empty `./dev.db` at repo root (cwd) while the real DB is
 *   `prisma/dev.db`
 * - Over-encoding absolute paths (`file:///…%20…`) — Prisma/libsql rejects them;
 *   use a raw absolute `file:/Users/…/prisma/dev.db` (spaces allowed) or a
 *   space-free symlink such as `/tmp/cele-db/dev.db`
 */
export function resolveDatabaseUrl(
  raw: string | undefined | null,
  opts?: { cwd?: string; schemaDir?: string; ensureLocalDefault?: boolean }
): ResolvedDatabaseUrl {
  const cwd = opts?.cwd ?? process.cwd();
  const schemaDir = opts?.schemaDir ?? path.join(cwd, "prisma");
  const notes: string[] = [];
  let url = (raw ?? "").trim();

  if (!url) {
    if (opts?.ensureLocalDefault === false) {
      return {
        url: "",
        absolutePath: null,
        diagnostic: "missing",
        notes: ["DATABASE_URL empty"],
      };
    }
    url = "file:./dev.db";
    notes.push("defaulted to schema-relative file:./dev.db");
  }

  if (!url.startsWith("file:")) {
    return {
      url,
      absolutePath: null,
      diagnostic: "non-file (postgres/other) — path not printed",
      notes,
    };
  }

  const { base, query } = stripQuery(url);
  let filePart = base.slice("file:".length);
  // Normalize file:///abs and file:/abs
  if (filePart.startsWith("///")) filePart = filePart.slice(2); // -> /abs
  else if (filePart.startsWith("//") && !filePart.startsWith("///")) {
    // file://hostname/path — unusual for local sqlite; keep as-is
  }

  // Decode accidental percent-encoding so we can re-emit a Prisma-friendly URL
  if (/%[0-9A-Fa-f]{2}/.test(filePart)) {
    try {
      const decoded = decodeURIComponent(filePart);
      if (decoded !== filePart) {
        notes.push("decoded percent-encoded sqlite path (Prisma rejects %20 form)");
        filePart = decoded;
      }
    } catch {
      /* keep */
    }
  }

  const canonicalSchemaDb = path.join(schemaDir, "dev.db");

  // Map known wrong relatives onto the canonical schema DB
  const normalizedRel = filePart.replace(/^\.\//, "");
  if (
    !filePart.startsWith("/") &&
    (normalizedRel === "prisma/dev.db" ||
      normalizedRel === path.join("prisma", "dev.db") ||
      normalizedRel.endsWith(`${path.sep}prisma${path.sep}dev.db`))
  ) {
    notes.push(
      "rewrote file:./prisma/dev.db → absolute prisma/dev.db (schema-relative ./prisma/dev.db would miss)"
    );
    const abs = canonicalSchemaDb;
    return {
      url: `file:${abs}${query}`,
      absolutePath: abs,
      diagnostic: `sqlite:${abs}`,
      notes,
    };
  }

  let absolutePath: string;
  if (filePart.startsWith("/")) {
    absolutePath = path.normalize(filePart);
  } else {
    // Schema-relative (Prisma semantics)
    absolutePath = path.normalize(path.join(schemaDir, filePart.replace(/^\.\//, "")));
    notes.push("resolved relative file URL against prisma/ schema directory");
  }

  // Prefer absolute file: URL so cwd cannot silently select a different file
  if (!filePart.startsWith("/")) {
    notes.push("normalized to absolute file: URL for process-independent resolution");
  }

  // Warn if root cwd empty db exists alongside real schema db
  const cwdDb = path.join(cwd, "dev.db");
  if (
    absolutePath === canonicalSchemaDb &&
    fs.existsSync(cwdDb) &&
    fs.existsSync(canonicalSchemaDb)
  ) {
    try {
      const cwdSize = fs.statSync(cwdDb).size;
      const schemaSize = fs.statSync(canonicalSchemaDb).size;
      if (cwdSize > 0 && cwdSize < schemaSize / 2) {
        notes.push(
          `warning: repo-root dev.db (${cwdSize} bytes) is not the schema DB (${schemaSize} bytes) — ignore root file`
        );
      }
    } catch {
      /* ignore */
    }
  }

  return {
    url: `file:${absolutePath}${query}`,
    absolutePath,
    diagnostic: `sqlite:${absolutePath}`,
    notes,
  };
}

/** Apply resolution onto process.env.DATABASE_URL (idempotent). */
export function applyResolvedDatabaseUrlEnv(
  env: NodeJS.ProcessEnv = process.env
): ResolvedDatabaseUrl {
  const allowDev =
    env.NODE_ENV !== "production" || env.ALLOW_DEV_RUNTIME === "1";
  const resolved = resolveDatabaseUrl(env.DATABASE_URL, {
    ensureLocalDefault: allowDev,
  });
  if (resolved.url) env.DATABASE_URL = resolved.url;
  return resolved;
}
