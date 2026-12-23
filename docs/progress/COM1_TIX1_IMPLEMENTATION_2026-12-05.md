# COM-1 / TIX-1 implementation evidence — 2026-12-05

**Baseline used:** actual HEAD prior to this work was `7d2ce292` (reported `08f38f51` is an ancestor only).  
**CP-2 / CP-3:** already present at `07b3270d`+ — extended with memory confidence + search only (not restarted).  
**COM-0 / TIX-0:** assessment at `9374134f` — not repeated.

## COM-1 — Merchant & storefront foundations

| Capability | Status |
|---|---|
| Merchant registration (individual/business) | Implemented |
| Optional Vendor link (no identity duplication) | Implemented |
| Store create / brand / publish / draft | Implemented |
| Public storefront `/store/[slug]` | Implemented |
| Trust badge only from real verification records | Implemented |
| CeleMe inbox link | Implemented |
| Staff OWNER/MANAGER/STAFF | Implemented (API) |
| Product catalog | **Not** — COM-2 |
| Admin suspend / verification setters | Service methods present |

**Routes:** `/dashboard/commerce/store`, `/store/[slug]`  
**APIs:** `GET/POST /api/commerce/merchants/me`, `POST /api/commerce/storefronts`, `GET /api/commerce/storefronts/[slug]`  
**Test:** `com1-merchant-storefront.test.ts` **PASS**

## TIX-1 — Advanced inventory / offer types

| Capability | Status |
|---|---|
| Extended offerClass (GA, VIP, early bird, …) | Implemented (string column) |
| inventoryState DRAFT→ON_SALE→PAUSED/SOLD_OUT/CLOSED | Implemented |
| Sales windows + maxPerOrder | Implemented |
| Preserve legacy PAID sellable tickets | Default inventoryState ON_SALE |
| Block sold→DRAFT | Implemented |
| Purchase gate for pause/close/windows | Wired into ticket.service |
| Venue maps / wallet / NFC | **Not claimed** |

**APIs:** `GET/POST /api/tickets/offers`, `PATCH /api/tickets/offers/[id]/state`  
**Test:** `tix1-ticket-offers.test.ts` **PASS**

## Migration

`prisma/migrations/20261205220000_com1_tix1_foundations` — additive; applied to local `prisma/dev.db` (migrate deploy still P3005 on non-empty SQLite).

## Maturity labels

| Checkpoint | Implemented | Tested | Accepted | Deployed |
|---|---|---|---|---|
| CP-2/3 | Yes | Yes (local) | No (auth browser pending) | No |
| COM-1 | Yes | Yes (local) | No | No |
| TIX-1 | Yes | Yes (local) | No | No |
