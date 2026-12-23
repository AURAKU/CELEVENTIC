# 6. Migration rehearsal results

**When:** 2026-12-21T11:18Z, then schema-parity follow-up the same day  
**Target:** isolated copies under `/tmp/a15-migrate-rehearsal/` and `/tmp/a15-migrate-rehearsal-parity/`  
**Source copy:** hourly backup `production-20261221-110008.db`  
**Live production.db:** not opened for write. Post-check migrations still **42**, users **22**, `memory_books` absent.  
**Side effects:** rehearsal process did not start production workers, webhooks, or payment providers.

## First rehearsal (repo migrations only)

`DATABASE_URL=file:/tmp/a15-migrate-rehearsal/rehearsal.db npx prisma migrate deploy`  
Exit 0. Eighteen migrations applied. Record preservation held. **21 tables** and `user_messages.forwardedFromMessageId` were still missing versus the integration lab schema.

## Second rehearsal (additive parity migration)

Prepared, **not applied to production**: `prisma/migrations/20261221123000_release_b_schema_parity/migration.sql`

Fresh copy `/tmp/a15-migrate-rehearsal-parity/rehearsal.db`. `prisma migrate deploy` applied the previous 18 plus `20261221123000_release_b_schema_parity`. Exit 0.

| Check | Result |
|---|---|
| Tables vs integration lab | match, excluding `_prisma_migrations` |
| Column gaps vs integration lab | none |
| users / invitations | 22 / 631 |
| user id SHA-256 | `4852748221aa5eda233a3f64c6ed08d1a73b8a58d80169f7a4e9bff9674e4165` |
| wallet / payment sums | 2700 / 8727 |
| `_prisma_migrations` | 42 → 61 |
| integrity / FK | ok / 0 |
| live production | still 42 migrations; no `memory_books` |

This proves additive DDL can reach lab schema parity on a production **copy**. It is **not** Gate B approval.

## Current production BUILD against the migrated copy

The running production BUILD `GeUDPVA1srqOZmr7GsAjB` was started on loopback `:3020` with `DATABASE_URL` pointing at the migrated copy. Live `:3001` was not restarted.

| Probe | Result |
|---|---|
| `/api/health` | 200, same BUILD_ID |
| `/` | 200 |
| `/auth/login` | 200 |
| `/invite/aaron-essuman-789a5187` | 200 |
| Live production migrations after test | still 42 |

The isolated `:3020` process was stopped. This is additive-schema boot evidence for the **current** production BUILD only. It is not Release B acceptance and not a public cutover.

## Pre / post preservation

| Metric | Pre | Post |
|---|---|---|
| users | 22 | 22 |
| user id SHA-256 | `4852748221aa5eda233a3f64c6ed08d1a73b8a58d80169f7a4e9bff9674e4165` | same |
| events | 11 | 11 |
| guests | 648 | 648 |
| invitations / uniqueLinks | 631 / 631 | 631 / 631 |
| guest_passes | 626 | 626 |
| digital_business_cards | 6 | 6 |
| payments / amount sum | 36 / 8727 | 36 / 8727 |
| wallets / balance sum | 10 / 2700 | 10 / 2700 |
| audit_logs | 8911 | 8911 |
| `_prisma_migrations` | 42 | 60 |
| integrity / FK | ok / 0 | ok / 0 |
| `events.publicBillboardOverride` | absent | present |

## What rehearsal did **not** prove

- Schema parity with integration lab (21 tables still missing).
- Application boot of production BUILD against the migrated copy.
- Application boot of a Release B BUILD (no BUILD exists).
- CeleWallet PostgreSQL migration.
- Media file migration.
- Production execution.

**Gate B:** rehearsal evidence is ready for founder review. Production migrate remains **unauthorized**.

## 2026-12-22 refresh

The closing “did not prove” list above is leftover from the **first** rehearsal. It contradicts the later sections of this same file and would mislead a founder if read alone.

Corrected reading of the 2026-12-21 isolated work:

| Claim in the leftover list | Actual 2026-12-21 evidence |
|---|---|
| Schema parity with integration lab (21 tables still missing) | True only after repo migrations alone. After uncommitted `20261221123000_release_b_schema_parity` on a fresh copy, table/column set matched the lab. Production was **not** migrated. |
| Application boot of production BUILD against the migrated copy | Production BUILD `GeUDPVA1srqOZmr7GsAjB` booted on loopback `:3020` against the migrated copy. Live `:3001` was not restarted. `:3020` is not listening on 2026-12-22. |
| `_prisma_migrations` 42 → 60 | That count is the first rehearsal (18 repo migrations). The parity rehearsal recorded 42 → **61**. |

Still **not** proven: Release B BUILD boot (no BUILD exists), CeleWallet PostgreSQL migration, media file migration, production execution.

This 2026-12-22 pass did **not** re-open `production.db` with SQLite, did **not** re-run migrate, and did **not** apply anything to production. Gate B remains required. Recommendation remains **NO-GO** for production schema migrate.
