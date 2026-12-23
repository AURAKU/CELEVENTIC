# Assignment 17 — Gate B execution package (definitive)

**Captured:** 2026-12-23T11:02Z  
**Authorization:** **NONE.** This document does **not** open Gate B, deploy Release B to production `:3001`, run `prisma migrate deploy` on live `production.db`, reset credentials, or point www at preview `:3000`.

## Decision

| Gate | Technical status | Founder authorization |
|---|---|---|
| Gate A (Release A `c1c5b0f6`) | **GO** — corrected preserve + pinned scripts; cutover **not executed** (no TTY `sudo`) | Received for `UmflPCxFWV_iMjl7_kGb_`; pending operator cutover |
| Gate B (Release B `a191961f`) | **NO-GO** | **CLOSED** — explicit Gate B authorization required |

Release A is an auth-origin hotfix on the **same** Dec 9 page generation as production (`191` routes). Release B is the unified platform (`235` routes) plus schema **42 → 61**. Gate B is **sequential** after Gate A login verification and 12B commercial acceptance.

## Candidate identity (authorized future target only)

| Item | Value | Evidence |
|---|---|---|
| Branch | `release/a17-unified-candidate` | `git ls-remote` / worktree `/tmp/a17-rc-worktree` |
| Commit | `a191961ff336b866b53213e96382913cc230d561` | health / CI |
| BUILD_ID | `YYEdFxSit4ujyiLVVq87-` | isolated boot prior pass |
| CI | [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) **success** `2026-12-23T08:53:13Z` completed | `gh run view` 11:01Z |
| Artifact tarball | `/tmp/a17-rc-artifact-a191961f/integration-a191961ff336-YYEdFxSit4ujyiLVVq87-.tar.gz` | on disk |
| Artifact SHA-256 | `a22f466b2a434256bbda2b4d83f6099f653d7e9ae142fd8f9b51eb596d104c30` | recomputed 11:00Z |
| Live production | `998b84157e11` / `GeUDPVA1srqOZmr7GsAjB` | www `/api/health` 11:00Z — **unchanged** |

CI success is **not** production deployment.

## Version reconciliation (11:00Z)

| Ref | Commit | BUILD_ID | On www? | Schema / DB | Notes |
|---|---|---|---|---|---|
| Production `:3001` / www | `998b84157e11` | `GeUDPVA1srqOZmr7GsAjB` | **Yes** | `production.db` **42** migrations, **22** users | Auth redirect defect persists |
| Preview `:3000` / Tailscale `:8443` | `c1e88f98dbd7` | `nJPaPoDUN1DI9keYa-RsZ` | No | `integration-test.db` | Newer platform; not live data |
| Release A staging `:3021` | `c1c5b0f62091` | `UmflPCxFWV_iMjl7_kGb_` | No | lab DB | Auth hotfix; same route count as production |
| Release B candidate | `a191961f` | `YYEdFxSit4ujyiLVVq87-` | No | **61** after copy migrate | Published artifact; not on `:3001` |
| GitHub `main` | `8e44c9ea07f1` | — | No | — | Not a runtime |
| Integration branch | `11acf31ad06b` + **480** dirty porcelain | — | No | — | Preview does **not** run integration HEAD |

Ledger: [`RELEASE_B_RECONCILIATION_LEDGER.md`](./RELEASE_B_RECONCILIATION_LEDGER.md) — **302 / 319** tracked live diffs match candidate; **17** classified exclusions remain.

Functional probes (11:01Z): `/shop` **404** on www, **200** on preview `:3000`. `/dashboard` on www still **307** (auth-origin not repaired on production).

## Assignment 12B commercial acceptance

**Status: NOT COMPLETE.** Machine inventories and `test:assignment-12b` passing do **not** constitute commercial completion.

Authoritative register: [`docs/engineering/assignment-12b/15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md`](../assignment-12b/15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md)

| ID | Severity | Status | Gate B impact |
|---|---|---|---|
| D12B-01 | High | **NOT IMPLEMENTED** | Centralized configuration engine — release blocker per Assignment 12B constitution |
| D12B-02 | High | PARTIAL | Admin settings accept arbitrary keys / untyped JSON |
| D12B-03 | High | PARTIAL | `isServiceEnabled()` fails open when settings read throws |
| D12B-04 | Medium | PARTIAL | Invitation feature-flag PATCH without audit / cache revalidation |
| D12B-05 | High | **NOT IMPLEMENTED** | Distinct finance/security/support/content/marketplace/event-ops/compliance/auditor admin roles |
| D12B-06 | High | PARTIAL | Frontend-to-backend control census incomplete |
| D12B-07 | High | PARTIAL | API registry lacks OpenAPI + per-handler acceptance |
| D12B-08 | High | BLOCKED | Preview promote blocked (memory/swap / prior OOM) |
| D12B-09 | High | BLOCKED | Live payments, biometric matching, devices, production migrate/deploy |
| D12B-10 | Medium | PARTIAL | Not every admin mutation audited |
| D12B-11 | High | Open | Stale preview BUILD 404s on admin pages (Assignment 12 carryover) |

Candidate quality tests (isolated worktree `/tmp/a17-rc-worktree`, 11:00Z):

- `npm run test:assignment-12b` — **4/4 pass**
- `npx tsx --test src/quality/__tests__/route-inventory.test.ts` — **2/2 pass**

## Isolated migrate rehearsal (fresh hourly backup)

**Lab:** `/tmp/a17-gate-b-20261223T1101Z/` (alias `/tmp/a17-gate-b-20261223T1100Z/`)  
**Source:** `/var/backups/celeventic/database/production-20261223-110000.db` (timer success `11:00:00Z`)  
**Source SHA-256:** `508e38b6394445f135c64e3934ba8fb379c012f7165825662d11d2808f764093` (sidecar **match**)  
**Live `production.db`:** not written; remained **42** migrations at capture.

| Check | Pre-migrate (`source.db`) | Post-migrate (`migrate.db`) | Rollback copy (`rollback.db`, unrestored) |
|---|---|---|---|
| `pragma integrity_check` | ok | ok | ok |
| `pragma foreign_key_check` | — | **0** violations | — |
| `_prisma_migrations` count | **42** | **61** | **42** |
| Users | **22** | **22** | **22** |
| User-id SHA-256 (newline-joined `users.id`) | `838aa027f588072f991ebc28bb88e8627cfbd83ffa69a82fff51c71e8f40247b` | **unchanged** | **unchanged** |
| Events / guests / invitations | 11 / 648 / 631 | unchanged | unchanged |
| Payments / wallets | 36 / 10 | unchanged | unchanged |
| Wallet sum / payment sum | 2700 / 8727 | unchanged | unchanged |
| New table `memory_books` | absent | present (0 rows) | absent |

Migrations applied: **19** (42 → 61) via `npx prisma migrate deploy` in `/tmp/a17-rc-worktree` with `DATABASE_URL=file:…/migrate.db`. Tables **265 → 326**.

**Interpretation:** Copy-level financial and identity invariants held. This does **not** authorize live migrate, does **not** prove signed-in login on production passwords, and does **not** prove automatic app rollback after a live 42→61 migrate (legacy BUILD may not start against schema 61).

**Rollback app compatibility (isolated, 11:01Z):** Unrestored `rollback.db` (**42** migrations) + production tree `/home/celeadmin/apps/celeventic-production` on `127.0.0.1:3039` returned `/api/health` `998b841` / `GeUDPVA1srqOZmr7GsAjB` — **VERIFIED** on copy only. Log: `rollback-app-compat.log` in lab directory. Do not restore an old hourly backup over live writes without founder-approved recovery.

Earlier rehearsal preserved: `/tmp/a17-parity-20261223T102128Z/`, `/tmp/a17-release-b-rehearsal-20261223T0858Z/`.

## Authentication and Google OAuth

### Credentials login (production)

- **22** users ACTIVE on live read-only probe; bcrypt hashes present; `FORCE_RESET_ADMIN_PASSWORD` not forcing reset (Gate A package).
- Production signed-in customer/admin login: **NOT VERIFIED** (no founder passwords in engineering scope).
- Release A isolated lab on production **copy** showed wrong-password **401**; forwarded-header probe targets canonical `https://www.celeventic.com/auth/login` when Release A runtime is used — see [`GATE_A_APPROVAL_PACKAGE.md`](./GATE_A_APPROVAL_PACKAGE.md).

### Google OAuth

Production runtime `.env` (read-only grep): **no** `GOOGLE_CLIENT_ID` or `GOOGLE_CLIENT_SECRET` keys present.

Journal (`celeventic`, 10:59Z sample):

```text
[next-auth][error][OAUTH_CALLBACK_ERROR] client_id is required
```

**Founder-required Google Cloud configuration (no secrets in repo):**

1. Create or select an OAuth 2.0 **Web application** client in Google Cloud Console for Celeventic.
2. Set **Authorized redirect URIs** at minimum:
   - `https://www.celeventic.com/api/auth/callback/google` (production / www)
   - If preview/Tailscale sign-in must work: `https://celeventic-dev-01.tailb4e137.ts.net:8443/api/auth/callback/google` (confirm host in nginx/Tailscale config before locking in)
3. Set on production host only via secure env injection (not committed):
   - `GOOGLE_CLIENT_ID=<client id>`
   - `GOOGLE_CLIENT_SECRET=<client secret>`
4. Restart `celeventic` and `celeventic-worker` after env change.
5. Verify: providers page lists Google; callback completes without `client_id is required`; existing email/password login still works.

Candidate reference: `src/lib/auth.ts`, `.env.example` in candidate tree.

## Infrastructure (verified 11:00Z)

| Component | Status | Notes |
|---|---|---|
| Public DNS | **VERIFIED** | `celeventic.com` / aliases → `157.180.67.194`; apex 301 → `https://www.celeventic.com` |
| nginx www | **VERIFIED** | `proxy_pass` → `127.0.0.1:3001`; `X-Forwarded-Host` set (see `/etc/nginx/sites-enabled/celeventic`) |
| TLS www | **VERIFIED** | Let’s Encrypt paths in nginx; CN `celeventic.com` fullchain `/etc/letsencrypt/live/celeventic.com/`; alias certs `celeventic-redirect` |
| `celeventic.service` | **active** | production cwd; BUILD `GeUDPVA1srqOZmr7GsAjB` |
| `celeventic-worker.service` | **active** | follows production |
| DB backup timer | **enabled** | hourly; latest `production-20261223-110000.db` |
| Assets backup timer | **enabled** | daily (per prior infra pass) |
| Gate A drop-in on production | **absent** | `gate-a-release-a.conf` not installed — cutover not run |
| Preview `:3000` | **running** | **not** wired to www |

## Permanent release workflow (anti-drift)

1. **Identity triad:** Record commit, BUILD_ID, and artifact SHA-256 before any production change; after change, www `/api/health` must match the authorized triad.
2. **Surface triad:** Compare homepage, `/tickets/catalogue`, and `/shop` — health alone is insufficient (production **404** vs candidate/preview **200** today).
3. **Schema gate:** Production **42** ≠ candidate **61**. Gate A = **no** live migrate. Gate B = explicit migrate window + rehearsal on backup **younger than 3 hours** with sidecar match.
4. **Data gate:** Never point production at `integration-test.db`. Preserve uploads/`var`/`.cache` from production paths only.
5. **Publication ≠ deploy:** GitHub `main`, integration HEAD, and green CI do not change www until a founder-authorized cutover runs on the host.
6. **Dashboard:** Update [`RELEASE_DASHBOARD.md`](./RELEASE_DASHBOARD.md) after every authorized runtime change.

## Founder blockers before Gate B can open

1. **Gate A cutover** on SSH TTY with pinned scripts; www auth redirects to `https://www.celeventic.com/auth/login`; **founder-verified** signed-in login (customer + admin).
2. **12B commercial acceptance** complete per constitution — includes **D12B-01** configuration engine **NOT IMPLEMENTED** today.
3. **Explicit written Gate B authorization** naming `a191961f` / `YYEdFxSit4ujyiLVVq87-` and artifact SHA `a22f466b…`.
4. **Live migrate plan** reviewed: 42→61 on `production.db`, downtime window, post-migrate counts vs invariants above.
5. **Product matrix** gaps: full device / vertical OS acceptance **PARTIAL**; `/qr/scan` behavior change vs production; preview vs candidate homepage copy drift.
6. **Google OAuth** env configured if Google sign-in is required for acceptance.

## Future authorized execution blocks (do not run until Gate B opens)

### Pre-flight (founder + operator)

```bash
# Verify production still matches expected pre-cutover identity
curl -sS https://www.celeventic.com/api/health | jq '.build'

# Verify artifact (must match table above)
sha256sum /tmp/a17-rc-artifact-a191961f/integration-a191961ff336-YYEdFxSit4ujyiLVVq87-.tar.gz

# Fresh backup + sidecar (younger than 3h)
ls -lt /var/backups/celeventic/database/production-*.db | head -1
```

### Isolated rehearsal repeat (required on backup used for go-live)

```bash
LAB=/tmp/a17-gate-b-founder-$(date -u +%Y%m%dT%H%MZ)
mkdir -m 700 "$LAB"
cp -a /var/backups/celeventic/database/production-YYYYMMDDHHMMSS.db "$LAB/migrate.db"
export DATABASE_URL="file:$LAB/migrate.db"
cd /tmp/a17-rc-worktree && npx prisma migrate deploy --schema prisma/schema.prisma
# Re-run invariant script from this package / prior labs; abort if user hash or sums drift
```

### Live cutover (placeholder — script pins TBD at Gate B packaging time)

Not implemented as a single pinned shell in this pass. A Gate B cutover must at minimum:

1. Stop production processes after final backup.
2. Run `prisma migrate deploy` against live `production.db` from candidate schema (currently **unauthorized**).
3. Deploy immutable artifact; map production data dirs; restart worker.
4. Run post-deploy checklist in [`RELEASE_B_DEPLOYMENT_PACKAGE.md`](./RELEASE_B_DEPLOYMENT_PACKAGE.md).

**Do not** deploy preview `:3000` tree directly to www.

### Rollback limitations

- Restoring BUILD `GeUDPVA1srqOZmr7GsAjB` after live **61**-migration schema may **fail** without DB recovery to **42** or forward-compatible code.
- `gate-a-rollback.sh` applies only to Gate A no-migrate swap; **not** Release B post-migrate.

## Related documents

| Document | Role |
|---|---|
| [`RELEASE_B_DEPLOYMENT_PACKAGE.md`](./RELEASE_B_DEPLOYMENT_PACKAGE.md) | NO-GO deployment package + checklist |
| [`GATE_A_APPROVAL_PACKAGE.md`](./GATE_A_APPROVAL_PACKAGE.md) | Prerequisite auth hotfix |
| [`VERSION_PARITY.md`](./VERSION_PARITY.md) | Identity matrix |
| [`VISUAL_FUNCTIONAL_PARITY.md`](./VISUAL_FUNCTIONAL_PARITY.md) | Route probes |
| [`MEDIA_RECOVERY.md`](./MEDIA_RECOVERY.md) | **ACCEPTED** — do not repeat restore |

**Gate B: CLOSED. Release B production: NO-GO.**