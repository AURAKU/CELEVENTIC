# Ecosystem assignment reconciliation — 2026-12-26

**Production runtime:** `c8a751845cf9494b75f96b143a36c1a367ed4d62` / `ynOItd0kNsKGxdIM3g4j6` (240 `page.tsx` routes)  
**GitHub `main` (authoritative API 2026-12-26):** `c8a751845cf9` — merge of [PR 139](https://github.com/AURAKU/CELEVENTIC/pull/139) (“Reject symlink escape from local and private media roots”). Parents: `8e19c5a19c92` (PR 138) + `f9efcd08`. **Host overlay identity matches GitHub main.** A stale local `origin/main` at `8e19c5a1` was a fetch lag, not a production/GitHub split.  
**Intelligence worktree:** `/home/celeadmin/apps/celeventic-integration-intelligence` · checkpoint branch `checkpoint/intelligence-super-app-20261226` @ `66a9355b` on GitHub (317 files: shop, CeleMarket, hardware storefront). Parent `feature/intelligent-super-app` @ `802042a1`. Remaining untracked on disk: `.next-*` verify builds and `data/celepalm-camera-credentials.json` (excluded; not source).  
**P0 auth:** **LIVE AND VERIFIED** (founder, existing credentials) after Redis `isEnabled=1`.

Classifications below are evidence-based against the **live overlay**, not the dirty integration workspace.

## Matrix

| Feature | Source | Status | Production | Exclusion / remaining | Recommended action |
|---------|--------|--------|------------|----------------------|--------------------|
| Credential login / session / logout | overlay `src/lib/auth.ts` | **LIVE AND VERIFIED** | www login | Durable tests in this PR; Redis must stay enabled | Keep Redis enabled; do not memory-bypass |
| Digital invitations, RSVP, guests, seating, QR/offline admission, gifting, EventOS | overlay `src/app/invite`, `dashboard/events`, `dashboard/guests`, admission | **LIVE AND VERIFIED** (core) / **PARTIALLY IMPLEMENTED** (studio fidelity) | Yes | Some integration deltas vs older 26e166 notes | No redeploy for P0 |
| Ticketing + templates | overlay `dashboard/ticketing`, `tickets` | **LIVE AND VERIFIED** surfaces / **PARTIALLY IMPLEMENTED** category breadth | Yes | Template catalogs in worktrees | Scope later RC |
| Memory Vault / thank-you | overlay memory + thank-you routes | **PARTIALLY IMPLEMENTED** | Routes present | Guide image loading defect still open | Defect ticket; no consolidation |
| Design Studio / Creators marketplace / earnings | overlay `/admin/creators`, `/dashboard/design-studio/creators`, `/dashboard/earnings` | **LIVE BUT DEFECTIVE** / **PARTIALLY IMPLEMENTED** | Yes (5 creator routes exist on prod, **missing** on intelligence disk) | Publishing/licensing/withdrawals not founder-verified live money | Do not drop prod creator routes |
| CeleYou identity, QR/NFC, media, public links | overlay CeleYou + `/uploads` | **LIVE AND VERIFIED** (media P0 earlier) / **PARTIALLY IMPLEMENTED** hardware | Yes | Hardware storefront **404 on www** | Commerce PR (Assignment 4) |
| CeleYou hardware storefront, NFC staff queue, shop/cart/checkout | intelligence **uncommitted** `src/app/celeyou/shop`, `admin/celeyou/commerce` | **COMPLETED BUT NOT DEPLOYED** | No (404) | Isolated `:3025`; 57 tests on that worktree; not on overlay | Clean PR; no merge until founder |
| CeleMarket / Business Workspace / POS / warehouse / group-buy | intelligence uncommitted `src/app/celemarket`, `admin/celemarket` | **COMPLETED BUT NOT DEPLOYED** / **PARTIALLY IMPLEMENTED** (POS, payroll, live money) | No | Subagent: not live Paystack; stock 0 | PR review only |
| CelePay / CeleWallet / Paystack / ledgers | overlay + `CELEVENTIC_PAYMENT_ENV=production` | **LIVE AND VERIFIED** infrastructure / **EXTERNAL DEPENDENCY** live charges | Yes | No live payment testing authorized | Leave payment env; no live charges |
| CeleMe messaging | overlay `/dashboard/messages` | **PARTIALLY IMPLEMENTED** | Yes | Calling/SFU **EXTERNAL DEPENDENCY** (Directive 13A) | Keep deferred calling |
| CelePocket | overlay flagged routes | **PARTIALLY IMPLEMENTED** | Preview-gated | Intelligence `802042a1` pocket extras **COMPLETED BUT NOT DEPLOYED** | Do not ship pocket autonomy without review |
| CeleFind | overlay dashboard + adapters | **PARTIALLY IMPLEMENTED** / **EXTERNAL DEPENDENCY** Find My / Find Hub | UI yes | Hardware, live GPS not on server | Honest disclosure |
| CelePalm | overlay enrollment UI | **PARTIALLY IMPLEMENTED** / **EXTERNAL DEPENDENCY** hardware | UI yes | Matching gated; no synthetic capture | Honest disclosure |
| Admin / integrations / audit | overlay `/admin` | **LIVE AND VERIFIED** Redis toggle now material | Yes | Redis disable still fail-closes login by design | Keep enablement |
| Guide images | overlay guide | **LIVE BUT DEFECTIVE** | Yes | Image loading defect named by founder | Targeted fix later |
| Corporate identity / growth SEO / icons | intelligence `/admin/corporate-identity`, `/admin/growth`, `/admin/icons` | **COMPLETED BUT NOT DEPLOYED** | No | Uncommitted + committed mix | Separate PR |
| i18n EN/FR/zh | overlay i18n | **PARTIALLY IMPLEMENTED** | Partial | Some admin English source strings | Same-scope when touching UI |
| Localization / responsive / a11y | overlay | **PARTIALLY IMPLEMENTED** | Yes | Not re-browsered this assignment | Browser pass on next RC |

## Intelligence dirty tree (Assignment 4 input)

Uncommitted (not in `802042a1`):

- `src/app/celeyou/` (shop, PDP, cart, checkout, saved, orders)
- `src/app/celemarket/`
- `src/app/admin/celeyou/commerce/`
- `src/app/admin/celemarket/`
- assignment docs under `docs/engineering/assignment-intelligent-super-app/`

Committed on `feature/intelligent-super-app` vs `origin/main`: 148 files, mostly CelePocket/CelePalm/ecosystem — **not** the hardware storefront.

## Recommended next production release scope (not authorized to ship)

1. Keep current overlay; Redis stays enabled.  
2. Review commerce PR (shop + CeleMarket) in isolation.  
3. Targeted Guide image fix.  
4. Do **not** fold pocket autonomy, icon registry, or CelePalm hardware into that PR.
