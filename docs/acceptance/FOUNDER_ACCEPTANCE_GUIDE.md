# Founder Acceptance Guide

**Environment:** integration lab only  
**Hetzner bind:** `http://127.0.0.1:3000`  
**Founder MacBook tunnel (keep running):** `http://localhost:3030` → Hetzner `:3000`  
**Database:** isolated `prisma/integration-test.db` (never production / Hostinger)  
**Credentials:** `/tmp/cele-founder-acceptance-accounts.md` (mode 600, outside git — path only)  
**Production:** `127.0.0.1:3001` at commit `998b8415` / buildId `GeUDPVA1srqOZmr7GsAjB` — **untouched**  
**Evidence JSON:** `/tmp/cele-founder-verify-matrix.json`  
**Verdict until founder sign-off:** **NO-GO for production deploy**

## Release candidate identity

| Item | Value |
|---|---|
| Git HEAD (integration) | `git -C /home/celeadmin/apps/celeventic-integration rev-parse HEAD` (tip includes CeleYou tile + `:3030` Host auth + cookie-sheet pad) |
| Serving build on `:3000` | `GET http://127.0.0.1:3000/api/health` → `build.commit` / `buildId` |
| Expected alignment | Serving commit **must equal** git HEAD for tip acceptance. `next dev` reports `build.commit: null` — prefer production-mode preview (`scripts/run-integration-preview.sh` with `CELEVENTIC_PREVIEW_MODE=start`) after tip rebuild |
| GitHub remote | `origin/integration/post-hetzner-migration` — agent BatchMode still `Permission denied (publickey)`; founder runs `/tmp/cele-founder-git-push.sh` |
| Live domain | Do **not** deploy or smoke against www during this acceptance |

If health `build.commit` ≠ `git rev-parse HEAD`, label the session as **commit mismatch**.

## Honesty rules (read first)

- Practice / sandbox payments are **not real money**.
- Gated products (live CelePay settlement, live CeleWallet money movement, CelePalm biometric matching, COM-4 live checkout where gated, CM-4 calling, external calendar OAuth) must be judged as **unavailable/restricted**, not broken if they refuse honestly.
- Do not present simulated UI as a live financial or biometric capability.
- Synthetic `@celeventic.test` accounts only — never owner production credentials.

## How to sign in (founder on MacBook)

1. Open **`http://localhost:3030/auth/login`** (SSH tunnel already maps to Hetzner `:3000`). Do **not** stop MacBook apps.
2. Use an account from `/tmp/cele-founder-acceptance-accounts.md` (path only; passwords stay off git).
3. Auth notes for `:3030`:
   - Integration `NEXTAUTH_URL` may be `http://localhost:3000`.
   - `localCallbackBase` / `localRedirectBase` + `AUTH_TRUST_HOST` honor **Host `localhost:3030`** when the configured origin is loopback (dev **and** production-mode lab preview). Public www is unchanged.
   - Session cookies are host-scoped to `localhost` (no port) — they work across `:3030` and `:3000`.
   - Verified: `Host: localhost:3030` credentials callback returns `http://localhost:3030/dashboard`.

### Role matrix (emails only)

- Ordinary customers: `accept.customer.a@celeventic.test`, `accept.customer.b@celeventic.test`
- Event organizer: `accept.organizer@celeventic.test`
- Administrator: `accept.admin@celeventic.test` (also platform `admin@celeventic.com`)
- Admission officer: `accept.admission@celeventic.test`
- Business owner: `accept.business@celeventic.test`
- Vendor: `accept.vendor@celeventic.test`
- Venue owner: `accept.venue@celeventic.test`
- Template creator: `accept.templates@celeventic.test`

Re-seed (lab only):

```bash
cd /home/celeadmin/apps/celeventic-integration
CELEVENTIC_FOUNDER_ACCEPTANCE_SEED=1 \
  DATABASE_URL="file:/home/celeadmin/apps/celeventic-integration/prisma/integration-test.db" \
  npx tsx scripts/seed-founder-acceptance.ts
```

## Redis / login rate-limit (lab)

| Item | Verdict |
|---|---|
| Integration Redis | `127.0.0.1:6379` db `0` (`REDIS_URL` in integration `.env`) |
| Production Redis | **No `REDIS_URL`** in production `.env` / process — memory limiter only |
| DB isolation | Integration `integration-test.db` vs production `production.db` — conclusive |
| Key namespace | `rl:v2:credentials-login:<email>` and `rl:v2:credentials-login-ip:<ip>` |
| Keys cleared (lab only) | `accept.*@celeventic.test` identifier buckets + lab IP `127.0.0.1` — **no FLUSHALL/FLUSHDB** |
| Not cleared | `admin@celeventic.com` bucket left intact |

## CeleYou launcher icon

| Field | Detail |
|---|---|
| Root cause | Cookie consent **fixed sheet covered** the primary launcher row (looked blank). Mark asset `/digital-cards/brands/celeyou-mark.png` was healthy (900×900, loads, teal pixels). |
| Fix | Cookie sheet adds `--cookie-consent-pad` / `html.cookie-consent-open` body padding; CeleYou feature tile restored on homepage; HomeFeatured Templates-only. |
| Verify | Dismiss or pad-clear banner → `#service-celeyou` shows official mark; feature tile lockup present. |

## Service matrix

Status legend: **PASS** / **PARTIAL** / **FAIL** / **GATED** / **NOT RUN**  
URLs below are founder MacBook (`localhost:3030`). Same paths on Hetzner use `127.0.0.1:3000`.

### Invitations

| Field | Detail |
|---|---|
| Service | Digital invitations |
| Direct URL | http://localhost:3030/invitations · catalogue `/invitations/catalogue` · sample `/invite/accept-invite-wedding` |
| Role | Organizer; guests unauthenticated on invite link |
| Test data | `accept-invite-wedding`, `accept-invite-funeral` |
| What to test | Catalogue browse, open invite link, RSVP UI |
| Expected | Public invite renders; dashboard tools require login |
| Status | PASS (catalogue/invite content; signed-in invitations shell) |
| Limitations | Paid publish / production designer queue may be sandbox |

### Events

| Field | Detail |
|---|---|
| Service | Events |
| Direct URL | http://localhost:3030/dashboard/events · public `/events/accept-wedding-ama-kofi` |
| Role | `accept.organizer@…` |
| Test data | Seeded `accept-*` events |
| What to test | List seeded wedding/concert; open create shell |
| Expected | Auth required; seeded titles visible |
| Status | PASS |
| Limitations | Full create→publish FE→BE journey should be spot-checked by founder |

### Design Studio / Ticketing studio

| Field | Detail |
|---|---|
| Service | Design Studio / Ticketing studio |
| Direct URL | http://localhost:3030/dashboard/ticketing/studio · `/dashboard/tickets` |
| Role | Organizer |
| Test data | Seeded ticket offers |
| What to test | Studio shell opens; ticket inventory visible |
| Expected | Auth required; no crash |
| Status | PASS (studio + tickets after recovery) |
| Limitations | `next dev` compile storms can restart `:3000` mid-suite |

### MemoryBook

| Field | Detail |
|---|---|
| Service | MemoryBook |
| Direct URL | http://localhost:3030/studio/memorybook · public `/memorybook/accept-mb-nana-yaa` |
| Role | Organizer / family |
| Test data | `accept-mb-nana-yaa` |
| What to test | Studio list; public reader |
| Expected | Studio auth; public reader loads book |
| Status | PASS (studio after recovery; public reader earlier PASS) |
| Limitations | Export/print pipeline may need jobs |

### Universal Scanner / QR Admission

| Field | Detail |
|---|---|
| Service | Universal Scanner |
| Direct URL | http://localhost:3030/dashboard/scan · `/dashboard/qr-admission` |
| Role | Organizer / `accept.admission@…` |
| Test data | Guest QR `accept-qr-wedding-aba` |
| What to test | Scanner UI; refuse automatic payment / ownership change |
| Expected | Auth required; invalid tokens fail closed |
| Status | PASS when server stable; re-check after tip production start |
| Limitations | Offline pack separate; palm gated |

### CeleYou

| Field | Detail |
|---|---|
| Service | CeleYou |
| Direct URL | http://localhost:3030/digital-cards · `/card/accept-nana-business` · `/dashboard/business-card` |
| Role | Customer / business |
| Test data | `accept-nana-business` |
| What to test | Public card; launcher mark; studio shell |
| Expected | Mark visible; public card loads |
| Status | PASS |
| Limitations | NFC hardware / production floor lab-only |

### CelePay

| Field | Detail |
|---|---|
| Service | CelePay |
| Direct URL | http://localhost:3030/dashboard/celepay |
| Role | Customer |
| Test data | DRAFT sandbox intent |
| What to test | Readiness / practice UI; honesty copy |
| Expected | No live money |
| Status | GATED (page loads with honesty when served) |
| Limitations | **GATED** live settlement |

### CeleWallet

| Field | Detail |
|---|---|
| Service | CeleWallet |
| Direct URL | http://localhost:3030/dashboard/celewallet |
| Role | Customer |
| Test data | Event wallet sandbox row |
| What to test | Overview; no Hostinger/PG leaks in customer HTML |
| Expected | Sandbox honesty |
| Status | GATED |
| Limitations | **GATED** live money |

### CeleBusiness / Marketplace / Shop

| Field | Detail |
|---|---|
| Service | CeleBusiness / Marketplace / Shop |
| Direct URL | http://localhost:3030/dashboard/celebusiness · `/marketplace` · `/store/accept-nana-store` · `/shop` |
| Role | Business / customer / vendor |
| Test data | Nana storefront; Akosua vendor |
| What to test | Business shell; marketplace browse; storefront |
| Expected | Auth where required; public browse works |
| Status | PASS (marketplace + CeleBusiness + storefront when logged in) |
| Limitations | COM-4 live checkout may remain **GATED** |

### CelePocket / CeleMe / CeleFind / CeleRewards

| Field | Detail |
|---|---|
| Service | CelePocket / CeleMe / CeleFind / CeleRewards |
| Direct URL | `/dashboard/celepocket` · `/dashboard/messages` · `/dashboard/celefind` · `/dashboard/celerewards` |
| Role | Customer (CeleMe also organizer) |
| Test data | CeleFind “Acceptance Card Tracker”; 250 rewards points |
| What to test | Shells; device list API; points UI; messaging shell |
| Expected | Auth; no GPS claims; points ≠ GHS; calling gated |
| Status | PASS for Pocket/Find/Rewards (+ APIs); CeleMe PASS when stable |
| Limitations | CM-4 calling **GATED**; external calendars DISCONNECTED |

### CelePalm

| Field | Detail |
|---|---|
| Service | CelePalm |
| Direct URL | http://localhost:3030/scan/palm · `/dashboard/celeid/celepalm` |
| Role | Lab / flagged |
| Test data | None |
| What to test | Shell only; no fake biometric success |
| Expected | Matching unavailable |
| Status | GATED |
| Limitations | **GATED** — flags default OFF |

### Admin

| Field | Detail |
|---|---|
| Service | Admin |
| Direct URL | http://localhost:3030/admin · `/admin/users` · `/admin/events` |
| Role | `accept.admin@…` |
| Test data | Platform + acceptance entities |
| What to test | Role gate; users/events lists |
| Expected | Auth + role; no silent privilege escalation |
| Status | PASS when server stable (re-check after tip start) |
| Limitations | Destructive actions stay audited |

### Discovery

| Field | Detail |
|---|---|
| Service | Discovery |
| Direct URL | http://localhost:3030/discover |
| Role | Anyone |
| Test data | Public `accept-*` events |
| What to test | Billboard lists public events |
| Expected | Public events visible |
| Status | PASS |
| Limitations | Super-admin override admin-only |

## Interactive smoke checklist (founder)

- [ ] Home `/` brand + CeleYou feature tile + launcher mark (dismiss cookie sheet if present)
- [ ] Discover lists public acceptance events
- [ ] Invite link opens with correct event names
- [ ] MemoryBook public reader
- [ ] Digital card public page
- [ ] Sign-in as organizer → dashboard events
- [ ] Sign-in as admission → scanner
- [ ] Sign-in as customer → CelePay/CeleWallet honesty
- [ ] Sign-in as admin → `/admin`
- [ ] Mobile ~390 and desktop ~1280
- [ ] Confirm `/api/health` commit equals intended RC
- [ ] Confirm `:3001` still `998b8415` and was not restarted

## GitHub sync (founder)

Agent BatchMode: **Permission denied (publickey)** — no new keys. Existing script:

```bash
# 1) Confirm production still healthy
curl -fsS -o /dev/null -w 'prod3001=%{http_code}\n' --max-time 5 http://127.0.0.1:3001/

# 2) Interactive push (existing key only)
bash /tmp/cele-founder-git-push.sh

# 3) Verify remote SHA == local HEAD
```

Key fingerprint (existing): `SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE`.

## Tip rebuild / preview start

Do **not** disable `scripts/check-memory-pressure.sh`.  
Do **not** `swapoff` without founder approval.  
Prefer isolated preview dist so `next build` cannot clobber a live `:3000`:

```bash
curl -fsS -o /dev/null -w 'prod3001=%{http_code}\n' http://127.0.0.1:3001/
cd /home/celeadmin/apps/celeventic-integration
# After tip build into .next-preview (or copy) with matching meta:
CELEVENTIC_PREVIEW_MODE=start bash scripts/run-integration-preview.sh
```

## Related docs

- `docs/acceptance/ECOSYSTEM_ACCEPTANCE_MANIFEST.md` — broader executable checklist
- `/tmp/cele-founder-acceptance-accounts.md` — credentials (outside git)
- `/tmp/cele-founder-verify-matrix.json` — latest automation evidence
