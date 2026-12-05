# SQLite DATABASE_URL resolution & migration baselining

**Status:** Engineering procedure (local / Hostinger SQLite). PostgreSQL production uses a different migrate path — see below.  
**Does not** authorize destructive resets or production DB edits.

## 1. Canonical local database

| Item | Value |
|---|---|
| Canonical file | `prisma/dev.db` |
| Correct relative URL | `file:./dev.db` (resolved by Prisma against **schema dir** `prisma/`) |
| Wrong relative URL | `file:./prisma/dev.db` → Prisma looks for `prisma/prisma/dev.db` → **Error 14** |
| Repo-root `./dev.db` | Often a tiny/empty decoy — **do not use** |

Runtime now normalizes via `src/lib/db/resolve-database-url.ts` (absolute `file:` URL, rewrites `./prisma/dev.db`).

Diagnose without secrets:

```bash
npx tsx scripts/diagnose-database-url.ts
CELEVENTIC_LOG_DB_PATH=1 # optional notes on Next boot
```

### Paths with spaces

Absolute `file:/Users/…/Aura Group…/prisma/dev.db` (raw spaces) works.  
`file:///…%20…` (percent-encoded) was observed to fail with Error 14 on this toolchain.  
Optional space-free symlink for lab tools: `ln -sfn "$(pwd)/prisma/dev.db" /tmp/cele-db/dev.db` then `DATABASE_URL=file:/tmp/cele-db/dev.db`.

## 2. Environment precedence

1. Explicit `DATABASE_URL` in process env (shell / CI)  
2. `.env.local` / `.env` loaded by Next  
3. Dev default `file:./dev.db` when `ALLOW_DEV_RUNTIME=1` or non-production and URL missing  
4. Resolver rewrites known-bad relatives → absolute path under `prisma/`

Never commit secrets. For PostgreSQL URLs the diagnostic printer withholds the connection string.

## 3. Prisma P3005 & non-empty databases

`prisma migrate deploy` on an existing SQLite file that was created with `db push` / manual SQL can raise **P3005** (database not empty / history mismatch).

**Safe approach (do not blind-reset):**

1. **Backup** the SQLite file (copy aside).  
2. Run **isolated** integrity: `npx tsx scripts/verify-sqlite-migration-integrity.ts` (temp DB; applies additive SQL folders in order).  
3. Diff required tables against the live DB (`sqlite3 … ".tables"`).  
4. Only if schema objects match migration SQL, record baseline using Prisma’s documented baselining for the **already-applied** migration set — never mark a migration applied without verifying DDL effects.  
5. Prefer **additive** new migrations over editing history.

Manual SQL applications (e.g. lab `executescript` for COM-2) must be reconciled: either the migration folder is the source of truth and the live DB already contains those tables (verify), or re-apply only missing statements transactionally on a backup clone first.

## 3b. Linux remote / AWS compatibility

The resolver is **SQLite-file specific**. On remote Linux or AWS:

- Prefer absolute `file:/var/lib/celeventic/dev.db` (no spaces) or PostgreSQL `postgresql://…`.
- Do **not** rely on macOS path quirks or `/tmp/cele-db` symlinks in production.
- PostgreSQL: leave `DATABASE_URL` untouched by file rewrites (`resolveDatabaseUrl` returns non-file URLs as-is).
- Container WORKDIR must not invent a second empty `dev.db`; mount the volume that owns the canonical file.

This path helper is **not** a substitute for PostgreSQL migrate deploy + rehearsal.

## 4. SQLite (dev/Hostinger) vs PostgreSQL (AWS target)

| Concern | SQLite | PostgreSQL 16 |
|---|---|---|
| URL | `file:…` | `postgresql://…` (Secrets Manager) |
| Migrate | Additive SQL folders; careful P3005 | `migrate deploy` on empty or baselined DB |
| Concurrency | Single writer; in-process ticket gate | Connection pooling / PgBouncer |
| Types | Affinity; booleans as int | Native types; review Decimal/Json |
| Outbox | Same logical table | Same migrations ported / validated in PG lab |
| Media | Local disk today | S3 + CloudFront (AWS-1) |

Clean install rehearsal: empty PG database + full migrate deploy in a **non-production** account only after owner approval to create that account’s resources.

## 5. What not to do

- Do not delete `prisma/dev.db` to “fix” Error 14  
- Do not point production Hostinger at experimental URLs  
- Do not fabricate `_prisma_migrations` rows without DDL verification  
- Do not treat unauthenticated HTTP smoke as DB acceptance
