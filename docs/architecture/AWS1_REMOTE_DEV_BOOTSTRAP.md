# AWS remote development bootstrap (Linux) — preparation only

**Do not provision** until owner completes AWS-1 registration, MFA, and billing alarms.  
**Do not** copy production secrets or customer databases into this lab.

## Supported lab shape

| Item | Target |
|---|---|
| OS | **Ubuntu 22.04 LTS** (or 24.04 LTS) x86_64 |
| Node.js | **20.20.2+** (repo `engines.node`); prefer Node 20 LTS via nodesource/nvm |
| Package manager | **npm** (lockfile committed); optional `corepack enable` |
| Branch | `feature/celeventic-unified-ecosystem` |
| Database | **PostgreSQL 16** (dev instance) |
| Cache / bus | **Redis 7.x** |
| Playwright | `npx playwright install --with-deps` (chromium) |
| Resources | ≥4 vCPU, ≥8 GiB RAM, ≥40 GiB free disk (MacBook disk is insufficient for builds) |

Amazon Linux 2023 is acceptable if Node 20 + Postgres 16 clients are installed equivalently.

## System packages (Ubuntu 22.04)

```bash
sudo apt-get update
sudo apt-get install -y git curl build-essential python3 \
  postgresql-client redis-tools \
  libnss3 libatk-bridge2.0-0 libdrm2 libxkbcommon0 libgbm1 libasound2
# Node 20 LTS (example)
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt-get install -y nodejs
node -v && npm -v
```

## Git + branch

```bash
git clone <REPO_URL> celeventic && cd celeventic
git fetch origin
git checkout feature/celeventic-unified-ecosystem
git pull --ff-only origin feature/celeventic-unified-ecosystem
git rev-parse HEAD   # record tip for evidence
```

Use deploy keys or HTTPS with a **dev-only** credential — never production Hostinger keys.

## Environment (no production secrets)

```bash
cp .env.example .env.local   # if present; otherwise create
# Required (examples — values from Secrets Manager / SSM after AWS-2):
# DATABASE_URL=postgresql://cele_dev:***@127.0.0.1:5432/celeventic_dev?schema=public
# REDIS_URL=redis://127.0.0.1:6379
# NEXTAUTH_URL=http://127.0.0.1:3000
# NEXTAUTH_SECRET=<generated>
# ALLOW_DEV_RUNTIME=0
# NEXT_PUBLIC_ECOSYSTEM_CELEAI_PREVIEW=true   # local preview only
```

SQLite path resolver is **ignored** for `postgresql://` URLs. Do not set `file:./prisma/dev.db` on the remote lab when validating AWS/PG.

## Prisma migrate (empty PG)

```bash
npx prisma generate
npx prisma migrate deploy
npx tsx scripts/verify-sqlite-migration-integrity.ts   # SQLite additive check still useful offline
# Optional PG smoke: point DATABASE_URL at empty PG and migrate deploy only
```

## Synthetic accounts + app

```bash
CELEVENTIC_SYNTHETIC_SEED=1 npx tsx scripts/prepare-synthetic-acceptance-accounts.ts
npm ci
npm run build
npm run start -- -H 127.0.0.1 -p 3000
# Workers (when configured):
# npx tsx scripts/<outbox-worker>.ts   # use documented worker entry once AWS-2 lands
curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:3000/login
```

## Playwright

```bash
npx playwright install --with-deps chromium
# Authenticated suites: run only against lab DB + synthetic users (manifest)
```

## Health checks

- HTTP `/login` → 200/307  
- `/api/messages/calls` unauth → 401 (CM-4 still gated)  
- DB: `SELECT 1` via `psql`  
- Redis: `PING`  

## Troubleshooting

| Symptom | Likely cause |
|---|---|
| Prisma Error 14 | SQLite path used on Linux with wrong relative file — switch to PG or absolute file |
| P3005 | Non-empty DB without baseline — use **empty** PG for first deploy |
| OOM build | Raise Node heap / use larger instance; avoid MacBook |
| Playwright missing libs | Re-run `playwright install --with-deps` |

## Backup / recovery (dev)

```bash
pg_dump -Fc "$DATABASE_URL" -f celeventic_dev_$(date +%Y%m%d).dump
# restore to a NEW database only
pg_restore -d celeventic_dev_restore celeventic_dev_YYYYMMDD.dump
```

Never restore a production dump into a laptop or shared CI without redaction approval.

## First commands after AWS-2 compute exists

```bash
git clone <REPO> && cd <REPO>
git checkout feature/celeventic-unified-ecosystem && git pull --ff-only
# configure .env.local with PG16 + Redis from Secrets Manager
npm ci && npx prisma generate && npx prisma migrate deploy
CELEVENTIC_SYNTHETIC_SEED=1 npx tsx scripts/prepare-synthetic-acceptance-accounts.ts
npm run build && npm run start -- -H 0.0.0.0 -p 3000
```
