# Phase 10.2G — remote acceptance execution prep

**Gate:** Phase 10.3 remains **CLOSED**. No live money. No production DB changes.

## Preserved sandbox

- PostgreSQL 16 ledger via `CELEWALLET_DATABASE_URL` (isolated from app SQLite/Postgres).
- Redis required for production fail-closed rate limits; sandbox lab may use dedicated Redis.

## Remote execution checklist (operator machine with PG16 + Redis)

```bash
# 1) Load sandbox env only (never live*)
source scripts/celewallet-pg16-env.sh

# 2) Enterprise suite (30)
npx tsx --test src/services/celewallet/__tests__/postgres16-enterprise-acceptance.integration.test.ts

# 3) Optional benchmark
npx tsx scripts/celewallet-pg16-benchmark.ts

# 4) Browser acceptance (isolated temp DB — see scripts/celewallet-browser-acceptance.ts)
#    Requires display / Playwright browsers already installed remotely.
```

## Infrastructure-independent improvements (safe on feature branch)

- Consumer unavailable / readiness honesty panels (UX-1E).
- Admin command surfaces that do not fabricate balances.
- Fail-closed live* flags unchanged.

## Blockers for 10.3

- Regulatory approval
- Operational runbooks + monitoring
- Financial regression suite green on staging infra
- Explicit operator expenditure approval for AWS if hosted there
