# First production-compatible security release (NOT DEPLOYED)

Status: PREPARED — awaiting founder approval. Do not deploy.

Consolidated readiness: `artifacts/agent-execution/RELEASE_READINESS_REPORT.md`

## Verified reference baselines

| Role | Commit |
|------|--------|
| Integration CI baseline (do not deploy whole branch) | `7eca5527c14eebdc33fb60edcb11218f442ed14c` — CI #122 success |
| Live production | `998b84157e110792693b12e3f72f402127d695ec` |
| **Security payload** | `a1e5115191c540f8664ecda2897480accd060e43` |
| **Proposed deploy tip (local)** | `e9af3102703a93b3aebf197f913b31ad49ff5bec` on `release/production-origin-security` (CI workflows + typecheck fix; push blocked) |

## Exact commits in the security slice (`998b8415..a1e51151`)

1. `1053d367` — pin customer URLs to the canonical production origin  
2. `287352c2` — pin Prisma to the version production is running  
3. `a1e51151` — Throttle credentials sign-in before the password check (`bf9afa2d` cherry-picked onto the release branch)

Do not ship the whole `integration/post-hetzner-migration` branch onto production.

Companion security commits that stay on the integration branch until a later approved slice (not this first release):

- `eb11a868` MemoryBook scrypt + Hubtel/Flutterwave `timingSafeEqual`
- `3a68bcd5` legacy QR verify event binding tests
- `a21236e5` seating `qrToken` exposure tests

## Acceptance evidence already on record

- `npx tsx --test src/lib/auth/__tests__/credentials-login-limit.test.ts` — 8 passed (integration and RC trees)
- Without Redis, production mode fail-closes password sign-in (intentional)
- Isolated DB rehearsal 2026-12-14: 17 migrations on disposable copy; customer/QR/CeleYou/financial counts unchanged; live DB untouched

## Database

This security-only RC has **zero** prisma schema/migration diffs vs live production. Do **not** apply the 17 integration migrations.

## Required configuration before deploy

1. Set `REDIS_URL` on `celeventic.service` (for example `redis://127.0.0.1:6379`).
2. Confirm Redis answers PING and the app process can connect.
3. Green integrity CI / typecheck on the exact release tree that includes `a1e51151`.
4. systemd deploy procedure (below), not pm2 scripts.
5. Publish `a1e51151` to GitHub (currently local; one push attempt failed publickey).

## Backup before any restart

```bash
sudo systemctl status celeventic.service
# SQLite .backup of production.db to a dated path owned by celeadmin
# copy the production app tree
# do not print DATABASE_URL
```

## Rollback

Restore the previous unit and build of `998b84157e110792693b12e3f72f402127d695ec`. Do not leave Redis unset if the limiter binary remains installed — that fail-closes sign-in.

## Explicit exclusions

Schema migrations on the live file, MemoryBook tables, homepage launcher, studio commits, live tickets, CelePay/CeleWallet flags.
