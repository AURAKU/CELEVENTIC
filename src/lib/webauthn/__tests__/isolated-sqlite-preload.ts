import { createIsolatedTestDatabase } from "@/services/celeyou-production/__tests__/test-db-helper";

export const isolatedSqlite = createIsolatedTestDatabase("webauthn-accept-");
process.env.DATABASE_URL = isolatedSqlite.databaseUrl;
process.env.NEXTAUTH_URL = process.env.NEXTAUTH_URL || "http://localhost:3000";
process.env.NEXT_PUBLIC_APP_URL = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
