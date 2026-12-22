import { ensureIsolatedSqliteEnv } from "../../isolated-sqlite";

ensureIsolatedSqliteEnv({ markPath: "/tmp/ticket-seat-hold.db", recreate: true });
