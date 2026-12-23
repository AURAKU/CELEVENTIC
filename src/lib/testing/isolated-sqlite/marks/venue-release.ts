import { ensureIsolatedSqliteEnv } from "../../isolated-sqlite";

ensureIsolatedSqliteEnv({ markPath: "/tmp/venue-release.db", recreate: true });
