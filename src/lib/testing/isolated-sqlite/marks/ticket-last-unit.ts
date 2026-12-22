import { ensureIsolatedSqliteEnv } from "../../isolated-sqlite";

ensureIsolatedSqliteEnv({ markPath: "/tmp/ticket-last-unit.db", recreate: true });
