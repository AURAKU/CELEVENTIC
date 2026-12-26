# Founder release-approval package — commerce integration (2026-12-26)

**Purpose:** Close Phases 1–5 of the post–P0-auth commerce integration plan.  
**This document authorizes nothing by itself.**

---

## Executive summary

| Phase | Scope | Status |
|-------|--------|--------|
| 1 | Systemd helper safety (PR #140), GitHub `main` ↔ production commit reconcile | **VERIFIED** — merged; **not** production deploy |
| 2 | Intelligence checkpoint `checkpoint/intelligence-super-app-20261226` @ `66a9355b` | **VERIFIED** |
| 3 | Dedicated commerce extract PR #141 on `integrate/commerce-20261226` | **IMPLEMENTED — VERIFICATION PENDING** (browser + founder merge gate) |
| 4 | Isolated tests + GitHub CI | **VERIFIED** — local suites green; GitHub **integrity** **pass** on `ae7f042b` |
| 5 | This package | **IMPLEMENTED** |

---

## What shipped where

### PR #140 (merged into GitHub `main`)

- **Commit:** `ad08786b9b7b9f0fb15ff2470652c55f15d448bf` (infra/systemd helper, precedence tests).
- **Production:** Overlay workdir aligned to `c8a751845cf9` (PR #139 baseline); **no** authorized production restart or redeploy as part of that merge.
- **Status:** **VERIFIED** for infra-only intent.

### PR #141 (open — do not merge)

- **URL:** https://github.com/AURAKU/CELEVENTIC/pull/141  
- **Branch:** `integrate/commerce-20261226`  
- **Remote HEAD:** `ae7f042b2e57f0c798c50f25212cf7c0379826bf` (includes i18n/admission fixes `eeff16e0` / `48dd5712`, founder doc `5d33775d`, route inventory sync).
- **GitHub CI:** [**integrity** pass](https://github.com/AURAKU/CELEVENTIC/actions/runs/51890124532) on commit `ae7f042b` (~16m, run `51890124532`, 2026-12-26).
- **Earlier failure (resolved):** run `51888121434` @ `ab8ff7cd` — `test:admission` (Guide `guest_article.celemarket_*`; CeleBusiness redirect test).

---

## Preservation checklist (Assignment 12B)

| Asset | Treatment on PR #141 |
|-------|----------------------|
| `/admin/creators`, `/dashboard/earnings`, creator routes | **Preserved** — not removed |
| Creator / seller Prisma models | **Preserved** — intelligence schema deletions **not** taken |
| Auth + Redis limiter | **Unchanged** on extract base (post PR #140 `main`) |
| Permanent links (`/invite/*`, `/u/*`, vendor slugs, etc.) | **Preserved**; commerce adds routes, does not invalidate aliases |
| `/dashboard/celebusiness` | **Redirect** to `/dashboard/celemarket` (historical alias) |
| Production `:3001` | **Not touched** by this workstream |

---

## Honesty (commerce)

- Retail and hardware flows document **unpaid / sandbox** behavior where live settlement is not wired.
- Live money, escrow, live streaming, courier GPS, unrestricted payouts, payroll, Find My / Find Hub — **not claimed** in copy and guards.
- Paystack hardware path only marks paid when `metadata.kind === "celeyou-hardware"` and verification succeeds.

Detail: [`COMMERCE_EXTRACT.md`](./COMMERCE_EXTRACT.md).

---

## Local verification evidence (2026-12-26, `/tmp/cele-commerce-extract`)

| Command | Result |
|---------|--------|
| `npm run test:admission` | **475** tests, **0** failures |
| `npm run test:celemarket` | **27** tests, **0** failures |
| `tsc --noEmit` | Passed on prior extract commit (re-run after push recommended) |

GitHub CI **integrity** on **`02e4b1d4`**: **pass** (run [`51891897823`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51891897823)). Prior run [`51890124532`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51890124532) on `ae7f042b`.

### Isolated production candidate (not `:3000` / not `:3001`)

| Item | Evidence |
|------|----------|
| Worktree | `/tmp/cele-commerce-extract` @ `02e4b1d4` |
| Build | `NEXT_DIST_DIR=.next-commerce-verify-20261226`, `next build --no-lint` (host OOM on default lint pass; CI compile already green) |
| Runtime | `http://127.0.0.1:3010` — **commerce PR code**, separate from integration preview `:3000` (no `/celemarket` there) |

**HTTP smoke (2026-12-26):**

| Route | Result |
|-------|--------|
| `/celemarket`, `/celeyou/shop`, `/shop`, `/marketplace` | **200** |
| `/market`, `/dashboard/marketplace` | **307** → `/celemarket` |
| `/dashboard/celebusiness` | **307** → `/dashboard/celemarket` (not login) |
| `/dashboard/celemarket`, `/admin/creators`, `/dashboard/earnings` | **307** → login (auth gate) |

**i18n smoke (cookie `celeventic_locale`):** `fr` shows French on `/celemarket`; `zh` shows 简体中文 strings on `/celemarket` and `/celeyou/shop`.

**Still pending:** full interactive browser pass (responsive layout, checkout clicks, signed-in merchant workspace) on this candidate or your chosen preview — not claimed **VERIFIED** here.

---

## Explicitly NOT AUTHORIZED by this package

- Merge PR #141 into `main`
- Production deploy, restart, or systemd `apply` on `:3001`
- Live database migrations on production
- Live payment capture or production Paystack secret rotation
- Blind merge of full `feature/intelligent-super-app` / intelligence branch

---

## Recommended founder actions

1. ~~Push and CI green~~ — **done** (`02e4b1d4`, run `51891897823`).
2. ~~Public-route HTTP + locale cookie smoke~~ — **done** on `http://127.0.0.1:3010` (see table above). Optional: you browse the same candidate for signed-in flows.
3. If acceptable, **authorize** merge of PR #141 and a separate staged deploy plan (still **not** production `:3001` without explicit cutover approval).

---

## Status labels (mandated)

| Item | Label |
|------|--------|
| PR #140 infra on `main` | **VERIFIED** (scope: infra merge only) |
| PR #141 commerce extract (CI) | **VERIFIED** on GitHub `integrity` |
| PR #141 commerce extract (public HTTP + i18n cookie) | **VERIFIED** on `:3010` candidate |
| PR #141 commerce extract (signed-in / responsive browser) | **IMPLEMENTED — VERIFICATION PENDING** |
| Production commerce live | **NOT IMPLEMENTED** / not deployed |
| Phase 5 approval to merge/deploy | **BLOCKED** until founder explicit merge/deploy authorization |