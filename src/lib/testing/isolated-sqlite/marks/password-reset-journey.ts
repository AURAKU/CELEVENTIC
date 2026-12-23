import { randomBytes } from "node:crypto";
import { ensureIsolatedSqliteEnv } from "../../isolated-sqlite";

/**
 * Provision a per-process disposable sqlite file before Prisma loads.
 * Concurrent workers must not recreate or share `/tmp/next1529-reset.db`.
 */
const env = process.env as { NODE_ENV?: string };
env.NODE_ENV = "production";

const markPath = `/tmp/next1529-reset/${process.pid}-${randomBytes(4).toString("hex")}.db`;

export const isolatedPasswordResetJourney = ensureIsolatedSqliteEnv({
  markPath,
  recreate: true,
});
