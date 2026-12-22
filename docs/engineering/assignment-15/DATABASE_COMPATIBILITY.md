# 5. Database compatibility report

**Production engine:** SQLite file. **Not** migrated to PostgreSQL in this assignment.  
**Authoritative customer data:** `/home/celeadmin/apps/celeventic-production/prisma/production.db`  
**Forbidden:** reset, replace with integration DB, silent engine change, identifier rewrite.

## Production inventory (read-only)

| Item | Value |
|---|---|
| Integrity | ok |
| Foreign key violations | 0 |
| Tables | 264 user tables + `_prisma_migrations` |
| Applied migrations | 42 |
| Last applied | `20261204190000_celeyou_product_classification_and_authenticity` |
| users / events / guests / invitations | 22 / 11 / 648 / 631 |
| guest_passes | 626 |
| digital_business_cards / usernames / NFC devices | 6 / 14 / 7 |
| tickets | 0 |
| payments / wallets / wallet_transactions | 36 / 10 / 18 |
| Aggregate wallet `balance` sum | 2700 (units as stored; not a live-money claim) |
| Aggregate payment `amount` sum | 8727 |
| audit_logs | 8911 |
| user_messages | 0 |

User id set SHA-256 (rehearsal pre-image): `4852748221aa5eda233a3f64c6ed08d1a73b8a58d80169f7a4e9bff9674e4165`

## Drift versus integration

- Production migration folders: 40. Applied rows: 42.
- Integration migration folders: 57. Integration lab DB: **no** `_prisma_migrations`.
- After applying the 18 pending repo migrations to a production copy, **21 integration tables were still missing**, including:
  - MemoryBook: `memory_books` and related
  - CelePalm tables
  - WebAuthn / passkeys / trusted devices
  - `celeme_call_sessions`
  - `authorization_policies`, `security_audit_events`

Those objects existed in the integration lab database without corresponding `prisma/migrations/*/migration.sql` files. Assignment 15 added a local additive migration `20261221123000_release_b_schema_parity` (uncommitted). On an isolated production copy, `migrate deploy` then matched the lab table/column set. Production was not migrated. Gate B is still required before any production apply.

## Compatibility judgement

| Change class | Judgement |
|---|---|
| 18 repo migrations from 2026-12-05 through 2026-12-14 | Additive in SQL review (CREATE TABLE / ADD COLUMN). Rehearsed on a copy. **Not approved for production.** |
| Missing MemoryBook / passkey / palm migrations | Local additive SQL prepared and rehearsed on a copy; **not** production-applied |
| SQLite → Postgres | Out of scope; would need a separate founder plan |
| Copying `integration-test.db` over production | **Prohibited** |

Production application BUILD `998b841` expects the current production schema. Applying integration migrations under the old BUILD is unsafe until a matching application artifact exists.

## 2026-12-22 Workstream 6 refresh (11:52Z)

Read-only. Production was **not** migrated. No `prisma migrate` ran on this pass. Leftover labs were opened with SQLite URI `mode=ro`. No next build.

Live `production.db` `stat`: **19 685 376** bytes, mtime **2026-12-22 01:57:56Z**. This inventory used the latest hourly **backup copy**, which is a consistent SQLite snapshot.

| Item | Latest hourly backup `production-20261222-110008.db` |
|---|---|
| Integrity / FK | ok / 0 |
| Tables | 263 user tables + `_prisma_migrations` (264 non-`sqlite_%` tables) |
| Applied migrations | 42 |
| Last applied | `20261204190000_celeyou_product_classification_and_authenticity` |
| `memory_books` | absent |
| users / events / guests / invitations | 22 / 11 / 648 / 631 |
| guest_passes / tickets | 626 / 0 |
| payments / wallets / wallet_transactions | 36 / 10 / 18 |
| wallet / payment sums | 2700 / 8727 |
| audit_logs | 8912 (2026-12-21 live inventory was 8911) |

The 2026-12-21 table listed “264 user tables + `_prisma_migrations`”. This pass counted 263 user tables excluding `_prisma_migrations`. Treat the counting definition as the difference unless a later live inventory proves a dropped table.

### Leftover isolated rehearsal copies (read-only)

| Lab | Integrity | migrations | users / invitations | user tables excl. `_prisma_migrations` | `memory_books` | last migration |
|---|---|---|---|---|---|---|
| `/tmp/a15-migrate-rehearsal/rehearsal.db` | ok | 60 | 22 / 631 | 303 | absent | `20261214180000_public_billboard_override` |
| `/tmp/a15-migrate-rehearsal-parity/rehearsal.db` | ok | 61 | 22 / 631 | 324 | present (0 rows) | `20261221123000_release_b_schema_parity` |
| `/tmp/a15-restore-lab/restored.db` | ok | 42 | 22 / 631 | — | — | pre-migrate restore of 2026-12-21 hourly |

First leftover lab still matches the documented post-preservation counts (guests 648, guest_passes 626, payments 36 / 8727, wallets 10 / 2700, audit_logs 8911, FK 0). Those copies are the **2026-12-21** production snapshot plus additive SQL. They are **not** a current production replica. `:3020` is not listening.

**Rehearsal this pass:** leftover inspection only. No fresh migrate. Production schema remains the 42-migration set expected by BUILD `998b841`.

Production migrate remains **unauthorized**. Gate B remains required. Recommendation remains **NO-GO**.
