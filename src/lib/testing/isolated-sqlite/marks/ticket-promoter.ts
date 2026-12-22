import { ensureIsolatedSqliteEnv } from "../../isolated-sqlite";

ensureIsolatedSqliteEnv({ markPath: "/tmp/ticket-promoter.db", recreate: true });
