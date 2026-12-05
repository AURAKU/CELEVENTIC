# CeleYou Production Hub — Production SQLite Migration Preparation

> **Status: PREPARED ONLY. NOT EXECUTED.**
> No command in this document has been run against `prisma/production.db` (which does not exist on the development
> machine and has never been accessed). Execution requires explicit administrator approval and must be performed on the
> production host by an authorised operator following `docs/ops/SQLITE-DEPLOYMENT-SAFETY.md`.
> This phase deliberately does **not** introduce a PostgreSQL migration.

---

## 1. Scope of the schema change

Delta between `main` and `feature/celeyou-production-hub` for `prisma/`:

| Artifact | Change |
|---|---|
| `prisma/migrations/20261203180000_celeyou_production_hub/migration.sql` | **New.** 24 `CREATE TABLE` statements plus indexes. **0** `ALTER TABLE`, **0** `DROP`. |
| `prisma/schema.prisma` | +776 lines (new models). 2 lines changed on existing models (relation back-references only; they produce **no SQL**). |

Properties that make this safe for a live SQLite database:
- **Purely additive.** No existing table or column is altered, renamed or dropped.
- New tables reference existing `users` (and similar) by foreign key; they add no constraints to existing tables.
- Passes `npm run migrations:validate:sqlite` (no SQLite-incompatible constructs, no non-constant `ADD COLUMN` defaults).
- An **idempotent, additive** applier already exists: `scripts/sql/apply-celeyou-production-sqlite.ts`
  (`CREATE TABLE/INDEX IF NOT EXISTS`, then `PRAGMA integrity_check`). It never overwrites the DB and never drops anything.

Not part of this migration: the proposed registry-evidence tables (see `HARDWARE_REGISTRY_AUDIT.md`) — a later,
separate additive migration.

## 2. Pre-flight (all on a COPY, never the live file first)

1. Record the deployed commit and the target commit. Confirm the target contains only the intended migration directory.
2. Take a consistent backup on the production host (`sqlite3 prisma/production.db ".backup '/path/backup-YYYYMMDDTHHMMSSZ.db'"`;
   do not `cp` a WAL-mode database while the app is writing). Record size and SHA-256.
3. `PRAGMA integrity_check;` and `PRAGMA foreign_key_check;` on the backup. Both must be clean (`ok` / empty).
4. Copy the backup to a staging path and run, **against the copy**:
   - `CELEVENTIC_PROD_DB_COPY=<copy> npm run migrations:test:sqlite`
   - `npx tsx scripts/sql/apply-celeyou-production-sqlite.ts <copy>`
   - `PRAGMA integrity_check;`, `PRAGMA foreign_key_check;`, row counts of every pre-existing table (must be unchanged).
5. Run the application smoke tests (§5) against the migrated copy with `DATABASE_URL=file:<copy>`.
6. Confirm disk headroom (≥ 2× DB size), single-writer topology (PM2 `celeventic` is `instances: 1`, `fork`), and a rollback window.

### Rehearsal evidence (development copy only — 2026-12-04)

The additive applier was rehearsed on a **temporary `.backup` copy of `prisma/dev.db`** (a development database, not production):

| Check | Result |
|---|---|
| Pre-existing tables compared (row counts before vs after) | 235 tables, **identical** |
| `PRAGMA integrity_check` before / after | `ok` / `ok` |
| `PRAGMA foreign_key_check` before / after | 0 / 0 violations |
| `production_*` tables | 3 before → 25 after (the applier uses `CREATE TABLE IF NOT EXISTS`, so tables already present were left as-is) |
| Second apply (idempotency) | succeeded, no change |
| `npm run migrations:validate:sqlite` | OK — 37 migration files, no SQLite incompatibilities |
| `npm run migrations:test:sqlite` | All passed (clean baseline + `migrate deploy`; partial-failure recovery); production-copy step skipped (no `CELEVENTIC_PROD_DB_COPY` provided) |

This is rehearsal evidence only. It does not replace running §2 against a real backup of the production file on the production host.

## 3. Execution order (production, once approved)

1. Announce the maintenance window; stop **only** the `celeventic` process (never `pm2 restart all`; the video worker is separate).
2. Final backup (§2.2) taken *after* the app is stopped; verify integrity.
3. Deploy the target commit **with the feature flags below OFF**.
4. Apply the migration with the additive applier (`apply-celeyou-production-sqlite.ts prisma/production.db`) or `prisma migrate deploy`
   — pick one method and record which. Do **not** run `prisma db push` against production.
5. `PRAGMA integrity_check;`, `PRAGMA foreign_key_check;`, compare pre-existing table counts to §2.4 baseline.
6. Start the app; run smoke tests (§5).
7. Enable Production Hub for SUPER_ADMIN only, then widen by role.

## 4. Feature flags / blast-radius controls

- Production Hub is admin-only (`SUPER_ADMIN` / production operational roles). Keep it unlinked from customer UI until acceptance.
- Simulator adapter is **blocked** when `NODE_ENV=production`; verify at runtime that no workstation reports `isSimulated`.
- No Connect workstation is paired to production until the physical acceptance checklist passes on staging.
- Hardware write operations remain gated by the backend default-deny gate (`src/lib/celeyou-production/device-gate.ts`).

## 5. Smoke tests after migration

- Existing product paths unchanged: sign-in, event pages, ticket checkout, RSVP, gifts (the paths that write the same SQLite file).
- `/admin/celeyou/production` and each sub-page return 200 with no console errors (the Phase 9 browser sweep can be reused).
- `GET /api/admin/celeyou/production/workstations` lists zero workstations until one is deliberately paired.
- Seed defaults (`ensureProductionHubBaselineDefaults`) run once and are idempotent.
- `PRAGMA integrity_check` stays `ok` after 15 minutes of live traffic; WAL checkpoints normally.

## 6. Rollback

| Situation | Action |
|---|---|
| Migration fails midway | Stop the app; restore the pre-migration backup (`.backup`/file copy with app stopped); verify integrity; redeploy previous commit. |
| App regresses but data is fine | Redeploy previous commit. The new tables are unused by older code and can stay (additive). |
| Data corruption suspected | Restore backup; **do not** attempt manual repair on the live file. |

Because the migration is additive, "code rollback without data rollback" is a valid and low-risk option.

## 7. Integrity checks to capture as evidence

`PRAGMA integrity_check`, `PRAGMA foreign_key_check`, `PRAGMA journal_mode` (expect `wal`), table-count diff, backup SHA-256,
output of the applier, timestamp and operator name. Store in the deployment record, **not** in the repository.

## 8. Explicitly out of scope

- Any PostgreSQL migration or provider change.
- Migrating existing customer data into Production Hub tables.
- Touching, copying or reading `prisma/production.db` from the development workstation.
