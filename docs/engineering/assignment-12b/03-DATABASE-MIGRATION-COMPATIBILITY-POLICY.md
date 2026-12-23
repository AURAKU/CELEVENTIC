# 03 — Database migration and compatibility policy

**Status:** IMPLEMENTED — VERIFICATION PENDING  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

## Current providers

| Store | Provider | Schema | Production execution |
|---|---|---|---|
| Primary application | SQLite | `prisma/schema.prisma` | Forbidden without founder approval |
| CeleWallet ledger | PostgreSQL | `prisma/celewallet-pg/schema.prisma` | Forbidden without founder approval |

A provider migration is a separately approved project. This assignment does not migrate SQLite to PostgreSQL.

## Required procedure for every future migration

1. Identify affected tables, records, and dependencies.
2. Assess compatibility with the currently deployed application.
3. Create and verify backups.
4. Rehearse on an isolated production-representative dataset.
5. Validate record counts, identifiers, and relationships.
6. Reconcile financial records and balances.
7. Verify media and credential references.
8. Establish rollback or safe forward-recovery.
9. Obtain founder approval before production execution.
10. Verify production integrity after migration.

## This window

No production migration was executed. Isolated lab SQLite repairs from Assignment 12 remain lab-only. Status of this policy document: **IMPLEMENTED — VERIFICATION PENDING** until a reviewed migration is rehearsed under it.
