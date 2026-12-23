# Celeventic 2.0 — COM-0 / TIX-0 Consolidated Expansion Assessment

**Status:** COM-0 + TIX-0 complete (assessment only)  
**Branch tip at authorship:** `afe2c40c`+  
**Provisional names:** CeleMarket · CeleTickets · CeleStudio (planning only — **no route/model renames**)  
**Boundaries:** No AWS provision · no deploy · no prod DB · no live money · no destructive schema · EventOS remains flagship, not platform ceiling  

This document audits **existing code**, classifies maturity, and proposes the smallest safe increments after owner approval. It reuses prior RTM and service evidence rather than inventing greenfield systems.

---

## 1. Existing commerce implementation maturity

| Capability | Maturity | Evidence |
|---|---|---|
| Vendor directory / profiles | **IMPLEMENTED — PARTIALLY TESTED** | `Vendor`, vendor-os APIs, `/marketplace` |
| Categories / plans / media | **IMPLEMENTED** | `VendorCategory`, `VendorMedia`, rate cards |
| Verification requests | **PARTIAL** | `VendorVerificationRequest` — workflow maturity uneven |
| Bookings | **IMPLEMENTED — TESTING PENDING** | `VendorBooking`, `marketplace-booking.service` |
| Quotes / RFQ-like flow | **IMPLEMENTED — PARTIAL** | `VendorQuote` + versions; not full B2B RFQ suite |
| Reviews | **IMPLEMENTED — PARTIAL** | `VendorReview`, marketplace-review service |
| Disputes | **PARTIAL** | `MarketplaceDispute` model + admin paths |
| Commission rules | **PARTIAL** | `MarketplaceCommissionRule` |
| Escrow holds/releases | **IMPLEMENTED — REG/LEGAL CAUTION** | `marketplace-escrow.service` — **must not be marketed as regulated escrow** without authorization |
| Multi-currency catalog helpers | **FOUNDATION** | `src/services/commerce/*` (catalog/pricing/currency) |
| Generic retail SKU / cart / multi-seller checkout | **NOT IMPLEMENTED** | `ProductSku` maps to **`production_skus`** (CeleYou hardware), not retail catalog |
| Wholesale MOQ / tiers / landed cost | **NOT IMPLEMENTED** | — |
| Social / live shopping | **NOT IMPLEMENTED** | Media/video exist elsewhere; not shoppable commerce |
| Cross-border trade protection | **NOT IMPLEMENTED** | Regulatory + PSP dependent |

**Summary:** Current “marketplace” is a **verified event-vendor / service marketplace**, not a Taobao/Amazon-class goods marketplace. Reuse it as a **service vertical** inside CeleMarket rather than duplicating it.

---

## 2. Existing ticketing implementation maturity

| Capability | Maturity | Evidence |
|---|---|---|
| Ticket types / orders | **IMPLEMENTED** | `Ticket`, `TicketOrder`, `TicketPromo` |
| Inventory + soldCount | **IMPLEMENTED — CONCURRENCY TESTED (PG)** | `ticket.service`, `ticket-concurrency.pg.test` |
| Payment-linked ledger | **IMPLEMENTED** | `ticket-ledger.service` (idempotent fee/gross/refund) |
| QR admission / scan | **IMPLEMENTED** | `qr-admission`, admission services, pass tokens |
| Offline admission | **PARTIAL / FOUNDATION** | `offline-admission`, offline-store — device acceptance pending |
| Seating (event tables / ceremony) | **IMPLEMENTED — EVENT-CENTRIC** | `SeatingPlan`, studio seating — **not** stadium/cinema GA engine |
| Venues (listing/booking) | **IMPLEMENTED — MARKETPLACE VENUE** | `Venue` model — rental listing, not seatmap inventory |
| Zone / multi-day / season entitlements | **PARTIAL / MISSING** | Vendor team passes & guest passes exist; no full entitlement engine |
| Ticket Studio (visual) | **PARTIAL** | Design studio exists; ticket-specific protected QR canvas incomplete as TIX-3 |
| Transfer / resale / wallet passes | **NOT / PARTIAL** | Must not claim Apple/Google Wallet live |
| Organizer sales command centre | **PARTIAL** | Dashboard tickets + EventOS workspace; not full TIX-7 |

**Summary:** Strong **payment-verified ticket ledger + admission security** for event tickets. Weaknesses are **stadium-scale seating**, **entitlement switching**, **wallet passes**, and **professional Ticket Studio** separation of design vs credentials.

---

## 3. Reusable components (do not duplicate)

| Domain | Reuse |
|---|---|
| Identity | CeleID / NextAuth sessions, roles, org members |
| Messaging | CeleMe (`UserMessage`, outbox/SSE) for buyer↔seller |
| Payments | Paystack via Admin Integrations connect; payment + webhook logs |
| Finance | CeleWallet PG16 ledger (sandbox); Event/Ticket ledger books |
| Media | Uploads, private media vault patterns, Memory Vault |
| Search | Universal search / scanner routing |
| Vendor OS | Profiles, media, leads, quotes, bookings |
| Admission | Gate scan, pass tokens, offline foundations |
| Studio | Design studio / seating studio engines |
| Admin | Domain sidebar — extend with Commerce / Ticketing domains |

---

## 4. Missing capabilities (priority gaps)

**Commerce (CeleMarket):** retail product catalog + variants/SKU, inventory warehouses, multi-seller cart, checkout state machine, fulfillment/shipping, returns, creator/affiliate, wholesale MOQ/RFQ completeness, social commerce, cross-border estimates.

**Ticketing (CeleTickets):** inventory types beyond FREE/PAID event tickets, venue seatmap engine with holds, entitlement state machine, ticket presentation studio, transfer/resale policy engine, wallet/NFC integrations, organizer fraud command centre.

---

## 5. Domain architecture (boundaries)

```
CeleID ──► Merchant / Organizer / Buyer actors
Commerce Engine (new books) ──► Catalog · Inventory · Cart · Order · Fulfillment · Returns
Ticketing Engine (extend) ──► Inventory · Hold · Purchase · Entitlement · Admission
Financial Engine ──► CeleWallet + Ticket/Event books (no shadow balances)
Payment Engine ──► CelePay orchestration (gated)
Communication ──► CeleMe
Studio ──► Presentation only (never mutates credentials)
Trust ──► Verification · disputes · fraud (no fake escrow marketing)
```

**Accounting:** separate books/accounts for customer payments, merchant/organizer obligations, platform fees, refunds, promotions, shipping, tax — **integer minor units**, idempotency, reconciliation. Preserve CeleWallet ≠ Event Wallet ≠ ticket ledger boundaries.

---

## 6. Database impact (non-destructive plan)

| Phase | Approach |
|---|---|
| COM-1+ | **New** tables for storefront/product/variant/inventory/cart/order (prefix `cm_` or `commerce_`) — do **not** overload `production_skus` |
| Vendor marketplace | Keep `Vendor*` as service-category merchants; optional link `merchantProfileId` |
| TIX-1+ | Extend ticket inventory with typed offers; **new** `VenueLayout` / seat hold tables separate from guest `SeatingPlan` |
| Migrations | Additive only; no renames of public routes or existing ticket/vendor maps |

---

## 7. API requirements (initial)

**Commerce:** `/api/commerce/storefronts`, `/products`, `/cart`, `/checkout`, `/orders`, `/fulfillment`, seller `/api/business/catalog` — all paginated, authz by CeleID.

**Ticketing:** extend `/api/tickets/*`, `/api/admission/*`, add `/api/venues/layouts`, `/holds`, `/entitlements` — server-authoritative capacity.

**Shared:** Paystack initialize/verify; CeleMe thread open from order/ticket context; scanner namespace routing.

---

## 8. Mobile screen inventory (planning)

**Shopper:** Home feed · Categories · Search · PDP · Storefront · Cart · Checkout · Orders · Track · Returns · Seller chat  
**Seller:** Onboarding · Store builder · Catalog · Inventory · Orders · Finance · Marketing · Analytics  
**Ticket buyer:** Event offer · Seat map · Checkout · Ticket wallet · Transfer · Directions  
**Organizer:** Inventory · Sales · Admission live · Refunds · Staff scanners · Incidents  

Native: reuse `@celeventic/contracts` + design-tokens; **no WebView wrapper**.

---

## 9. Seller and organizer workflows (smallest useful paths)

**Seller MVP (post COM-1/2/4):** register business → create storefront → add 1 product with media → receive paid order → message buyer via CeleMe → mark fulfilled.  
**Organizer MVP (post TIX-1/4/7):** create ticket types → sell with capacity lock → issue QR ticket → scan admit → refund with ledger.  
**Seatmap MVP (TIX-2):** one cinema/theatre template → hold → purchase → assign seat entitlement (without breaking guest seating studio).

---

## 10. Security and regulatory dependencies

- Live money / merchant settlement / escrow claims → **regulatory + PSP + Phase 10.3 gates**
- Cross-border payments / trade protection → licensed partners
- KYC/KYB for sellers → CeleBusiness verification
- IP / prohibited goods policies → Trust Centre + admin ops
- Admission fraud → existing scan conflict handling; no “screenshot-proof” claims
- Privacy → CeleID policies; CelePocket consent before assistance on commerce/tickets

---

## 11. AWS infrastructure implications (evaluate only)

| Need | Why |
|---|---|
| PostgreSQL 16 | Commerce concurrency + ticket inventory under load |
| Redis | Holds, rate limits, realtime |
| Object storage + CDN | Product/ticket media |
| Workers | Fulfillment, scan sync, search index |
| Search (OpenSearch/Meilisearch later) | Catalog + ticket discovery |
| STUN/TURN later | Unrelated CM-4 calling — separate |

**Do not provision** until operator expenditure approval.

---

## 12. Native mobile implications

- Camera QR for tickets + commerce codes via universal scanner contracts  
- Secure ticket storage / wallet pass prep (TIX-8)  
- Push for order/ticket updates  
- Ghana-first: low bandwidth media, progressive lists, offline admission limits documented  

---

## 13. Prioritized implementation checkpoints

### Commerce (after COM-0 approval)

| CP | Increment | Depends |
|---|---|---|
| **COM-1** | Merchant profile + storefront shell linked to Vendor/CeleBusiness | CeleID |
| **COM-2** | Product + variant + inventory (new tables) | COM-1 |
| **COM-3** | Discovery/search/PDP (mobile-first) | COM-2 |
| **COM-4** | Cart + checkout + order state machine + Paystack | COM-2, Pay |
| COM-5+ | Fulfillment → returns → wholesale → social → cross-border | prior |

### Ticketing (after TIX-0 approval)

| CP | Increment | Depends |
|---|---|---|
| **TIX-1** | Typed inventory offers + capacity states (extend ledger) | tickets ledger |
| **TIX-2** | Venue layout + seat holds (new; parallel to guest seating) | TIX-1 |
| **TIX-3** | Ticket Studio presentation (QR protected component) | Studio |
| **TIX-4** | Digital ticket UX (countdown, directions, history) | TIX-1 |
| TIX-5+ | Entitlements → transfer/resale → organizer OS → wallets | prior |

**Parallel (already authorized):** continue CeleMe CM / CelePocket CP-1+ / UX-1 without blocking on COM/TIX implementation.

---

## 14. Functional and visual acceptance criteria

**Functional:** real create→buy→pay(sandbox)→fulfill/admit paths; no dead buttons; paginated lists; cross-account isolation; ledger reconciliation; concurrency non-oversell.  
**Visual:** Celeventic identity; Alipay/WeChat/Taobao **usability** benchmarks without copying assets; inspiration-image lock still pending for super-app shell.  
**Honesty:** escrow, wallet passes, live shopping viewers, cross-border protection — never claimed operational without auth.

---

## 15. Requirements traceability updates

See RTM rows `CEL-COM-000`, `CEL-TIX-000` in `docs/roadmap/CELEVENTIC_REQUIREMENTS_TRACEABILITY.md`.

---

## Smallest useful increments (safe after approval)

1. **COM-1** storefront + merchant link (no full catalog rewrite)  
2. **COM-2** single-SKU product create/list for one seller  
3. **TIX-1** explicit ticket offer states on existing events  
4. **TIX-4** polish digital ticket presentation without breaking QR authority  

Stop for owner approval before COM-1/TIX-1 coding if branding (CeleMarket/CeleTickets) or financial book design needs sign-off.
