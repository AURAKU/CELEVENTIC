# CELEVENTIC — First security & stability release readiness

**Status: STOPPED AT PRODUCTION APPROVAL GATE — NOT DEPLOYED**

Prepared: 2026-12-14T11:30Z  
Verified CI baseline (integration): `7eca5527c14eebdc33fb60edcb11218f442ed14c` (CI #122 / run 49271335213 — success)  
Live production commit: `998b84157e110792693b12e3f72f402127d695ec`  
**Release candidate (proposed):** `a1e5115191c540f8664ecda2897480accd060e43` on branch `release/production-origin-security`

---

## 1. Exact release candidate commit

| Role | SHA | Notes |
|------|-----|--------|
| Live production | `998b8415` | systemd `celeventic.service` at `/home/celeadmin/apps/celeventic-production` |
| Integration CI baseline (do **not** deploy whole branch) | `7eca5527` | CI #122: admission 430/430, accept-sqlite 12/12, build 333/333 pages |
| **Proposed RC** | **`a1e51151`** | `release/production-origin-security` = `998b8415` + canonical origin pin + Prisma pin + credentials login throttle (`bf9afa2d` cherry-pick) |

RC range (`998b8415..a1e51151`):

1. `1053d367` — pin customer URLs to the canonical production origin  
2. `287352c2` — pin Prisma to the version production is running  
3. `a1e51151` — throttle credentials sign-in before the password check (fail-closed without Redis)

**Explicit non-goals for this release:** do not deploy `integration/post-hetzner-migration`, do not migrate the live database, do not open live tickets / CelePay / CeleWallet / CelePalm.

---

## 2. Changes and customer-facing benefits

| Change | Customer benefit |
|--------|------------------|
| Credentials login rate limit (5/id/hour, 10/IP/hour) | Stops unlimited password guessing against live accounts |
| Fail-closed when Redis is down | Attackers cannot bypass the limiter by knocking Redis offline |
| Generic limit / unavailable messages | Does not disclose whether an account exists |
| Canonical production origin pin | Reduces open-redirect / wrong-host session and link risks |
| Prisma version pin | Keeps client generation aligned with the running production engine |

Unit evidence (RC tree): `credentials-login-limit.test.ts` — **8/8 pass**.

---

## 3. Database rehearsal results (isolated copy only)

| Item | Result |
|------|--------|
| Method | SQLite Online Backup API from live `production.db` → `/tmp/celeventic-db-rehearsal-20261214T112659Z/production-copy.db` |
| Live DB | **Not opened for writes**; mtime/size unchanged after rehearsal |
| `PRAGMA quick_check` / `integrity_check` | `ok` / `ok` |
| FK check before/after | empty |
| Pending migrations on copy | **17** (exact list in closed DB-001/DB-002 packet) |
| `prisma migrate deploy` on copy | **All 17 applied successfully** |
| MemoryBook tables after migrate | **Still absent** (no migration file — expected) |
| CeleYou FK proposal SQL | **Not applied** (separate proposal approval) |

Critical row counts **unchanged** on the copy:

| Table | Before | After |
|-------|--------|-------|
| users | 22 | 22 |
| events | 11 | 11 |
| tickets / ticket_orders | 0 / 0 | 0 / 0 |
| payments | 29 | 29 |
| wallets / wallet_transactions | 10 / 18 | 10 / 18 |
| digital_business_cards | 6 | 6 |
| invitation_guest_wishes | 157 | 157 |
| guest_passes | 626 | 626 |
| qr_codes | 647 | 647 |
| celeyou_usernames / events | 14 / 2 | 14 / 2 |
| smartcard_connections | 4 | 4 |

Evidence logs (no customer DB committed): `artifacts/agent-execution/db-rehearsal-20261214T112659Z/`.

**Conclusion:** Applying the 17 integration migrations to a **copy** preserves customer/financial/QR/CeleYou counts. That does **not** authorize applying them to the live file. First security release must ship **without** live schema migration.

---

## 4. Security and browser verification results

| Check | Result |
|-------|--------|
| CI #122 on `7eca5527` | Success (integrity, admission, accept-sqlite, production build) — reference baseline only |
| Login limiter unit tests on RC | 8/8 pass |
| Redis on production host | **Blocker:** `REDIS_URL` not present in `celeventic.service`; `redis-cli` not installed on this host |
| Webhook constant-time / MemoryBook scrypt (`eb11a868`) | Present on integration; **not** in this RC (later slice) |
| Isolated full-stack browser on RC | **Not completed this pass** (swap gate: swap used ~2.6 GiB > 2048 MiB) |
| Integration preview ports | `127.0.0.1:3000` and `:3001` listening; do not stop as part of preview work |

---

## 5. Backup and rollback procedure

**Before any approved restart:**

1. `sudo systemctl status celeventic.service`  
2. SQLite backup of live DB via `.backup` into a dated path owned by `celeadmin` (do not print `DATABASE_URL`).  
3. Snapshot / copy of `/home/celeadmin/apps/celeventic-production` tree for the current `998b8415` build.

**Rollback:**

1. Restore previous WorkingDirectory / build of `998b8415`.  
2. `systemctl restart celeventic.service` only with founder approval.  
3. **Do not** restore an older DB over live automatically.  
4. If RC binaries remain installed without Redis, password sign-in **fail-closes** — rollback must either restore pre-limiter build or keep Redis available.

---

## 6. Remaining genuine blockers

1. **Redis for live process** — required before deploying the login limiter; unit currently has no `REDIS_URL`.  
2. **GitHub push of RC `a1e51151`** — local only; one SSH push attempt failed (`Permission denied (publickey)`). Deploy key exists and is passphrase-protected; agent has no unlocked ssh-agent session.  
3. **Isolated RC browser / startup verification** — deferred by memory/swap gate.  
4. **Founder approval** — no live deploy, restart, or env change without it.  
5. Live schema migration — intentionally **out of scope**; rehearsal proved copy-only safety only.

---

## 7. Exact proposed deployment procedure (systemd / Hetzner)

Do **not** run `scripts/deploy-vps.sh` or `scripts/deploy-production-sqlite.sh` (pm2 / Hostinger paths).

After founder approval only:

1. Confirm Redis reachable (`PING` → `PONG`) and add `Environment=REDIS_URL=…` to `celeventic.service`, then `daemon-reload` (approved).  
2. Backup production tree + SQLite `.backup`.  
3. In a sibling prepare directory (or approved blue/green path): check out **`a1e51151`**, `npm ci`, `npx prisma generate`, **no** `migrate deploy`.  
4. `npm run build` with existing production env files (do not print secrets).  
5. Point `WorkingDirectory` at the prepared tree if using blue/green.  
6. `systemctl restart celeventic.service`.  
7. Verify `https://www.celeventic.com/` HTML and `/auth/login`; one successful password sign-in; one rate-limit response under controlled test.  
8. Keep live financial flags closed.

---

## 8. Go / no-go recommendation

### **NO-GO for production deploy right now**

Reasons: Redis not configured on the live unit; RC commit not on GitHub from this host; isolated browser/startup proof on the RC tree not finished under the swap gate.

### **GO path (when blockers clear)**

1. Founder approves Redis env on `celeventic.service`.  
2. Push or otherwise publish `a1e51151`.  
3. Complete isolated RC smoke (startup + login) under safe memory conditions.  
4. Founder signs the deploy procedure above for **`a1e51151` only**.  

Then progressive releases (Invitations/Studio → Ticketing → CeleYou/NFC → MemoryBook → Marketplace/CeleBusiness → advanced ecosystem) proceed as separate approved slices — never by dumping the full integration branch onto production.

---

## GitHub authentication for the development agent (proposal only)

- Keep passphrase on `~/.ssh/id_ed25519_github_celeventic` (**do not remove**).  
- Prefer a short-lived unlocked `ssh-agent` session or a **fine-scoped deploy key / GitHub App** with write limited to `AURAKU/CELEVENTIC` and the needed branches — not org-wide admin.  
- Avoid storing plaintext tokens in the repo or in world-readable env files.  
- BatchMode pushes from unlocked agent only after founder sets up the agent; report one failure and stop.

---

## Production boundary confirmation

| Action | This pass |
|--------|-----------|
| Live DB migration | **Not applied** |
| Production restart | **Not performed** |
| Full integration branch deploy | **Not proposed** |
| Live money / CelePalm activation | **Closed** |
