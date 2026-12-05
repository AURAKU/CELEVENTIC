import { createIsolatedTestDatabase } from "@/services/celeyou-production/__tests__/test-db-helper";

export const isolatedSqlite = createIsolatedTestDatabase("cw-pg16-accept-");
process.env.DATABASE_URL = isolatedSqlite.databaseUrl;
