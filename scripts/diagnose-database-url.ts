/**
 * Print resolved SQLite path / non-file diagnostic without leaking secrets.
 *
 *   npx tsx scripts/diagnose-database-url.ts
 *   DATABASE_URL='file:./prisma/dev.db' npx tsx scripts/diagnose-database-url.ts
 */
import fs from "node:fs";
import { resolveDatabaseUrl } from "../src/lib/db/resolve-database-url";

const resolved = resolveDatabaseUrl(process.env.DATABASE_URL, { ensureLocalDefault: true });

console.log("diagnostic:", resolved.diagnostic);
for (const n of resolved.notes) console.log("note:", n);

if (resolved.absolutePath) {
  const exists = fs.existsSync(resolved.absolutePath);
  console.log("exists:", exists);
  if (exists) {
    const st = fs.statSync(resolved.absolutePath);
    console.log("size_bytes:", st.size);
  }
  const rootDb = "dev.db";
  if (fs.existsSync(rootDb)) {
    console.log(
      "warning: repo-root ./dev.db exists (",
      fs.statSync(rootDb).size,
      "bytes) — Prisma schema DB is prisma/dev.db"
    );
  }
} else {
  console.log("provider: non-sqlite (details withheld)");
}
