# Owner Brief — Why Ecosystem Features Are Missing on Live

**Companion to:** `docs/audits/ECOSYSTEM_PRODUCTION_INTEGRATION_AUDIT_2026-12-05.md`  
**Date:** 5 December 2026  
**Scope:** Clarify production commit, map hypotheses → evidence, state intended vs actual UX.  
**Boundaries:** Read-only. No AWS provision, no flag flips, no production changes, no fabricated screenshots.

---

## 1. Exact commit you deployed (now known)

Live public health endpoint (read-only):

| Field | Value |
|---|---|
| **Production commit** | `998b84157e110792693b12e3f72f402127d695ec` |
| Short | `998b8415` |
| Build ID | `czKBRmBRC_GVnp1_FCARm` |
| Built at | `2026-12-05T12:16:40Z` |
| Started at | `2026-12-05T12:23:43.045Z` |
| Environment | `production` |
| Status | `healthy` |

This matches **GitHub `origin/main`** after the CeleWallet Prisma generate hotfix.  
Ecosystem feature work was largely developed on `feature/celeventic-unified-ecosystem` and **merged into main via PR #124**, then hotfix `998b8415`. So “wrong branch” is **not** the primary explanation for missing CX — **integration, flags, nav, and Hostinger infra** are.

Development tip (audit doc commit): `74363fa0` on `feature/celeventic-unified-ecosystem` (docs-only ahead of main).

---

## 2. Hypothesis table → confirmed finding

| Possible issue | Verdict | Evidence |
|---|---|---|
| Wrong deployment branch | **Mostly false now** | Live = `main` @ `998b8415` (includes ecosystem merge + hotfix) |
| Feature flags disabled | **TRUE (major)** | `sandboxWallet`, `unifiedNavigation`, `celeaiPreview`, many previews **default false** |
| Navigation not integrated | **TRUE (major)** | Primary “Wallet” nav → **legacy** `/dashboard/wallet`, **not** `/dashboard/celewallet` |
| Database incompatibility | **TRUE for CeleWallet** | Live **SQLite**; CeleWallet ledger **PostgreSQL 16** |
| Missing env (Redis, etc.) | **Likely TRUE for CW** | Not proven present on Hostinger; CW high-risk RL needs Redis |
| Outdated production build | **FALSE** | Health shows today’s successful deploy build |
| Incomplete implementation | **TRUE for Pocket / Pay / full CeleMe** | Contracts vs products |
| Missing migrations | **Partial** | Product SQLite migrations applied on deploy; **CW PG migrations never applied on Hostinger** (no CW PG) |
| Permission restrictions | **Partial** | Unauth routes 307/401/403 as designed; admin CW needs admin + PG |

---

## 3. Built vs customer-available (critical distinction)

| Product | Built / reported | Customer-available on Hostinger live |
|---|---|---|
| Invitations / Studio / EventOS | Yes | **Yes** (core) |
| Ticketing / RSVP / QR / seating | Yes | **Mostly yes** (acceptance gaps remain) |
| CeleYou | Yes | **Yes** (Connect hardware still pending) |
| CeleID | Yes | **Yes** (auth) |
| CeleMe | Messaging foundations + branding | **Partial** — Messages exists; not full CeleMe product |
| CeleWallet | Sandbox engine **lab-verified** | **No usable live CX** — nav + flag + PG/Redis |
| CelePay | Spec only | **No** |
| CelePocket | Architecture / contracts | **No** |
| CeleFind / Business / Rewards | Partial / planned | **No / gated** |
| Unified nav + scanner | Implemented behind flags | **Off by default** |
| Native iOS / Android | Not implemented | **No** |

**Lab COMPLETE ≠ Live COMPLETE.** Phase 10.2 acceptance was sandbox-scoped.

---

## 4. How Celeventic should operate vs today

| Intended service | Intended CX | Today on live |
|---|---|---|
| CeleMe | Communicate and connect | Messages foundation only |
| CeleWallet | Manage money | Hidden / infra-blocked; Event Wallet is different |
| CelePay | Scan/pay/receive | Spec only |
| CeleYou | Identity / cards | Available |
| CeleFind | Accessories | Foundations / gated |
| CelePocket | Personal assistant | Not a product yet |
| CeleBusiness / Rewards | Merchant / loyalty | Planned / preview |
| Events / Studio / Marketplace / Memory | Core lifestyle | Largely available |

One CeleID account is shared; the **product shell is still event-first**, not a finished super-app launcher for all services.

---

## 5. Authenticated screenshots (operator action — Cursor cannot invent these)

Cursor **cannot** sign into your account or fabricate dashboard screenshots.

Please capture and send (desktop + phone if possible):

1. Logged-in **dashboard home**  
2. **Desktop sidebar** full scroll  
3. **Mobile bottom navigation**  
4. Direct URL `/dashboard/ecosystem`  
5. Direct URL `/dashboard/messages`  
6. Direct URL `/dashboard/celewallet` (note any error)  
7. Direct URL `/dashboard/wallet` (legacy Event Wallet — for contrast)  
8. Admin `/admin/celewallet` if you are admin (note any error)

Also on VPS (read-only, no secrets):

```bash
cd /var/www/CELEVENTIC
git rev-parse HEAD
git branch --show-current
# Presence only — do not paste values:
grep -E '^(REDIS_URL|CELEWALLET_DATABASE_URL|NEXT_PUBLIC_ECOSYSTEM_|ECOSYSTEM_LIVE_|ECOSYSTEM_REGULATORY)' .env | cut -d= -f1
pm2 list
```

---

## 6. Revised priorities (aligned with your P0–P2)

| Priority | Task | Status |
|---|---|---|
| **P0** | Identify exact deploy | **DONE** — `998b8415` |
| **P0** | Audit dev vs production | **DONE** — full audit + this brief |
| **P0** | Missing integrations | **DONE** — nav/flags/infra register in audit |
| **P0** | Protect live services | **In force** — no blind flag/CW enable |
| **P1** | Ecosystem integration (truthful nav/hub) | **Authorized next as safe PR** — not started in this stop |
| **P1** | AWS infrastructure | **Paused pending integration honesty** — still required for CW |
| **P1** | Engineering acceptance | Resume on AWS-1 for CW; Hostinger for EventOS |
| **P2** | Native mobile | **Do not start** until P0/P1 integration path clear |

AWS migration remains valid later; **it will not by itself fix nav, flags, or incomplete products.**

---

## 7. Exact next engineering actions (after your screenshots)

1. Review owner screenshots against this brief.  
2. Open a **controlled P0 PR**: rename/clarify Event Wallet vs CeleWallet; add Ecosystem hub entry; truthful “unavailable on this environment” for CW without PG.  
3. **Do not** enable `NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET` on Hostinger until PG16+Redis exist.  
4. **Do not** enable live financial flags.  
5. Proceed AWS-1 only for staging CW / advanced CeleMe — not as a substitute for integration work.

**STOP** — no corrective production deployment authorized in this step.
