import { ensureIsolatedSqliteEnv } from "../../isolated-sqlite";

ensureIsolatedSqliteEnv({ markPath: "/tmp/ticket-http.db", recreate: true });
