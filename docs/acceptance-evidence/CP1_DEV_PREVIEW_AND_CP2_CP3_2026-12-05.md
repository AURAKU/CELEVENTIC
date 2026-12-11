# CelePocket CP-1 preview + CP-2/CP-3 evidence — 2026-12-05

## Environment

- Branch: `feature/celeventic-unified-ecosystem`
- Preview flag: `NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW=true` in **gitignored** `.env.local` only
- Production / global flag: **not enabled** (default `celeaiPreview: false`)
- DB: local SQLite `prisma/dev.db` — additive SQL for `celepocket_memories`, `celepocket_memory_audits`, `celepocket_tasks`
- Prisma `migrate deploy` returns P3005 on non-empty local DB (expected); additive SQL applied manually

## CP-1 checklist (dev preview)

| Item | Status |
|---|---|
| Onboarding | Implemented |
| Persistent identity | Implemented |
| Custom name / personality / voice / language | Implemented |
| Memory consent | Implemented |
| Permissions / quiet hours / proactivity | Implemented |
| Trust Centre | Implemented |
| Account isolation | userId-scoped profile |
| Configuration persistence | PUT `/api/v2/celepocket/profile` |
| Production global enable | **Blocked / not done** |

## CP-2 / CP-3 automated evidence

Command:

```bash
DATABASE_URL="file:$PWD/prisma/dev.db" \
NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW=true \
npx tsx --test src/services/celepocket/__tests__/cp2-memory-cp3-tasks.test.ts
```

Result: **PASS** — consent enforcement, CRUD, isolation, export, disable/purge, task idempotency.

## CM-1–3 local acceptance (Priority B)

```bash
DATABASE_URL="file:$PWD/prisma/dev.db" \
npx tsx --test \
  src/services/messages/__tests__/cm1-two-party-messaging.test.ts \
  src/services/messages/__tests__/cm1-security-acceptance.test.ts \
  src/lib/ecosystem/__tests__/cm1-celeme-capabilities.test.ts
```

Result: **PASS** (dual-account send/reply/react/prefs; presence default off; unauthorized group admin blocked; foreign DM empty; CM-4 remains 501).

**Not claimed:** full browser acceptance, realtime outbox on every environment, production deploy.

## Screenshots

Authenticated browser screenshots **not captured in this run** (operator session / disk constraints). Functional API+service evidence above stands; UI wired under `/dashboard/celepocket` Memory and Tasks tabs.
