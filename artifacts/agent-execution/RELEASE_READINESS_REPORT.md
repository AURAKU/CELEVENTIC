# CELEVENTIC — First security & stability release readiness

**Status: STOPPED AT PRODUCTION APPROVAL GATE — NOT DEPLOYED**  
**Final recommendation: NO-GO**

Updated: 2026-12-14T12:25Z  
Production remains untouched.

---

## 1. Exact release candidates

| Role | SHA | Where |
|------|-----|--------|
| Live production | `998b84157e110792693b12e3f72f402127d695ec` | `/home/celeadmin/apps/celeventic-production` |
| **Published GitHub RC** (confirmed API) | **`a1e5115191c540f8664ecda2897480accd060e43`** | `origin/release/production-origin-security` |
| Readiness report published | `dbcbb259b6f55c06448ba761c90fd4270f58be50` | integration branch |
| **Local tip required for CI + no-downgrade** | **`52b9f8e63d9b7d95abc0f35336eefca5a4d85a14`** | security worktree **ahead 3** (not on GitHub; SSH BatchMode still denied) |

### Published RC range (`998b8415..a1e51151`) — independent GitHub review matches

1. `1053d367` — canonical production origin pin  
2. `287352c2` — Prisma pin to production version  
3. `a1e51151` — credentials login throttle (fail-closed without Redis)

- **37 files** changed; **`prisma/` diff empty** → **zero migrations** for this limited release  
- **0** workflow runs on `release/production-origin-security` (branch not in `on.push` at `a1e51151`)

### Local commits after published RC (must be pushed to enable CI / avoid dep downgrade)

4. `15223881` — `release-security-ci.yml` + `ci.yml` triggers on release branch + `workflow_dispatch`  
5. `e9af3102` — typecheck-safe `app-url` NODE_ENV restore  
6. `52b9f8e6` — **lockfile `next@15.5.29` + `next-auth@4.24.15`** matching **running** production

---

## 2. Dependency downgrade finding (blocking for `npm ci` of published RC alone)

| Package | Running production lock | Git `a1e51151` / `998b8415` lock |
|---------|-------------------------|----------------------------------|
| `next` | **15.5.29** | 15.5.19 → **DOWNGRADE** |
| `next-auth` | **4.24.15** | 4.24.14 → **DOWNGRADE** |
| `prisma` / `@prisma/client` | 6.19.3 | 6.19.3 SAME |
| `react` / `react-dom` | 19.2.7 | 19.2.7 SAME |
| `ioredis` / `bcryptjs` | match | match |

`package.json` ranges stay `^15.3.3` / `^4.24.11` (same as production).  
**Do not `npm ci` from published `a1e51151` without `52b9f8e6` (or an equivalent lockfile preserve).**  
Local tip `52b9f8e6` restores production resolved versions.

---

## 3. Database migrations

**None** for this security release. No new evidence to the contrary. Do not apply the 17 integration migrations. Prior isolated rehearsal remains forward-compat only (not re-run).

Live `production.db`: mtime/size unchanged this pass (`2026-12-14 08:19:43`, 19591168 bytes). Disposable isolate copy created under `/tmp/celeventic-rc-isolate-20261214T1220Z/` only.

---

## 4. Non-deployment CI for the release branch

| Item | Status |
|------|--------|
| Workflows on disk (local tip) | `.github/workflows/release-security-ci.yml` + `ci.yml` includes `release/production-origin-security` + `workflow_dispatch` |
| On published `a1e51151` | **Missing** — Actions total **0** |
| Push of `52b9f8e6` | **Blocked** — `Permission denied (publickey)` |
| Local substitute on tip | `lint`, `test:integrity`, `test:gifts`, `rate-limit-fail-closed`, `typecheck`, `test:auth`, `test:app-url`, login-limit 8/8 — previously recorded / reconfirmed where applicable |

**Founder:** push `52b9f8e6` then confirm **Release security CI** green (see `RELEASE_PUBLISH_CHECKLIST.md`).

---

## 5. Redis preparation (not applied)

Document: `REDIS_SYSTEMD_DROPIN_PREPARED.md`

| Check | Result |
|-------|--------|
| PING | PONG @ `127.0.0.1:6379` |
| Host publish | localhost only |
| Persistence | AOF on; RDB last save ok |
| Memory policy | `maxmemory=0` / `noeviction` — recommend bound before long-term reliance |
| Unit `REDIS_URL` | **absent** |
| Drop-in | Prepared text only — **not installed**, no `daemon-reload` |

---

## 6. Systemd release directory

Document: `SYSTEMD_RELEASE_DIRECTORY.md`

| Asset | Requirement |
|-------|-------------|
| DB | Keep absolute `file:/home/celeadmin/apps/celeventic-production/prisma/production.db` in cutover `.env` |
| Uploads | Symlink/bind `public/uploads` → production uploads dir |
| Env | Copy production `.env` (secrets not in unit Environment=); add Redis via drop-in or `.env` after approval |
| Rollback | Snapshot tree/`998b8415` build before cutover |
| Migrate | **No** `prisma migrate deploy` for this slice |

Isolate env for acceptance uses **copy** DB only (`production-copy.db`) — prepared; **no** Next build/start this pass (host swap gate: ~2586 MiB used > 2048 MiB max; gate not loosened).

---

## 7. Browser / startup acceptance

| Check | Result |
|-------|--------|
| Full Next build of exact tip | **Not run** — memory-pressure gate REFUSE (swap) |
| Isolated `next start` | Env + DB copy ready under `/tmp/celeventic-rc-isolate-20261214T1220Z/`; start deferred pending build/CI |
| Live GET smoke | `/`, `/auth/login`, `/auth/forgot-password` → **200** |
| Prior smoke | Invites/QR/CeleYou 200; webhook 401 (earlier evidence) |
| Practical alternative | GitHub **Release security CI** `build` step once `52b9f8e6` is pushed |

---

## 8. Customer-facing benefits (payload `a1e51151`)

Login rate limit (5/id, 10/IP per hour); fail-closed without Redis; generic messages; canonical origin pin; Prisma version pin.

---

## 9. Backup / rollback (approved deploy only)

1. Snapshot production tree → rollback path.  
2. SQLite `.backup` of live DB.  
3. Prepare sibling tree at **approved tip** (`52b9f8e6` preferred); `npm ci`; `prisma generate`; **no migrate**; preserve absolute DB URL + uploads symlink; build.  
4. Install Redis drop-in; `daemon-reload`; restart **only with approval**.  
5. Health: home/login 200; one real sign-in; rate-limit probe; invite/QR/CeleYou spot-check.  
6. Rollback: restore `998b8415` WorkingDirectory/build; restart with approval.

---

## 10. Remaining blockers → NO-GO

1. **`52b9f8e6` not on GitHub** — CI enablement + lockfile no-downgrade not published (SSH).  
2. **Release security CI** has never run on the release branch.  
3. **Exact-tip Next build / isolated startup** not completed (swap gate); CI build is the approved substitute once pushed.  
4. **`REDIS_URL` not on live unit** — drop-in ready, not applied.  
5. **Founder deploy approval** required.

---

## 11. Go / no-go

### **NO-GO for production deploy**

Published `a1e51151` is the correct **security payload**, but:

- deploying it with a clean `npm ci` from that commit’s lockfile **downgrades** running `next` / `next-auth`;  
- release-branch CI is **not** enabled on the published tip;  
- Redis is not wired; isolated startup of the exact tip is unfinished.

### **GO path**

1. Push local tip **`52b9f8e6`** on `release/production-origin-security`.  
2. Confirm **Release security CI** green on that SHA.  
3. Approve Redis drop-in + systemd cutover of **`52b9f8e6` only** (zero migrations; preserve absolute DB path + uploads; rollback snapshot of `998b8415`).  

**Verified candidate to approve for deploy (once pushed + CI green):** `52b9f8e63d9b7d95abc0f35336eefca5a4d85a14`  
**Published payload (incomplete for safe `npm ci` alone):** `a1e5115191c540f8664ecda2897480accd060e43`

---

## Production boundary

| Action | This pass |
|--------|-----------|
| Live DB migration | Not applied |
| Redis drop-in / restart | Not performed |
| Production WorkingDirectory change | Not performed |
| Full integration branch deploy | Not proposed |
