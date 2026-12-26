# Founder release-approval package — commerce integration (PR #141)

**Purpose:** Close remaining commerce acceptance for PR #141 and present a merge / staged-release decision.  
**This document authorizes nothing by itself.**  
**Do not merge, deploy, restart production, or run live migrations unless the founder explicitly authorizes that step.**

Recorded: 2026-12-26.

---

## Executive decision

| Decision | Recommendation | Status |
|----------|----------------|--------|
| GitHub merge of PR #141 into `main` | **CONDITIONAL GO** — founder authorization still required | **BLOCKED** until explicit merge approval |
| Staged isolated release (not `:3001`) | **PLAN READY** after merge | Not started |
| Production `:3001` deploy / restart / live migration | **NO-GO** | **NOT AUTHORIZED** |
| Live money / Paystack live capture | **NO-GO** | **NOT AUTHORIZED** |
| Blind merge of intelligence branch | **NO-GO** | **NOT AUTHORIZED** |

**Merge recommendation:** PR #141 is mergeable and exact-head GitHub **integrity** is green. Guest/public commerce, honesty, preservation, schema safety, and unit tests passed on an isolated `:3010` candidate. Signed-in merchant/admin **browser** login was **not** completed on that candidate because credentials login fail-closed (`Sign-in is temporarily unavailable`) on the shared local Redis used by production — login was **not retried** so production auth was not stressed. Signed-in commerce behavior remains covered by unit tests. Residual UX defects below are **non-blocking** for a GitHub merge, **blocking** for any claim of production commerce readiness.

---

## Exact HEAD and CI

The quoted SHA `02e4b1d4a520492188d6cf8cba40fa866029f63a` **passed**. Current mergeable PR HEAD moved one **docs-only** commit later.

| Item | Value |
|------|--------|
| PR | https://github.com/AURAKU/CELEVENTIC/pull/141 |
| Branch | `integrate/commerce-20261226` |
| Mergeable | **MERGEABLE** (open) |
| Quoted HEAD | `02e4b1d4a520492188d6cf8cba40fa866029f63a` |
| CI on quoted HEAD | **SUCCESS** — [run 51891897823](https://github.com/AURAKU/CELEVENTIC/actions/runs/51891897823) |
| Current remote HEAD (before this docs commit) | `dc0f4af73d63eb7a5e5ed0eec9fbad4a47bffd21` |
| CI on current HEAD | **SUCCESS** — [run 51924252269](https://github.com/AURAKU/CELEVENTIC/actions/runs/51924252269) (integrity job `160538469115`, includes typecheck, lint, auth, authorization, CeleWallet PG integrity, integrity suite, admission, Guide, accept-sqlite, production compilation, artifact package + portability, **Confirm this workflow does not deploy**) |
| Prior green | `ae7f042b` — [run 51890124532](https://github.com/AURAKU/CELEVENTIC/actions/runs/51890124532) |
| Earlier failures (resolved) | `ab8ff7cd` run 51888121434; `5d33775d` run 51889494109 (`test:admission` i18n / CeleBusiness redirect) |
| `02e4b1d4` → `dc0f4af7` | docs only (`docs(commerce): record isolated :3010 candidate HTTP and i18n smoke.`) — **no product code change** |

A follow-up docs commit on this package will produce a new SHA. Treat **`dc0f4af7` as the accepted product HEAD**; wait for integrity on any later docs SHA before merging if exact-head of the markdown itself is required.

---

## Isolated candidate (not production)

| Item | Evidence |
|------|----------|
| Production `:3001` | Overlay still `runtime-integration-c8a751845cf9-ynOItd0kNsKGxdIM3g4j6`. Process pid **1350276** unchanged during this pass. `/celemarket` and `/celeyou/shop` remain **404**. |
| Preview `:3000` | Left running. `/celemarket` **404**. Not used as the commerce candidate. |
| Candidate | `http://127.0.0.1:3010` — `NEXT_DIST_DIR=.next-commerce-verify-20261226`, cwd `/tmp/cele-commerce-extract`, `DATABASE_URL=file:/tmp/pr135-iso-health-2.db` |
| Hardware / CeleMarket persistence | File-backed `.data/celeyou-hardware/store.json` and `.data/celemarket/` — **not** production SQLite/Postgres |
| Local unit tests | `npm run test:celemarket` — **27/27 pass** (2026-12-26) |

GitHub CI artifact from run `51924252269` is the portable compile evidence. The `:3010` host dist is a prior `--no-lint` candidate build of the same product code; it was **not** extracted from GitHub into `/tmp`.

---

## PASS / FAIL matrix

Statuses: **PASS** | **FAIL** | **PARTIAL** | **NOT RUN** (with reason).

| # | Check | Result | Evidence |
|---|--------|--------|----------|
| 1 | Exact HEAD `02e4b1d4` CI | **PASS** | run [51891897823](https://github.com/AURAKU/CELEVENTIC/actions/runs/51891897823) success |
| 1b | Current HEAD `dc0f4af7` CI | **PASS** | run [51924252269](https://github.com/AURAKU/CELEVENTIC/actions/runs/51924252269) success; workflow confirms it does not deploy |
| 2 | Isolated candidate without touching `:3001` | **PASS** | `:3010` serves commerce; prod overlay and pid unchanged; prod commerce routes 404 |
| 3 | `/celemarket` | **PASS** | HTTP 200; screenshot `desktop-celemarket.png` / `mobile-celemarket.png` |
| 3 | `/celeyou/shop` | **PASS** | HTTP 200; screenshot `desktop-celeyou-shop.png` / `mobile-celeyou-shop.png` |
| 3 | Product detail | **PASS** | `/celeyou/shop/personalized-nfc-identity-card-matte-black` 200; PDP shows **OUT OF STOCK**, “Delivery estimates are not live courier GPS”, CeleFind passive only |
| 3 | Saved items | **PASS** | GET `/api/celeyou/hardware/saved` 200; POST toggle saved `hw_tracking_card`; page `/celeyou/shop/saved` 200 |
| 3 | Cart | **PASS** | Guest tokens distinct (`cy_hw_cart`); in-stock add of matte-black **rejected** (`That product is not available to order.`); preorder `hw_tracking_card` add **200** with server quote GH₵799.00 |
| 3 | Checkout page | **PASS** (honesty) | Page 200; “Totals are calculated on the server”; wallet copy “Live wallet collections stay locked… is not live money”; payment methods say connect in Admin |
| 3 | Orders | **PARTIAL** | HTTP checkout fail-closed with sanitized `We couldn't start your payment. Please try again.`; **no order row persisted**; unit tests **PASS** for create-order, mismatch reject, payment-before-fulfillment |
| 3 | `/dashboard/celemarket` | **PASS** (gate) | Unauth 307 → `/auth/login?callbackUrl=/dashboard/celemarket` |
| 3 | `/dashboard/celebusiness` | **PASS** | 307 → `/dashboard/celemarket` (not login) |
| 3 | Admin commerce | **PASS** (unauth) / **PARTIAL** (signed-in browser) | `/admin/celeyou/commerce` and `/admin/celemarket` 307 → login; `/api/admin/celeyou/commerce` **403** unauth. Signed-in UI **NOT RUN** (login limiter fail-closed; not retried) |
| 4 | EN / FR / 简体中文 | **PASS** (HTML) / **PARTIAL** (zh screenshot fonts) | `html lang=fr` + “Achetez, réservez” / “Espace entreprise” / “Boutique d'appareils”; `html lang=zh-CN` + “购物、预订” / “商家工作台” / “CeleYou 官方商店”. Headless Chrome on this host lacked CJK glyphs in PNG captures |
| 4 | Responsive mobile / desktop | **PASS** | 1280×800 and 390×844 screenshots captured |
| 4 | Loading / error | **PASS** | Empty cart copy; incomplete checkout 400; unknown slug UI “Not found” (HTTP 200 — residual) |
| 4 | Navigation | **PASS** | `/market` and `/dashboard/marketplace` → `/celemarket`; CeleBusiness alias as above |
| 4 | Auth denial | **PASS** | Dashboard/admin 307 login; admin APIs 403 |
| 4 | Tenant isolation | **PASS** (guest carts) | Two `cy_hw_cart` tokens; guest B cart empty while guest A mutated |
| 5 | Invitations | **PASS** | `/invite/pzY4F3ENBWnjf2yuQyfcny404IXqIV3l` **200** on candidate **and** production |
| 5 | Ticketing catalogue | **PASS** | `/tickets/catalogue` **200** both |
| 5 | Studio | **PASS** (gate) | `/dashboard/design-studio` 307 login when unauth (same class as prod auth) |
| 5 | Creators / earnings | **PASS** (preserved routes) | `/admin/creators`, `/dashboard/earnings` still auth-gated; PR does not delete creator models |
| 5 | CeleYou public identity | **PASS** | `/u/owuraku-afari` **200** candidate and production |
| 5 | Payment safeguards | **PASS** | Paystack hardware mark-paid only when `metadata.kind === "celeyou-hardware"` **after** verified success; wallet live collections locked; no live charge on this pass |
| 6 | Synthetic order create + failure recovery | **PASS** (fail-closed) | Preorder cart created in file store; checkout mismatch and checkout-with-cart both 400; `orders: []` in store — no fake paid order, no live money |
| 7 | Honest inventory / payments / tracking / device / fulfilment | **PASS** | Catalogue `honesty.fabricatedStock/liveFindMy/liveCourierGps/liveMoney = false`; Find My / Find Hub / GPS advertised as **not certified**; availability `out_of_stock` / `preorder` / `discontinued` from on-hand 0; `liveGps: false` on shipments in tests |
| 8 | Schema / migration safety | **PASS** | `git diff origin/main...integrate/commerce-20261226 -- prisma/` **empty**. File-backed commerce stores. Existing `commerce_unpaid_orders` / `commerce_sandbox_checkout` migrations already on `main`. **No live migration required for this PR** |
| 8 | Artifact provenance | **PASS** (CI) | Run 51924252269 packaged + verified portable artifact; host `:3010` dist is separate candidate, not a GitHub extract into `/tmp` |
| 8 | Preservation | **PASS** | Production overlay, Redis enablement, creator tables, public invite/CeleYou links, ticketing catalogue unchanged on `:3001` |
| 9 | This package | **IMPLEMENTED** | This file |
| 10 | Founder merge / prod deploy | **BLOCKED** | Not granted |

Screenshots and JSON: `/home/celeadmin/ops/celeventic-tmp/pr141-acceptance-20261226/`  
HTTP matrix: `evidence/http-acceptance.json` (53/56 scripted asserts; the 3 “fails” were a false-positive honesty regex, a wrong FR needle, and login limiter fail-closed — see residuals).

---

## Honesty findings (routes)

- Retail `/shop`: unpaid-order copy; “ratings only when real”.
- CeleMarket: live money, escrow, live streaming, courier GPS, unrestricted payouts **not claimed**.
- CeleYou shop: stock from recorded inventory only; photography placeholder until admin upload; Apple Find My / Google Find Hub **not advertised until certified**; delivery **not live courier GPS**.
- Checkout: server totals; CeleWallet live collections locked; methods require Admin → integrations before they are presented as connected.
- Tracking products advertise **CeleFind passive lost-and-found** only.

---

## Unresolved defects (non-blocking for GitHub merge)

1. **Signed-in merchant/admin browser** on `:3010` — credentials login returned fail-closed “Sign-in is temporarily unavailable.” Candidate shares `127.0.0.1:6379` with production; **no further login attempts**. Workspace/admin UI remains **IMPLEMENTED — VERIFICATION PENDING** in a browser.
2. **CeleMarket discovery** prints raw availability keys (`out_of_stock`) instead of the localized “Out of stock” used on the official store PDP.
3. **Unknown PDP slug** returns HTTP **200** with body “Not found” rather than 404.
4. **Checkout HTTP errors** are sanitized to a generic payment-start sentence, so mismatch vs empty-cart vs provider-down are indistinguishable in the API JSON (unit tests still distinguish them).
5. **Headless CJK screenshot fonts** missing on this host; HTML/i18n strings verified by cookie + `lang` + copy needles.
6. **`:3010` isolation gap:** Redis is the same local instance as production. Database and commerce file stores are isolated. Do not point a future candidate at production Redis/auth without a dedicated limiter prefix.

None of these are production-deploy blockers because production is **not** shipping this PR yet.

---

## What this PR includes / excludes

Included: CeleMarket discovery, cart, wholesale RFQ, group-buy hold, Business Workspace, onboarding, admin command, enquire-via-CeleMe, CelePocket catalogue reads; official CeleYou hardware store (`/celeyou/shop`) catalogue, PDP, personalization, cart, checkout, tracking, saved, activation, after-sales; admin NFC staff queue / PO receive / shipment with `liveGps: false`.

Preserved from `main`: creators, earnings, auth, Redis fail-closed limiter, CelePay/CeleWallet ledgers, public links, production icon registry, creator Prisma models.

Excluded: intelligence schema deletions, Pocket autonomy extras, CelePalm Share (PR #142), premium UX restyle (PR #143), live GPS, Find My / Find Hub.

---

## Next founder decision — controlled merge and staged release

**Not executed.** Proposed sequence **after** explicit founder approval of each step:

1. **Merge PR #141** into GitHub `main` only. No systemd apply, no `:3001` restart, no production migration.
2. **Keep production** on `c8a751845cf9` / `ynOItd0kNsKGxdIM3g4j6` until a separate cutover package is signed.
3. **Staged candidate** from the GitHub integrity **artifact** of the merge commit (not a host `next build`, not a `/tmp` extract). Bind a **dedicated** SQLite/file store and a **non-production** Redis prefix or instance so login testing cannot fail-close production.
4. **Signed-in acceptance** on that staged candidate: `/dashboard/celemarket`, `/admin/celemarket`, `/admin/celeyou/commerce`, receive synthetic stock, unpaid/sandbox checkout, EN/FR/zh, mobile/desktop.
5. **Production commerce cutover** remains a later GO/NO-GO. Inventory is currently all on-hand 0 except preorder rows — live catalogue would honestly show out-of-stock/preorder until admin receive is used.

PR #142 (CelePalm Share) and PR #143 (premium UX) stay stacked **after** #141 and are **out of scope** for this merge.

---

## Explicitly NOT AUTHORIZED

- Merge PR #141 (until founder says so in a later message)
- Production deploy, restart, or systemd `apply` on `:3001`
- Live database migrations
- Live payment capture or Paystack secret rotation
- Blind merge of `feature/intelligent-super-app`

---

## Status labels (mandated)

| Item | Label |
|------|--------|
| PR #140 infra on `main` | **VERIFIED** (infra merge only; not production deploy) |
| PR #141 GitHub integrity (`02e4b1d4` and `dc0f4af7`) | **VERIFIED** |
| PR #141 public HTTP + i18n + guest cart/checkout honesty on `:3010` | **VERIFIED** |
| PR #141 signed-in / admin browser | **IMPLEMENTED — VERIFICATION PENDING** |
| Production commerce live | **NOT IMPLEMENTED** |
| Phase 5 approval to merge | **BLOCKED** pending founder merge authorization |
| Phase 5 approval to deploy `:3001` | **BLOCKED** / **NO-GO** |
