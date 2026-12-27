# CeleYou intelligent hardware commerce and device ecosystem

Branch: `feature/intelligent-super-app`  
Worktree: `/home/celeadmin/apps/celeventic-integration-intelligence`  
Production `:3001` and preview `:3000` were not stopped, redeployed, or migrated.  
No commit, push, or deploy.

This is an implementation record. Live money, live Find My, live courier GPS, E2E encryption, and fabricated stock are not claimed.

## Inspected and reused

| Existing owner | Reuse |
|---|---|
| CeleYou identity, QR, `/n/{token}` NFC | Public destinations stay stable. Hardware NFC URLs must be `/n/{token}` with no secrets. |
| Production Hub `/admin/celeyou/production` | Manufacturing, workstation NFC write, QC, dispatch, warranty, SKU inventory remain the factory floor. |
| Concierge + CeleYou billing checkout | `paymentService.initializePayment` with metadata kind `celeyou-hardware`. Sqlite live-charge guard is unchanged. |
| CelePay / CeleWallet | Ledger namespace `celewallet` stays. Live merchant collections stay gated. Sandbox debit is labeled sandbox. |
| CeleFind | Passive lost-and-found only. Hardware adapter still refuses live location. |
| CelePocket local command | Deterministic account reads. No remote model. |
| Brand lock | `public/digital-cards/brands/celeyou-mark.png` unchanged. |
| i18n | Existing `extra-translations` + `zh-messages`. |
| Guide | Studio help topics and CeleYou catalog synonyms/routes. |

A second order engine, payment rail, identity model, catalogue owner, or financial ledger was not created. Customer commerce state is file-backed under `.data/celeyou-hardware/` so production SQLite is not migrated.

## Implemented

- Public shop `/celeyou/shop` for guests and registered users: landing, featured, categories, search/filter, comparison, PDP, cart, checkout, tracking, saved items.
- Saved hardware items persist on the existing file store for guests and signed-in accounts. `/celeyou/shop/saved` lists hydrated products. Guest saves merge onto the account after sign-in.
- Admin-configurable hardware catalogue covering the founder categories. New products can be upserted without a source change. Uncertified Find My / Find Hub / network tracking cannot be advertised.
- Personalization payload on cart items: existing/later profile, cardholder, finishes, corporate rows. Personalized products cannot be added by slug alone.
- Server-side pricing, promo math, delivery, tax, reservation, oversell protection.
- Guest and registered checkout. Paystack initialize reuse. Wallet path refuses live collections and guests.
- Payment confirmation required before personalization/fulfillment. Customers review and approve artwork on the tracking page before production. Guests use the checkout tracking credential. Artwork locks after production starts.
- Checkout payment-start failure now returns the failed order and tracking credential, with `paymentState: FAILED`.
- Fulfillment state machine with validated transitions and verified-event requirement.
- NFC programming assignment, serial uniqueness, public URL mapping.
- Admin NFC staff queue on `/admin/celeyou/commerce`: select a paid production item, copy or write the public `/n/{token}` URL, record the serial, and show the one-time activation code once. Production Hub remains the factory workstation.
- Admin purchase-order receive, manual shipment record (`liveGps: false`), and after-sales resolve.
- Activation with one-time credential. Serial or profile QR alone is refused.
- My Devices, BYO NFC (third-party: no warranty/tracking claim), reassignment without replacing hardware.
- Customer tracking view without staff notes or provider errors. Guest lookup requires the tracking credential.
- Returns/warranty case open from tracking after delivery. Guest after-sales requires the tracking credential. Unpaid or undelivered orders cannot open a return.
- Admin command center `/admin/celeyou/commerce` with server-side permission checks.
- CelePocket questions: order location, arrival, activate, accessories, tracking card.
- In-app notifications recorded. Email/SMS/push/CeleMe stay skipped until those providers are configured.
- CeleMarket discovery lists official hardware and sends buyers to `/celeyou/shop/[slug]`. CeleMarket cart checkout hands personalized hardware back to that store instead of inventing a second hardware cart.

## Honest external / native / infra needs

- Approved product photographs are not in the repo. Storefront shows the official CeleYou mark until admin uploads photos.
- Paystack keys are required to open a real checkout. Isolated candidate on `:3025` created an order, then failed payment start (`Payment environment sandbox cannot open a live payment.`), marked `FAILED` / `PAYMENT_FAILED`, and released reservation.
- Live CeleWallet merchant collections remain locked.
- Courier APIs are unconfigured. Delivery dates are estimates. Manual fulfillment only.
- Apple Find My, Google Find Hub, BLE finding, battery, sound, and live GPS stay uncertified.
- Native NFC write remains Chrome-on-Android where `NDEFReader` exists. Other platforms copy the public URL.
- Production Hub Prisma tables remain the factory system. This commerce layer does not auto-queue hub jobs until a later authorized bridge.
- Email/SMS/push delivery needs configured providers.
- Isolated `prisma/dev.db` on this worktree has 0 tables. Catalogue, cart, and orders used the file store. Auth-backed admin/devices pages redirected to login.

## Verification

| Check | Result |
|---|---|
| Unit tests `src/lib/celeyou-hardware/__tests__/hardware-commerce.test.ts` | 13/13 pass (2026-12-24) |
| Targeted suite including CeleMarket, locale, proposals, product boundaries, vision correction, CeleMe, CelePocket local command | 57 pass, 0 fail, 1 skip (sqlite users table absent) |
| Saved items + `/celeyou/shop/saved` API + owner-scoped lists | unit + HTTP: POST saved `hw_keychain`; page 200 |
| Artwork save + approve on order track | covered by unit tests; guest + signed-in actor |
| Admin NFC programming queue | backend + UI shipped; unauthenticated admin API 403; browser pass pending |
| Paystack verify / webhook → `markHardwarePaidFromVerifiedPayment` in `payment.service.ts` | wired for `metadata.kind === "celeyou-hardware"` |
| Locale catalog + `CELEYOU_HARDWARE_TRANSLATIONS` EN/FR/zh | pass |
| Brand lock | pass; PNG mtime unchanged |
| CelePocket local command parser | pass |
| Candidate `http://127.0.0.1:3025/celeyou/shop` | HTTP 200 |
| PDP `/celeyou/shop/personalized-nfc-identity-card-matte-black` | HTTP 200 |
| Cart / checkout / saved pages | HTTP 200 |
| `GET /api/celeyou/hardware/catalogue` | 13 products; stock 0; Find My false; tracking card `preorder` |
| Out-of-stock basic card and keychain add | refused: `That product is not available to order.` |
| Preorder tracking card add | server quote GH₵799.00 |
| Guest checkout without live Paystack | HTTP 200; `paymentStarted: false`; order `FAILED`; tracking secret returned |
| Guest track without credential | 404 |
| Guest track with credential | 200; milestone Payment failed |
| Guest after-sales without credential | 400 Not allowed |
| Guest return before delivery | 400 not eligible |
| Admin commerce API unauthenticated | 403 |
| Devices API unauthenticated | 401 |
| Browser click-through | Browser tools were not available. Curl/tests used on `:3025`. |
| `:3000` / `:3001` | Still listening; not bound by this work |

## Status table

| Capability | Status |
|---|---|
| Architecture reuse / no duplicate ledger | VERIFIED |
| Premium storefront (guest + registered) | IMPLEMENTED — VERIFICATION PENDING |
| Saved items + `/celeyou/shop/saved` | VERIFIED (unit + HTTP); IMPLEMENTED — VERIFICATION PENDING (browser) |
| Hardware catalogue + capability honesty | VERIFIED |
| Admin product upsert without code change | IMPLEMENTED — VERIFICATION PENDING |
| Customization studio + artwork save/approve | VERIFIED (unit); IMPLEMENTED — VERIFICATION PENDING (browser) |
| Cart, server totals, reservation, oversell | VERIFIED |
| CelePay checkout reuse + webhook PAID hook | VERIFIED (code path + failed-start honesty); IMPLEMENTED — VERIFICATION PENDING (live Paystack) |
| CeleWallet checkout | BLOCKED |
| Inventory receive / low stock / PO | VERIFIED (unit PO receive); IMPLEMENTED — VERIFICATION PENDING (admin UI) |
| Fulfillment state machine | VERIFIED |
| NFC programming queue + staff workflow | IMPLEMENTED — VERIFICATION PENDING |
| Delivery / logistics adapters | PARTIAL |
| Customer order tracking + artwork review UI | VERIFIED (HTTP guest credential); IMPLEMENTED — VERIFICATION PENDING (browser) |
| Notifications + CelePocket | PARTIAL |
| Activation and ownership | VERIFIED |
| My Devices + BYO NFC | IMPLEMENTED — VERIFICATION PENDING |
| CeleFind | PARTIAL |
| Returns / warranty / after-sales | VERIFIED (credential + delivery gate); PARTIAL (no live refund rail) |
| Admin commerce command center | IMPLEMENTED — VERIFICATION PENDING |
| Guide + EN/FR/zh | IMPLEMENTED — VERIFICATION PENDING |
| Live money / Find My / courier GPS | BLOCKED |
| Production photography | BLOCKED |
| Production SQLite migration | NOT APPLICABLE |

## 17-point completion report

1. **Existing issues identified:** Customer hardware journeys were disconnected. Production Hub could manufacture, but guests had no shop, cart, payment-gated fulfillment, or activation. Tracking claims had to stay honest. Later resume work found stale checkout payment state after a failed start, and after-sales that could open a return before delivery.
2. **Duplicate functionality consolidated:** Checkout reuses CelePay initialize. NFC destinations reuse `/n/{token}`. Factory work stays on Production Hub. No second ledger. CeleMarket consumes this store; it does not rewrite the hardware engine.
3. **Features preserved:** Existing CeleYou URLs, QR, NFC mappings, concierge, subscriptions, Production Hub, CeleFind refusals, brand lock PNG.
4. **Functionality improved:** Identity hub now links Shop devices and My devices. Pocket can answer hardware questions from account records. Saved items, artwork approval, and admin NFC queue are connected to the same file store.
5. **New functionality implemented:** File-backed hardware commerce, storefront, cart, checkout gate, fulfillment, activation, admin commerce APIs, saved items, artwork review, NFC queue, PO receive, manual shipment record.
6. **Administrative controls updated:** `/admin/celeyou/commerce` plus existing Production Hub. APIs enforce admin/production permissions. Unauthenticated admin GET returned 403.
7. **Guide documentation updated:** Studio help topics Shop devices and My devices. Catalog synonyms and routes include `/celeyou/shop` and `/celeyou/shop/saved`. Shop help states that production waits for customer artwork approval.
8. **English translation coverage:** New `celeyou.shop_*` and related keys in extra-translations. Some admin labels remain English in source.
9. **Chinese translation coverage:** Matching zh keys added. Locale catalog test passed.
10. **French translation coverage:** FR values shipped with the new keys.
11. **Security and permission verification:** Activation refuses serial-only claims. NFC URLs reject secrets. Admin and devices APIs refuse unauthenticated callers. Guest tracking and after-sales require the checkout credential. Payment sqlite guard not weakened.
12. **Cross-service integration verification:** CelePay initialize reused. CeleWallet live collections refused. CeleFind live location still unavailable. CelePocket local command only. CeleMarket official-store pointer redirects to `/celeyou/shop`.
13. **Browser test results:** Browser tools unavailable. Curl on isolated `:3025` verified shop, PDP, saved items, catalogue honesty, OOS refusal, preorder quote, failed checkout honesty, guest tracking credential, after-sales gate, and admin 403.
14. **Performance verification:** Catalogue is in-process file store. No unbounded production query added.
15. **Screenshots where appropriate:** None. Browser session was not available.
16. **Exact commit and preview build information:** No commit. Isolated candidate `NEXT_DIST_DIR=.next-commerce-final` on port `3025`. Preview `:3000` and production `:3001` unchanged. Candidate stopped after checks. `tsconfig.json` restored after Next auto-edit.
17. **Remaining limitations and blockers:** Product photography; Paystack keys on a real environment; live wallet collections; courier APIs; certified tracking hardware; email/SMS/push; Production Hub auto-queue bridge; remaining hardcoded admin labels; full browser EN/FR/zh pass; founder-approved deploy.

**Overall:** IMPLEMENTED — VERIFICATION PENDING. Not production-ready. Not live commerce.
