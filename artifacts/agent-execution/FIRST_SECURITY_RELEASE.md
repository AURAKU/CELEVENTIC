# First production-compatible security release (NOT DEPLOYED)

Status: PREPARED — awaiting founder approval. Do not deploy.

## Exact commit for the security slice

Use the already-verified credentials login limiter only:

- Commit: `bf9afa2d75b855b529a181444159f0228328a527`
- Subject: Throttle credentials sign-in before the password check so production cannot accept unlimited guesses when the shared limiter is down.
- Parent baseline for live: production `998b84157e110792693b12e3f72f402127d695ec`

Do not ship the whole `integration/post-hetzner-migration` branch onto production.

Companion security commits that stay on the integration branch until a later approved slice (not this first release):

- `eb11a868` MemoryBook scrypt + Hubtel/Flutterwave `timingSafeEqual`
- `3a68bcd5` legacy QR verify event binding tests
- `a21236e5` seating `qrToken` exposure tests

## Acceptance evidence already on record

- `npx tsx --test src/lib/auth/__tests__/credentials-login-limit.test.ts` — 8 passed
- Without Redis, production mode fail-closes password sign-in (intentional)

## Required configuration before deploy

1. Set `REDIS_URL` on `celeventic.service` (for example `redis://127.0.0.1:6379`).
2. Confirm Redis answers PING and the app process can connect.
3. Green integrity CI / typecheck on the exact release tree that includes `bf9afa2d`.
4. systemd deploy procedure (below), not pm2 scripts.

## Backup before any restart

```bash
sudo systemctl status celeventic.service
# copy the production app tree and SQLite file to a dated backup path owned by celeadmin
# do not print DATABASE_URL
```

## Rollback

Restore the previous unit and build of `998b84157e110792693b12e3f72f402127d695ec`. Do not leave Redis unset if the limiter binary remains installed — that fail-closes sign-in.

## Explicit exclusions

Schema migrations, MemoryBook tables, homepage launcher, studio commits, live tickets, CelePay/CeleWallet flags.
