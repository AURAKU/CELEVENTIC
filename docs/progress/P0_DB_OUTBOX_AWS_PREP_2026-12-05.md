# P0 DB resolution, outbox acceptance, AWS/MOB prep — 2026-12-05

**Actual HEAD before this work:** `4ec65cfc` (reported `e5e4f064` is ancestor).  
**Branch:** `feature/celeventic-unified-ecosystem`

## Status correction vs older checkpoint tables

| Product | Actual on branch (implemented ≠ accepted ≠ deployed) |
|---|---|
| CeleMarket | COM-1 **and** COM-2/COM-3 code on feature (`4ec65cfc`) |
| CeleTickets | TIX-1 **and** TIX-2/3/4 shells on feature (`4ec65cfc`) |
| CelePocket | CP-1–3 implemented; CP-4/5 **prep only** |
| CeleMe | CM-1–3 + outbox/read-state reliability; CM-4 still gated |

## P0 — Database URL

- Root cause of lab Error 14: `DATABASE_URL=file:./prisma/dev.db` resolves against schema dir → missing `prisma/prisma/dev.db`; plus percent-encoded absolute paths.  
- Fix: `resolve-database-url.ts` + `prisma.ts` normalization to absolute `prisma/dev.db`.  
- Docs: `docs/architecture/SQLITE_DATABASE_URL_AND_BASELINE.md`  
- Tool: `npx tsx scripts/diagnose-database-url.ts`

## Migration integrity

- `verify-sqlite-migration-integrity.ts` extended with COM-2/TIX-2 tables + folder `20261205240000_com2_catalog_tix2_venues`.  
- Baselining rules documented — **no blind reset**, no unverified `_prisma_migrations` rows.

## Durable events

- Existing outbox integration test retained (dedupe, cursor replay, DLQ, SSE cap).  
- Added: persistence ≠ delivery (`PENDING` until published) + tenant channel isolation.

## AWS / MOB / CP

- `AWS1_TRANSITION_CHECKLIST_2026-12-05.md` — preparation only, no provision  
- `MOB1_LIGHTWEIGHT_CONTINUATION.md` — no heavy installs  
- CP-4/5 remain architecture prep (`CELEPOCKET_CP4_CP5_PREP.md`) — not implemented as live calendar/email

## Not done / not claimed

- Owner AWS account registration (human)  
- Authenticated browser acceptance  
- Production deploy / main merge / Hostinger changes  
- COM-4 / TIX-5+ / CM-4 calling / Phase 10.3
