# Ecosystem feature registry

Evidence date: 11 December 2026. Route discovery is `src/quality/route-inventory.json`: 761 routes, 216 pages, 545 handlers, **0 verified**. A page or model is not completion. Later commits add the paged sample identity, catalogue opening corrections, the soundtrack registry, and the marketplace proposal.

Classifications: `NOT_STARTED`, `UI_ONLY`, `PARTIALLY_IMPLEMENTED`, `BACKEND_IMPLEMENTED`, `SANDBOX_VERIFIED`, `INTEGRATION_VERIFIED`, `PRODUCTION_BLOCKED`, `PRODUCTION_READY`, `LIVE_VERIFIED`.

Nothing below is `PRODUCTION_READY` or `LIVE_VERIFIED` except the public marketing homepage HTTP check.

| Feature | Purpose | Implementation | Readiness | Evidence | Blocker |
|---|---|---|---|---|---|
| Public homepage | Marketing entry | `/` renders on the integration preview and `https://www.celeventic.com/` returned HTTP 200 after a 301 from `celeventic.com` | LIVE_VERIFIED for HTTP only | curl 11 Dec 2026. Feature tiles on that page were not journey-tested | Do not treat 200 as product acceptance |
| Invitations catalogue | Choose a template | 48 code templates, publication fingerprint gate, eight dedicated heroes in `f1ade1dd` | PARTIALLY_IMPLEMENTED | Heroes unchanged. Floral, kente heritage, passport, and kente court skip the shared name seal. Passport uses the passport cover. Kente openings use cloth colours. Letter instruction contrast raised. Motion previews unpublished | Full RSVP journey not re-shot. Three licensed recordings still absent |
| Paged invitation preview | Show the template's own sample | `/invitations/preview/[slug]` now uses `CATALOG_DEMO_IDENTITIES` | PARTIALLY_IMPLEMENTED | Test `catalog-preview-event.test.ts`. Browser recapture not repeated after the name fix | Opening gates still hide RSVP |
| Shop goods | Multi-vendor retail | `Commerce*` unpaid orders, sandbox settle, merchant fulfill audit, variant MOQ | SANDBOX_VERIFIED | Commits `28757bdf`, `956c77ad`, `f16ad02c`. Isolated tests passed. Production refuses settlement | Live PSP, COM-4 checkout |
| Event services | Vendor quotes and bookings | `VendorBooking` lifecycle, separate from shop orders | PARTIALLY_IMPLEMENTED | Schema and `marketplace-booking.service.ts`. Pay path can call a provider when configured | Not browser-accepted this session |
| CeleYou manufacturing | Physical cards | `PurchaseOrder` / `ProductSku`, separate ledger | PARTIALLY_IMPLEMENTED | Schema comment and progress register | Not live-verified |
| CeleYou identity | Public card, QR, NFC | `DigitalBusinessCard` and CeleYou models | PARTIALLY_IMPLEMENTED | Models exist. Stable URL on renewal was not retested this session | Browser journey open |
| CelePalm | Palm as a CeleYou factor | Camera and enrollment UI flags default off. No match API | PRODUCTION_BLOCKED | `celepalmCameraPreview` and `celepalmEnrollmentUi` default false. Flags say no template writes | Matcher, liveness, FAR/FRR, consent store. Do not enable |
| CeleMe | Messaging | CM-1–3 implemented on the feature train. Calls return 501 | PARTIALLY_IMPLEMENTED | `docs/progress/ECOSYSTEM_PROGRESS_REGISTER.md`. Calling route stays unavailable | No SFU. Authenticated browser open |
| CelePay / CeleWallet | Payments and ledger | Sandbox flags default off. Live flags default off and regulated | PRODUCTION_BLOCKED | `src/lib/fintech/celepay-wallet.ts`, `src/lib/ecosystem/feature-flags.ts` | BoG, PSP, KYC, webhooks. No live money |
| CelePocket | Assistant | Preview flag default off. Memory and tasks exist behind the flag | PARTIALLY_IMPLEMENTED | Progress register CP-1–4. Flag `celeaiPreview` | Not production-enabled |
| CeleFind | Device identity | Recovery marks. Passive card is not a live tracker | PRODUCTION_BLOCKED | Prior isolated model checks. No certified GPS | Hardware and network partners |
| Ticketing | Offers, holds, buyer cancel | Venue hold release and unpaid ticket cancel have isolated tests | SANDBOX_VERIFIED for those two actions only | Commits `3e01fbe8`, `e295681f`. Seat-map button not clicked in the browser | Paystack ticket checkout, offline scan lab |
| CeleRewards | Non-cash points | Provisional rule. Completion does not credit | BACKEND_IMPLEMENTED | `approvedEarningRule` returns null | No approved earning policy |
| Group buy / wholesale tiers / digital goods / freelance | Future marketplace | Not in schema. `moq` is enforced for new shop orders only | NOT_STARTED | `docs/MARKETPLACE_ARCHITECTURE.md` is a proposal only | Owner approval before any new table |
| Admin and staff | Operations | 157 administrative routes discovered | UI_ONLY until each control is purpose-tested | Inventory `acceptance: not_verified` | Do not mark HTTP 200 as acceptance |
| Route inventory | Discovery | `npm run quality:inventory` | INTEGRATION_VERIFIED as an inventory only | 761 rows, verified count 0 | Purpose tests remain |

Live domain URLs that were actually requested this session: `https://celeventic.com/` → 301 `https://www.celeventic.com/` → 200. No authenticated live journey was run.

Route purpose verification is `docs/route-verification-registry.json`: 761 discovered, 0 VERIFIED, 1 PARTIALLY_VERIFIED (catalogue template page), 1 FEATURE_DISABLED (CeleMe calls). HTTP status is not a pass. Customer-link origin rules are `docs/PRODUCTION_URL_POLICY.md`.

Provider checkout from automated tests, the integration database, and port 3025 is refused. A public production host is unchanged. CelePalm matching stays unconfigured and cannot authorize a payment.
