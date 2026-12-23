# Isolated database rehearsal — founder approval

**Status: ISOLATED COPY EXECUTED 2026-12-14 — LIVE NOT APPLIED**

A disposable SQLite `.backup` of live `production.db` was rehearsed under `/tmp/celeventic-db-rehearsal-20261214T112659Z/`. All 17 pending migrations applied on that copy only. Critical customer/financial/QR/CeleYou row counts were unchanged. Live `prisma/production.db` was not written. Applying the same migrations to the live file remains a **separate** founder approval.

Evidence logs (no customer DB in git): `artifacts/agent-execution/db-rehearsal-20261214T112659Z/`.

## What would be rehearsed on a copy only

Cited from `artifacts/founder-audit/20261213T155354Z/08_DATABASE_AND_ARCHITECTURE_AUDIT.md` (the 17 names that exist only in the integration tree). `DB_MIGRATION_REHEARSAL_PLAN.md` and `DB_REMEDIATION_PLAN.md` say `prisma migrate deploy` on a disposable copy would apply these directories, and would not re-run the four edited migrations:

- `20261205160000_celeme_safety_blocks_reports`
- `20261205183000_celeme_message_attachments`
- `20261205190000_cm1_celeme_and_celepocket`
- `20261205200000_cp2_memory_cp3_tasks`
- `20261205210000_cp3_task_reminders`
- `20261205220000_com1_tix1_foundations`
- `20261205230000_celeme_thread_read_states`
- `20261205240000_com2_catalog_tix2_venues`
- `20261205250000_cp4_local_calendar`
- `20261205260000_com3_saved_products`
- `20261210180000_celerewards_points`
- `20261210200000_celefind_recovery_marks`
- `20261210210000_celepay_payment_intents`
- `20261210213000_celepocket_preferences_autonomy`
- `20261210220000_celefind_devices`
- `20261211012000_commerce_unpaid_orders`
- `20261211020000_commerce_sandbox_checkout`

MemoryBook has no migration file. The closed audit states that no `migration.sql` under `prisma/migrations` contains `memory_book`. The header of `DB_PROPOSED_CHANGES/20261213_memory_book_tables.sql` says `PROPOSAL ONLY. Not in prisma/migrations. Not applied.` That script is a separate reviewed proposal, not part of `prisma/migrations`. `DB_REMEDIATION_PLAN.md` says `migrate deploy` cannot create those tables. The header of `20261213_celeyou_foreign_keys.sql` uses the same proposal banner. `migrate deploy` will not add those foreign keys.

## 13 missing columns (cited from the closed audit, not re-measured)

`08_DATABASE_AND_ARCHITECTURE_AUDIT.md` quotes 13 `missing_production_column` rows from `DB_SCHEMA_COMPARISON.csv`. This pass did not re-measure them:

- `ecosystem_user_privacy_settings.shareOnlinePresence`
- `tickets.offerClass`, `tickets.inventoryState`, `tickets.isComplimentary`, `tickets.maxPerOrder`, `tickets.salesStartAt`, `tickets.salesEndAt`, `tickets.eligibilityJson`
- `user_messages.attachmentId`, `user_messages.replyToMessageId`, `user_messages.deliveredAt`, `user_messages.editedAt`, `user_messages.deletedAt`

## Checksum mismatch (cited, not redone)

The closed audit says four applied migration files differ from stored checksums, and that Prisma 6.19.3 `migrate deploy` did not stop for that condition on an isolated empty database. `DB_MIGRATION_REHEARSAL_PLAN.md` records that probe as `/tmp/db002-prisma-probe/probe.db`. `DB_REMEDIATION_PLAN.md` says a forward migration is not required for Prisma 6.19.3 deploy to proceed past those files. That observation was on an empty probe database, not on production.

## Production boundary

Production stays `998b841`. Do not run `deploy-production-sqlite.sh` or `deploy-vps.sh`. `DB_MIGRATION_REHEARSAL_PLAN.md` states that no production migration, deploy, or service restart is part of this plan. If a copy fails, delete the copy. Do not replace `prisma/production.db`.

## Decision requested

Approve or refuse a rehearsal on a disposable copy. Applying to `prisma/production.db` is a second, separate approval.
