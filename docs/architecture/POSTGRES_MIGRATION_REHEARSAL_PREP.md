# PostgreSQL 16 migration rehearsal — preparation (no production cutover)

**Provider today:** Prisma `provider = "sqlite"` (Hostinger / local).  
**Target:** PostgreSQL 16 on AWS (dev → staging → prod after acceptance).

## Audit checklist

| Area | Action |
|---|---|
| `schema.prisma` | Dual-path or cutover provider change only in a dedicated PR after rehearsal PASS |
| Migrations | Additive SQL folders under `prisma/migrations/` — verify PG type diffs (Boolean, Decimal, Json) |
| Raw SQL | Grep `$queryRaw` / `sqlite_master` — gate behind provider or replace with Prisma |
| Transactions | SQLite single-writer vs PG pool — ticket gates / inventory must remain correct |
| Constraints | Unique / FK / partial indexes — validate on PG |
| Path helpers | `resolve-database-url` must no-op for `postgresql://` |

## Rehearsal procedure (empty PG → optional data load)

1. Snapshot source counts (identities, tickets, orders, media refs, wallet ledgers).  
2. `pg_dump` / export pipeline TBD — **do not** pipe production into laptop.  
3. Create empty `celeventic_rehearsal` database.  
4. `DATABASE_URL=postgresql://… npx prisma migrate deploy`.  
5. Load transformed data (tooling to be authored on AWS-5).  
6. Verify: PK preservation, FK integrity, QR tokens unchanged, public slugs, media URLs, financial book totals.  
7. Rollback drill: drop rehearsal DB; restore from dump.  

## Continuity requirements

- Customer CeleID / email / phone  
- Public event & storefront URLs  
- QR / NFC link targets  
- Invitation & ticket credentials  
- Vendor, subscription, financial records  
- Media object keys (S3 mapping later)

## Explicit non-actions

- No Hostinger provider flip  
- No production `migrate deploy` from this doc  
- No fabricated reconciliation reports
