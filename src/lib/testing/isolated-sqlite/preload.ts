/**
 * Node --import preload: provision disposable sqlite before any test module loads Prisma.
 * Requires CELEVENTIC_ISOLATED_SQLITE_MARK=/absolute/path.db
 */
import { ensureIsolatedSqliteEnv } from "../isolated-sqlite";

const mark = (process.env.CELEVENTIC_ISOLATED_SQLITE_MARK ?? "").trim();
if (!mark) {
  throw new Error("CELEVENTIC_ISOLATED_SQLITE_MARK is required for isolated-sqlite preload");
}

ensureIsolatedSqliteEnv({ markPath: mark, recreate: true });
