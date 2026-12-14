# CELEVENTIC — First security & stability release readiness

**Status: STOPPED AT PRODUCTION APPROVAL GATE — NOT DEPLOYED**  
**Final recommendation: NO-GO** (await founder push of CI fix + general CI green + deploy approval)

Updated: 2026-12-14T15:12Z  
Production remains untouched.  
Re-verified this pass: accept-sqlite **12/12** on `5cf86ba1`; live `users.celeYouPrimaryCardId` present; live DB mtime/size unchanged; Release security CI **success** / general CI **failure** still on published `52b9f8e6`; BatchMode push of `5cf86ba1` denied once more (no spam).

---

## 1. Exact release candidates

| Role | SHA | Where |
|------|-----|--------|
| Live production | `998b84157e110792693b12e3f72f402127d695ec` | `/home/celeadmin/apps/celeventic-production` |
| Security payload (login throttle + pins) | `a1e5115191c540f8664ecda2897480accd060e43` | on GitHub release branch |
| Lockfile no-downgrade tip (CI-proven) | `52b9f8e63d9b7d95abc0f35336eefca5a4d85a14` | on GitHub; **Release security CI SUCCESS** |
| **Local final candidate (accept-sqlite CI fix)** | **`5cf86ba1bb7de129980a2fcba04342fe91e172b3`** | security worktree **ahead 1** — BatchMode push denied once |

### Commit chain on `release/production-origin-security`

1. `1053d367` — canonical production origin pin  
2. `287352c2` — Prisma pin to production version  
3. `a1e51151` — credentials login throttle (fail-closed without Redis)  
4. `15223881` — release-security-ci + general CI triggers  
5. `e9af3102` — typecheck-safe `app-url` NODE_ENV restore  
6. `52b9f8e6` — lockfile `next@15.5.29` + `next-auth@4.24.15`  
7. **`5cf86ba1`** — fresh SQLite CI provisioning for `test:accept-sqlite` (**local only until founder push**)

- Security slice `998b8415..a1e51151`: **`prisma/` empty** → **zero migrations**  
- Accept-sqlite fix adds **no** Prisma migrations; provisioning uses `prisma migrate diff --from-empty` onto disposable `ci.db` / tmp DBs only

---

## 2. Dependency lock (no-downgrade)

| Package | Running production | Tip `52b9f8e6` / `5cf86ba1` |
|---------|-------------------|------------------------------|
| `next` | **15.5.29** | **15.5.29** |
| `next-auth` | **4.24.15** | **4.24.15** |
| `prisma` / `@prisma/client` | 6.19.3 | 6.19.3 |

Do **not** deploy published `a1e51151` alone after clean `npm ci` (lockfile would downgrade next/next-auth). Prefer **`5cf86ba1`** (or at minimum `52b9f8e6`) after general CI green.

---

## 3. Database migrations

**None** for this security release. No new evidence forces otherwise.

Live `production.db` this pass: mtime `2026-12-14 08:19:43`, size `19591168` — unchanged after RO probe + disposable `.backup`.  
Disposable prod-shape copy: `/tmp/celeventic-rc-prodshape-20261214T131640Z/production-copy.db`.

### Production DB shape compatibility (read-only)

| Check | Result |
|-------|--------|
| `users.celeYouPrimaryCardId` on live DB | **present** |
| Release `prisma/schema.prisma` expects column | **yes** (`User.celeYouPrimaryCardId`) |
| Checked-in `scripts/fixtures/applied-sqlite-schema.sql` | **stale** — missing `celeYouPrimaryCardId` (explains prior CI fail in applied mode) |
| Migrations applied to live for this release | **none** |

---

## 4. Accept-sqlite / general CI provisioning fix (`5cf86ba1`)

Adapted the verified integration solution to the **release-branch schema** only (not a full integration merge):

| File | Change |
|------|--------|
| `src/lib/testing/isolated-sqlite.ts` | Added — `ensureCiSqliteDatabase`, `applyFreshPrismaSchemaToSqlite`, schema-relative `file:ci.db` |
| `scripts/phase12-isolated-sqlite-acceptance.ts` | Fresh vs applied modes; CI uses `CELEVENTIC_SQLITE_SCHEMA=fresh` |
| `.github/workflows/ci.yml` | `DATABASE_URL=file:ci.db`; provision step with `run: \|` block; accept-sqlite env `fresh`; Node **20.20.2** retained |

### Local evidence (security worktree)

```
CELEVENTIC_SQLITE_SCHEMA=fresh npm run test:accept-sqlite
→ All isolated SQLite acceptance cases passed. (12/12)
```

CI provision smoke: `ensureCiSqliteDatabase('prisma/ci.db', { recreate: true })` → `file:ci.db` with `celeYouPrimaryCardId` column present.  
`prisma/ci.db` remains gitignored.

---

## 5. Non-deployment CI status (knowable via GitHub API)

| Run | Workflow | Head SHA | Conclusion | Notes |
|-----|----------|----------|------------|-------|
| [49293333083](https://github.com/AURAKU/CELEVENTIC/actions/runs/49293333083) | **Release security CI** | `52b9f8e6` | **success** | All steps incl. `typecheck`, `test:auth`, rate-limit, `test:integrity`, **`build`** |
| [49293332907](https://github.com/AURAKU/CELEVENTIC/actions/runs/49293332907) | **CI** (#124) | `52b9f8e6` | **failure** | Failed only at `test:accept-sqlite` (stale applied fixture / missing `celeYouPrimaryCardId`); build skipped |

After founder pushes **`5cf86ba1`**, expect general CI to re-run with fresh provisioning and pass accept-sqlite 12/12.

**Push this pass:** one BatchMode attempt → `Permission denied (publickey)` — **no retries**. Founder push once required (see `RELEASE_PUBLISH_CHECKLIST.md`).

---

## 6. Redis preparation (not applied)

Unchanged: drop-in prepared text only — **not installed**, no `daemon-reload`, unit still without `REDIS_URL`.  
See `REDIS_SYSTEMD_DROPIN_PREPARED.md`.

---

## 7. Systemd release directory

Unchanged: cutover plan keeps absolute production DB path + uploads symlink; **no** `prisma migrate deploy`.  
See `SYSTEMD_RELEASE_DIRECTORY.md`.

Isolate env: `/tmp/celeventic-rc-isolate-20261214T1220Z/` — `.env` targets **`production-copy.db` only** (redacted check OK).

---

## 8. Browser / startup acceptance

| Check | Result |
|-------|--------|
| Exact-tip Next build (local) | **Not run** — swap gate still REFUSE (`swap_used≈2498 MiB` > `2048` max; gate not loosened) |
| Exact-tip build (GitHub) | **PASS** on `52b9f8e6` via Release security CI `npm run build` |
| Isolated `next start` of tip | Deferred (no local tip build artifact; prefer CI + post-approval cutover) |
| Live production HTTP | `/`, `/auth/login`, `/auth/forgot-password` → **200** (127.0.0.1 + www.celeventic.com) |
| Prior boundary smoke | Invites/QR/CeleYou 200; webhook 401 — `security-rc-smoke-20261214/SUMMARY.txt` |

---

## 9. Customer-facing benefits (payload through `a1e51151`)

Login rate limit (5/id, 10/IP per hour); fail-closed without Redis; generic messages; canonical origin pin; Prisma version pin; lockfile preserves production next/next-auth.

---

## 10. Remaining blockers → NO-GO

1. **`5cf86ba1` not on GitHub** — general CI accept-sqlite fix unpublished (SSH BatchMode denied once).  
2. **General CI** must go green on `5cf86ba1` (Release security CI already green on `52b9f8e6`).  
3. **`REDIS_URL` not on live unit** — drop-in ready, not applied.  
4. **Founder deploy approval** required.  
5. Local isolated Playwright/startup of tip still swap-gated (CI build substitutes for compile proof).

---

## 11. Go / no-go

### **NO-GO for production deploy**

Stop at approval gate.

### **GO path (founder)**

1. Push local tip **`5cf86ba1bb7de129980a2fcba04342fe91e172b3`** on `release/production-origin-security` (passphrase/`ssh-add` — one push).  
2. Confirm **general CI** green (accept-sqlite 12/12) and retain **Release security CI** green lineage.  
3. Approve Redis drop-in + systemd cutover of **`5cf86ba1` only** (zero migrations; preserve absolute DB path + uploads; rollback snapshot of `998b8415`).

**Verified security+build candidate already on GitHub:** `52b9f8e63d9b7d95abc0f35336eefca5a4d85a14`  
**Final local candidate for general CI + deploy:** `5cf86ba1bb7de129980a2fcba04342fe91e172b3`

---

## Production boundary (this pass)

| Action | Result |
|--------|--------|
| Live DB migration | **Not applied** |
| Live `production.db` writes | **None** (RO probe + `.backup` to `/tmp` only; mtime/size unchanged) |
| Redis drop-in / restart | **Not performed** |
| Production WorkingDirectory / deploy | **Untouched** (`WorkingDirectory=/home/celeadmin/apps/celeventic-production`, `active`) |
| Full integration branch merge/deploy | **Not proposed** |
