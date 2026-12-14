# CELEVENTIC — First security & stability release readiness

**Status: STOPPED AT PRODUCTION APPROVAL GATE — NOT DEPLOYED**  
**Final recommendation: NO-GO** (clearable blockers below)

Prepared / updated: 2026-12-14T11:43Z  
Verified CI baseline (integration only): `7eca5527c14eebdc33fb60edcb11218f442ed14c` (CI #122 — **not** a substitute for release CI)  
Live production commit: `998b84157e110792693b12e3f72f402127d695ec`  
**App security content commit:** `a1e5115191c540f8664ecda2897480accd060e43`  
**Proposed deploy tip (local release branch):** `e9af3102703a93b3aebf197f913b31ad49ff5bec` = `a1e51151` + release CI workflows + typecheck fix for origin-pin tests

---

## 1. Exact release candidate

| Role | SHA | Notes |
|------|-----|--------|
| Live production | `998b8415` | systemd `celeventic.service` @ `/home/celeadmin/apps/celeventic-production` |
| Integration baseline (do **not** deploy) | `7eca5527` | CI #122 reference only |
| Security payload | **`a1e51151`** | origin pin + Prisma pin + credentials login throttle |
| Local verified tip | **`e9af3102`** | + `.github/workflows` so release branch CI can fire; + `app-url` test NODE_ENV typing for typecheck |

Range `998b8415..e9af3102`:

1. `1053d367` — pin customer URLs to canonical production origin  
2. `287352c2` — pin Prisma to production’s version  
3. `a1e51151` — throttle credentials sign-in (fail-closed without Redis)  
4. `15223881` — CI triggers on `release/production-origin-security` + `workflow_dispatch` + `release-security-ci.yml`  
5. `e9af3102` — typecheck-safe NODE_ENV restore in origin-pin tests  

**Publish status:** Unauthenticated GitHub API (2026-12-14T11:43Z) confirms remote `release/production-origin-security` = **`a1e51151`**; local RC worktree = **`e9af3102`** (ahead 2). `release-security-ci.yml` returns **404** on that ref; only `.github/workflows/ci.yml` is registered; Actions `total_count` **0** for this branch. Push from RC worktree retried: `Permission denied (publickey)` (BatchMode). `gh` not installed on host. Independent verification steps: `artifacts/agent-execution/GITHUB_RELEASE_VERIFICATION.md`. **Release security CI has not run** until `e9af3102` is pushed.

**Explicit non-goals:** no full `integration/post-hetzner-migration` deploy; **no** live DB migration for this slice; no live tickets / CelePay / CeleWallet / CelePalm.

---

## 2. Changes and customer-facing benefits

| Change | Customer benefit |
|--------|------------------|
| Credentials login rate limit (5/id/hour, 10/IP/hour) | Stops unlimited password guessing |
| Fail-closed when Redis is down | Limiter cannot be bypassed by killing Redis |
| Generic limit / unavailable messages | No account-existence leak |
| Canonical production origin pin | Safer password-reset / payment / share URLs |
| Prisma version pin | Client matches running production engine |

---

## 3. Database migrations required for **this** security release?

### **None.**

| Check | Result |
|-------|--------|
| `git diff 998b8415..a1e51151 -- prisma/` | **empty** |
| `schema.prisma` RC vs production tree | **identical** |
| `prisma/migrations` RC vs production tree | **identical** (40 entries) |

**Do not apply the 17 integration migrations for a security-only release.** Those belong to later product slices.

### Existing isolated rehearsal evidence (not re-run)

Path: `artifacts/agent-execution/db-rehearsal-20261214T112659Z/`  
Context: disposable `.backup` under integration schema (56 migrations) — **forward-compat only**.

| Item | Result |
|------|--------|
| `quick_check` / `integrity_check` | `ok` / `ok` |
| FK before/after | empty |
| 17 migrate deploy on copy | succeeded |
| Row counts (users, payments, wallets, guest_passes, qr_codes, celeyou_*, etc.) | **unchanged** |
| MemoryBook tables after those 17 | **still absent** (no migration file — expected; **not a security-RC blocker**) |
| Live `production.db` | **not written** |

Schema discrepancy resolution for **this** gate: MemoryBook absence is an integration-forward finding, not a mismatch between production and the security RC. Security RC schema matches live production.

---

## 4. Security and browser / HTTP verification

### Release-tree (local, RC worktree)

| Check | Result |
|-------|--------|
| `credentials-login-limit.test.ts` | **8/8 pass** |
| `rate-limit-fail-closed.test.ts` | **2/2 pass** |
| `npm run test:auth` | **29/29 pass** |
| `npm run test:app-url` | **18/18 pass** |
| `npm run typecheck` (after `e9af3102`) | **pass** |
| Isolated Redis limiter | `REDIS_URL=redis://127.0.0.1:6379` → `rateLimitHighRisk` **backend=redis**; `enforceCredentialsLoginLimit` **ok** |
| Full Next production build of RC | **not run** — host swap gate (~2592 MiB used > 2048 MiB) |
| Playwright browser acceptance | **not run** — same gate; alternative below |

### Live production HTTP smoke (read-only / reject-only; codes only — no tokens in git)

Evidence: `artifacts/agent-execution/security-rc-smoke-20261214/SUMMARY.txt`

| Journey | Result |
|---------|--------|
| `/`, `/auth/login`, `/auth/forgot-password` | **200** |
| Password-reset POST `{}` | **400** validation (no enumeration probe beyond empty body) |
| Existing invitations `/invite/{uniqueLink}` ×5 | **200** |
| Existing QR `/verify/{token}` ×3 | **200** |
| CeleYou `/u/{username}` and `/card/{username}` ×3 | **200** |
| Webhook POST `/api/payments/webhook?provider=PAYSTACK\|FLUTTERWAVE\|HUBTEL` bad body | **401 Invalid signature** |

Heavy-verification alternative while swap-gated: release-branch GitHub workflow (`release-security-ci.yml`) once `e9af3102` is pushed — not integration CI #122.

**Local release-CI substitute (2026-12-14, tree `e9af3102`):** `lint`, `test:integrity`, `test:gifts`, `rate-limit-fail-closed` — all exit 0; plus prior `typecheck`, `test:auth`, `test:app-url`, login-limit 8/8. Log: `security-rc-smoke-20261214/release-ci-local-substitute.txt`. Publish steps: `RELEASE_PUBLISH_CHECKLIST.md`.

### Redis (isolated; **not** applied to systemd)

See `artifacts/agent-execution/REDIS_SYSTEMD_DROPIN_PREPARED.md`.

| Check | Result |
|-------|--------|
| PING | PONG on `127.0.0.1:6379` |
| Version / persistence | 7.4.12; AOF on; RDB last save ok |
| Host binding | published **127.0.0.1 only** |
| Memory policy | `maxmemory=0` / `noeviction` — recommend bound before long-term reliance |
| `REDIS_URL` on `celeventic.service` | **absent** (blocker for limiter deploy) |
| Drop-in prepared | `/etc/systemd/system/celeventic.service.d/redis.conf` **text only — not installed** |

---

## 5. Backup and rollback (exact)

**Before any approved restart:**

1. `sudo systemctl status celeventic.service`  
2. SQLite Online Backup of live DB → dated path owned by `celeadmin` (do not print `DATABASE_URL`)  
3. Copy `/home/celeadmin/apps/celeventic-production` tree (or blue/green sibling) retaining `998b8415` build + meta  
4. Record current unit Environment **names** and drop-in state  

**Deploy artifact:** git commit **`e9af3102`** (or `a1e51151` if founder explicitly accepts tip-without-CI-commits; prefer tip).

**Environment:** existing production env files + **approved** `REDIS_URL=redis://127.0.0.1:6379` drop-in. No Hostinger/pm2 scripts.

**Health checks after approved restart:**

1. `systemctl is-active celeventic.service`  
2. `https://www.celeventic.com/` and `/auth/login` → 200  
3. One real password sign-in (founder)  
4. Controlled over-limit login → generic limit / unavailable message  
5. Spot-check one invitation, one `/verify/…`, one CeleYou `/u/…`  
6. Webhook POST without signature → 401  

**Rollback triggers:** service won’t stay active; login fail-closed for all users; HTML 5xx on home/login; unexpected 401/redirect loops on existing invite/QR/CeleYou links.

**Rollback steps:** restore previous WorkingDirectory / build of `998b8415`; `daemon-reload` if drop-in must be removed; restart only with approval. **Do not** auto-restore an older DB over live. If limiter binary remains without Redis, sign-in fail-closes — rollback build or keep Redis.

---

## 6. Remaining genuine blockers

1. **`REDIS_URL` not on live unit** — drop-in prepared; not installed; no restart.  
2. **Release tip `e9af3102` not on GitHub from this host** — SSH BatchMode denied (passphrase-protected key; no agent). Release-specific CI therefore **has not run** on GitHub.  
3. **RC full `next build` / Playwright** blocked by swap gate; substitute evidence is HTTP smoke + unit/typecheck + pending release CI.  
4. **Founder approval** — no live deploy, migration, Redis activation, or restart without it.

---

## 7. Exact proposed deployment procedure (systemd / Hetzner)

Do **not** run `scripts/deploy-vps.sh` or `scripts/deploy-production-sqlite.sh`.

After founder approval only:

1. Push / confirm GitHub `release/production-origin-security` at **`e9af3102`**; wait for **Release security CI** green (or accept documented local typecheck/auth evidence).  
2. Install Redis drop-in (`REDIS_SYSTEMD_DROPIN_PREPARED.md`); `daemon-reload`.  
3. Backup DB + app tree (section 5).  
4. Prepare sibling directory: checkout **`e9af3102`**, `npm ci`, `npx prisma generate`, **`no migrate deploy`**.  
5. `npm run build` with existing production env (do not print secrets).  
6. Point `WorkingDirectory` at prepared tree if blue/green.  
7. `systemctl restart celeventic.service`.  
8. Run health checks (section 5). Keep live financial flags closed.

---

## 8. Go / no-go

### **NO-GO for production deploy right now**

Clearest remaining gaps: Redis not wired to the unit; release tip + release CI not published/verified on GitHub from this agent; founder has not approved restart.

### **GO path (same day once blockers clear)**

1. Founder unlocks scoped GitHub push (ssh-agent or manual) for `e9af3102` — **keep key passphrase**.  
2. Confirm Release security CI green on that tip.  
3. Founder approves Redis drop-in + deploy of **`e9af3102` only** (zero DB migrations).  
4. Execute section 7; stop again if any health check fails and roll back.

Then progressive product releases (Invitations/Studio → Ticketing → CeleYou/NFC → MemoryBook → Marketplace/CeleBusiness → advanced) as **separate** approved slices — never the full integration branch.

---

## Production boundary confirmation

| Action | This pass |
|--------|-----------|
| Live DB migration | **Not applied** (and **not required** for this RC) |
| Redis drop-in / daemon-reload / restart | **Not performed** |
| Production restart | **Not performed** |
| Full integration branch deploy | **Not proposed** |
| Live money / CelePalm activation | **Closed** |
