# CeleMarket — unified commerce and business ecosystem

**Worktree:** `/home/celeadmin/apps/celeventic-integration-intelligence`  
**Branch:** `feature/intelligent-super-app`  
**Date:** 2026-12-24  
**Production `:3001` and preview `:3000`:** not stopped, redeployed, or migrated.

This is a functional consolidation. Customer-facing Marketplace and standalone CeleBusiness now present as **CeleMarket**. Business Workspace is the merchant OS inside CeleMarket. Internal namespaces, historical financial records, API contracts, and established public URLs stay in place.

CeleYou hardware catalogue, cart, checkout, and fulfillment remain owned by `src/lib/celeyou-hardware/*` and `src/services/celeyou-hardware/*`. CeleMarket consumes those APIs and does not rewrite the hardware engine.

## Status table

| Area | Status | Notes |
|---|---|---|
| Brand consolidation (launcher, nav, landing, search, Guide, EN/FR/zh) | IMPLEMENTED — VERIFICATION PENDING | `/marketplace`, `/shop`, `/dashboard/vendor-portal`, `/store/[slug]` remain live aliases. |
| Icon proposals (review only) | IMPLEMENTED — VERIFICATION PENDING | Three concepts. Not wired into `CELEVENTIC_ICONS`. CeleYou PNG untouched. |
| Unified account and commercial roles | IMPLEMENTED — VERIFICATION PENDING | File-backed roles on one account. Customer role always retained. |
| Customer discovery SHOP/BOOK/RESERVE/HIRE/WHOLESALE/GROUP BUY/RENT | IMPLEMENTED — VERIFICATION PENDING | Reads existing retail, vendor, venue, storefront, and CeleYou hardware catalogues. Isolated DB returned 13 hardware listings and empty retail/vendor sources. |
| Distinct order lifecycles | PARTIAL | Retail unpaid orders, hardware checkout, and vendor bookings stay on their existing owners. |
| Business Workspace | IMPLEMENTED — VERIFICATION PENDING | Reuses merchant catalogue, vendor portal, bookings, quotes. Payroll stays closed. |
| Event vendor preservation | VERIFIED | Vendor records, public `/vendors/[slug]` links, bookings, and quotes were not merged or rewritten. |
| Official CeleYou Store as first-party merchant | VERIFIED | `/celemarket/celeyou` 307 → `/celeyou/shop`. Hardware engine files were not rewritten. Personalized hardware checkout returns the buyer to the official PDP. |
| Retail `/shop` when `commerce_products` absent | VERIFIED | Server catch + `GET /api/commerce/products` honesty flag; empty state + link to `/celeyou/shop` (no fabricated rows). HTTP 200 on `:3025`. |
| Intelligent onboarding | IMPLEMENTED — VERIFICATION PENDING | Business type configures workspace sections. Verification stays `NOT_VERIFIED` until review. |
| Unified checkout and finance | PARTIAL | Reuses unpaid commerce orders, CeleYou hardware checkout, and CelePay routes. Live money is not claimed. |
| Multi-vendor cart | PARTIAL | Merchant allocation is real. Retail checkout writes unpaid orders. Stock is not reserved on that path. Hardware lines stay on the CeleYou owner. |
| Wholesale RFQ | IMPLEMENTED — VERIFICATION PENDING | MOQ enforced. RFQ does not charge. |
| Group buy | IMPLEMENTED — VERIFICATION PENDING | Charge stays closed until threshold, deadline, and verified price. Payment is never marked taken here. |
| CeleMe buyer-seller comms | IMPLEMENTED — VERIFICATION PENDING | `POST /api/celemarket/enquire` sends through existing `messageService`. |
| CelePocket assistance | PARTIAL | Local parser accepts CeleMarket listing and workspace questions. `/api/celemarket/pocket` returns authorized catalogue and workspace facts. Local deterministic only. |
| Social / digital / live commerce | PARTIAL | Architecture and honesty copy exist. Live streaming is not operational. |
| Trust, reports, admin investigation | IMPLEMENTED — VERIFICATION PENDING | Reports persist. Admin can investigate, resolve, or dismiss. Verified ≠ quality guarantee. |
| Admin command center | IMPLEMENTED — VERIFICATION PENDING | Extends `/admin`. Least privilege. No SQL/shell. Snapshot now includes business, RFQ, and group-buy rows. Unauthenticated API 403. |
| Premium product design | IMPLEMENTED — VERIFICATION PENDING | Mobile-first CeleMarket chrome and shopping ↔ workspace switch. Visual identity otherwise preserved. |
| Production protection | VERIFIED | No production DB reset, no `:3001` change, no destructive merge. |
| Browser journeys on `:3000` / `:3001` | NOT APPLICABLE | Those ports stayed protected. Isolated checks used unit tests and candidate port `3025`. |

## Reused vs new vs blocked

### Reused
- Retail catalogue, storefronts, saved products, unpaid orders: `src/services/commerce/*`, `/shop`, `/store/[slug]`, `/dashboard/commerce/*`
- Event vendors, venues, quotes, bookings, reviews: `/marketplace`, `/vendors/[slug]`, `/dashboard/vendor-portal`, `/api/marketplace/*`, `/api/vendor-os/directory`
- Official CeleYou hardware catalogue, cart, checkout, fulfillment: `/celeyou/shop`, `/api/celeyou/hardware/*`, `src/services/celeyou-hardware/*` (owned by the parallel hardware workstream)
- Payments: CelePay / CeleWallet routes and existing Paystack/wallet APIs. Ledger namespace `celewallet` unchanged. SQLite payment guard not weakened.
- Messaging: CeleMe `messageService.send`
- Auth, admin session, i18n, Guide catalog

### New
- Identity: `src/lib/ecosystem/celemarket-identity.ts`
- File-backed commercial state: `.data/celemarket/store.json` via `src/lib/celemarket/store.ts`
- Discovery aggregator: `src/services/celemarket/discovery.service.ts`
- Workspace / onboarding: `src/services/celemarket/workspace.service.ts`
- Customer routes: `/celemarket`, `/celemarket/cart`, `/celemarket/wholesale`, `/celemarket/group-buy`, `/celemarket/celeyou`
- Workspace routes: `/dashboard/celemarket`, `/dashboard/celemarket/onboarding`
- Admin: `/admin/celemarket`, `/api/admin/celemarket`
- APIs: `/api/celemarket/discovery|cart|workspace|onboarding|wholesale|group-buy|reports|enquire|pocket`
- Icon proposals: `celemarket-exchange`, `celemarket-orbit`, `celemarket-commons`

### Blocked (external / legal / native)
- Live money collections, escrow, unrestricted payouts, cross-border checkout — `BLOCKED` pending authorized rails and founder approval
- Live streaming / live video commerce — `NOT IMPLEMENTED` as an operational service
- Fabricated courier GPS — not implemented and not claimed
- Payroll — `NOT IMPLEMENTED`
- Native apps — Discover catalog updated in contracts; native clients remain a separate workstream
- Production SQLite additive commerce tables on this isolated worktree DB were absent (`commerce_products` missing). Discovery and `/shop` fall back honestly and do not invent retail rows. Official hardware remains listed from the CeleYou store.

## Aliases and redirects

| Incoming | Behaviour |
|---|---|
| `/marketplace` | Remains the event vendor feed, branded as CeleMarket |
| `/shop` | Remains the retail catalogue |
| `/dashboard/marketplace` | Redirects to `/celemarket` |
| `/market` | Redirects to `/celemarket` |
| `/dashboard/celebusiness` | Redirects to `/dashboard/celemarket` |
| `/dashboard/vendor-portal` | Unchanged vendor operations |
| `/celeyou/shop` | Official CeleYou Store owner |
| `/celemarket/celeyou` | Redirects to `/celeyou/shop` |
| `/vendors/[slug]`, `/store/[slug]` | Unchanged public links |

## Key routes

- Customer: `/celemarket`
- Cart: `/celemarket/cart`
- Wholesale RFQ: `/celemarket/wholesale`
- Group buy: `/celemarket/group-buy`
- Official store pointer: `/celemarket/celeyou` → `/celeyou/shop`
- Workspace: `/dashboard/celemarket`
- Onboarding: `/dashboard/celemarket/onboarding`
- Admin: `/admin/celemarket`
- Icon review: `/admin/icons/proposals`

## Honesty

CeleMarket does not claim live money, escrow, live streaming, fabricated stock, courier GPS, unrestricted payouts, fabricated sales, or payroll. A verified badge is not a quality guarantee. Group-buy payment stays closed until threshold, deadline, and verified price are all met. Retail cart checkout currently saves unpaid orders through the existing unpaid-order owner. Hardware checkout stays on the CeleYou store. Discovery listing a CeleYou card as `verified` means official first-party merchant identity, not a quality guarantee and not live stock.

## Tests

```
npx tsx --test src/lib/celemarket/__tests__/celemarket.test.ts \
  src/lib/celeyou-hardware/__tests__/hardware-commerce.test.ts \
  src/lib/icons/__tests__/proposals.test.ts \
  src/lib/ecosystem/__tests__/product-boundaries.test.ts \
  src/lib/ecosystem/__tests__/vision-correction.test.ts \
  src/lib/ecosystem/__tests__/celebusiness.test.ts \
  src/lib/i18n/__tests__/locale-catalog.test.ts \
  src/lib/ecosystem/__tests__/cm1-celeme-capabilities.test.ts \
  src/services/celepocket/__tests__/local-command.test.ts
```

Result: **57 passed, 0 failed, 1 skipped** (2026-12-24). The skip is the CelePocket sqlite confirm test: isolated DB has no users table.

Catalogue probe on this worktree: discovery returned 13 official CeleYou hardware listings and honesty flags with `liveMoney: false`, `fabricatedStock: false`, `liveCourierGps: false`, `liveStreaming: false`, `escrow: false`. Retail and vendor tables were absent from the isolated `prisma/dev.db`, and those sources returned empty rather than fabricated rows.

Isolated HTTP checks used candidate port `3025` (`NEXT_DIST_DIR=.next-commerce-final`):

| Route | Result |
|---|---|
| `/celemarket` | 200 |
| `/celemarket/cart` `/wholesale` `/group-buy` | 200 |
| `/marketplace` | 200, vendor feed alias preserved |
| `/api/celemarket/discovery` | 200, 13 hardware items, honesty flags false |
| `/celeyou/shop` | 200 |
| `/celemarket/celeyou` | 307 → `/celeyou/shop` |
| `/dashboard/celebusiness` | 307 → `/dashboard/celemarket` |
| `/dashboard/marketplace` `/market` | 307 → `/celemarket` |
| `/shop` | 200 with honesty empty state when `commerce_products` is absent |
| `/api/commerce/products` | 200, `catalogueUnavailable: true`, 0 items |
| `/api/celemarket/cart` unauthenticated | 401 |
| `/api/admin/celemarket` unauthenticated | 403 |
| `/dashboard/celemarket` `/admin/celemarket` | 307 to login |

`:3000` and `:3001` stayed listening and were not restarted. Isolated candidate `3025` was stopped after the checks.

## Remaining gaps

- Paid retail checkout, inventory reservation, merchant payables, and settlement reporting still depend on the existing payment repair and must not bypass the sqlite payment guard.
- POS, payroll, warehouse transfers, courier APIs, affiliate payouts, and licensed digital delivery are workspace links or architecture only where the underlying owner is not yet live.
- Group-buy campaigns are file-backed; none are seeded, so the public list is empty until a merchant or admin creates one.
- Full authorized + unauthorized + EN/FR/zh browser verification on a populated commerce database is still pending.
- Icon concepts remain review-only until founder approval.
- Admin chrome still includes English source labels.

## Recovery

CeleMarket commercial extras live in `.data/celemarket/store.json`. Deleting that file resets roles, carts, RFQs, group buys, and reports only. It does not touch SQLite vendors, products, wallets, tickets, invitations, QR, or NFC records.
