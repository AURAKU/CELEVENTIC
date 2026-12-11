# Celeventic ecosystem requirements matrix

Updated: 11 Dec 2026. Integration branch. This matrix records the founder vision from the 10 Dec 2026 capability directive together with the older trace in `docs/roadmap/CELEVENTIC_REQUIREMENTS_TRACEABILITY.md`. A dashboard, route, or unit test is not completion. Historical rows are not restated here.

Status words: VERIFIED, IMPLEMENTED — UNVERIFIED, PARTIAL, MISSING, BLOCKED.

`BLOCKED` means an external or regulatory gate. Internal work that does not cross that gate can continue.

## Hierarchy that must stay

CelePocket is the only intelligence product and the personal system for life, work, and business. It does not require an event. CelePay is the fintech product and CeleWallet is its ledger. CeleFind, NFC, QR, and CelePalm are CeleYou capabilities. CeleFind keeps `/dashboard/celefind`. CelePalm is not a public directory tile and not debit authority. A standard passive card is not a live tracker. CelePass is the existing ticket surface. The revised icon direction is approved at `128270c7`. CelePalm is a whole hand. The closed phone drawer stays off the page. Authenticated acceptance used a synthetic account on an isolated database. Local merge: `ec73cf9f706d5372bbd3076d15bd1b196ed50bdf`.

## Product matrix

| Product | Expected capability | Current evidence | Status | Remaining gap |
|---|---|---|---|---|
| EventOS | Create, discover, invite, ticket, seat, admit, communicate, remember | Event, invitation, ticket, RSVP, seating, and admission services exist. Older RTM rows CEL-INV, CEL-RSVP, CEL-TKT, CEL-QR, CEL-SEAT. | PARTIAL | No single authenticated journey from purchase to admission has been re-run in the browser on this branch. |
| Invitations and Studio | Catalogue, personalized guest path, studio save and publish | Studio and catalogue routes exist. CEL-STUDIO-001 and CEL-INV-002 are partial. | PARTIAL | Two renderers remain. Studio has no fresh browser acceptance on this branch. |
| Ticketing studio and CelePass | Inventory, personalization, publishing, credential read, revocation, offline validation | TIX-1–4 exist on the historical feature. CelePass read is `1abe4525`. A buyer can cancel their own unpaid reservation. The reserved quantity is released and sold stock is unchanged. A paid order is refused. Isolated copy `/tmp/ticket-cancel.db`. | PARTIAL | Membership access and buyer-facing transfer remain open. Paid refunds stay with the organizer path and do not call a payment provider. |
| Seating and venues | Designer, holds, release, venue operations | Seating studio and TIX-2 holds exist. The layout owner, or the guest who placed the hold, can release an active unsold hold. A sold seat stays sold. An unrelated account is rejected. Isolated copy `/tmp/venue-release.db`. | PARTIAL | Hold expiry still runs inside a new hold. The seat-map release control was not clicked in the browser. Payment and refunds stay off this screen. |
| Guests, RSVP, communications | RSVP, guest CRM, email/SMS/WhatsApp | RSVP and guest APIs exist. CEL-COMMS-001 is partial. | PARTIAL | WhatsApp first-contact delivery is not proven. |
| QR and offline admission | Online scan, offline pack, conflict policy | CEL-QR-001 and CEL-QR-002 were verified on the guest entry pass. Legacy verify requires event id. | IMPLEMENTED — UNVERIFIED | Not re-demonstrated against the current integration server. |
| Memory Vault | Event memories after the event | `/dashboard/memory` is an account route. | PARTIAL | No new memory workflow was accepted in this session. |
| Vendor marketplace | Directory, category filter, booking | Directory API and marketplace page exist. Landing Vendors and Venues now open `/marketplace?listing=vendors` and `/marketplace?category=Venues`. Commit `9686e6e4`. | IMPLEMENTED — UNVERIFIED | Browser client cache showed the previous directory until a fresh document load. Booking calendar remains a stub in the older RTM. |
| Venue marketplace | Venue listings inside the marketplace | Venue match is vendor type `venue_owner`, a venue category, or the Venues assignment. | IMPLEMENTED — UNVERIFIED | Same browser-cache limit as the vendor directory. |
| Template marketplace | Browse and paid unlock | CEL-TPL-001 returns 402 until checkout. | BLOCKED | Paid template unlock needs the gated checkout path. |
| CeleYou | NFC, QR, privacy, subscriptions, card management | Production card models and public card routes exist. CeleCard spec is a separate MVP. | PARTIAL | Subscription and revocation workflows were not re-accepted here. |
| CeleMe | Profiles and messages | CM-1–3 messaging exists. Calling is 501. The signed-in inbox loads, including the French empty state. | PARTIAL | Calling stays 501. Thread actions beyond the empty inbox were not exercised. |
| CelePalm | Consent, synthetic refusal, gated enrollment | Consent row and synthetic refusal are `d313119b`. Flags default off. | PARTIAL | Real matching, templates, and camera enrollment stay blocked until hardware, privacy, and regulatory acceptance. |
| CelePocket | Personal system for life, work, and business, including former CeleAI. Usable with no event. | Memory, tasks, local calendar, and confirmed local commands are committed. `b8494c4c`. Copy now says it does not require an event. | PARTIAL | Conversation, voice, research, travel, documents, and external tools are not connected. A provider must be verified before any of those can be claimed. Preferences for name, personality, and autonomy are not stored yet. |
| CelePay | Sandbox internal transfer preview on the CeleWallet ledger | Preview posts only when both sandbox flags are on. `88d77f41`. Live flags default off. | PARTIAL | Payment-link, QR, NFC, merchant collection, refund, dispute, payroll, and cross-border flows are not live. Phase 10.3 remains sandbox-only. |
| CeleWallet | Double-entry ledger | Phase 10.2 sandbox ledger was verified historically. It is the only money ledger. | VERIFIED | Verification was the sandbox suite, not a live-money release. |
| CeleBusiness | Operations beyond the vendor portal | Dashboard links to the vendor portal. Owned booking can move to `IN_PROGRESS`. A published product can be saved as an unpaid order. The order does not take payment or reserve stock. | PARTIAL | Registration, inventory, staff, POS, invoices, payroll, and paid checkout are not a separate operating system yet. |
| CeleRewards | Non-cash points account | Account opens at 0. The 25-point booking amount is a provisional rule and does not credit. An approved rule would credit once. Redemption debits points and does not move GHS. Zero-balance redemption stays `REJECTED`. | PARTIAL | No earning rule is approved. Referral, campaign, tier, expiry, and merchant-funding rules are not implemented. |
| CeleFind | CeleYou device and accessory management, plus discovery of events, vendors, venues, and businesses | Lost-mode mark is `453f9cfa`. Device classes name passive cards and unverified trackers. The You hub links `/dashboard/celefind`. Passive cards stay unsupported for live tracking. | PARTIAL | Pairing, ownership transfer, location history, proximity, sound, battery, geofence, and certified Apple or Android networks are not implemented. No location is fabricated. |
| Landing | Public directory and honest availability | Marketplace, Vendors, and Venues open the marketplace filter. Account tools no longer say Soon. `9686e6e4`. | IMPLEMENTED — UNVERIFIED | The approved icon registry is integrated locally at `ec73cf9f706d5372bbd3076d15bd1b196ed50bdf`. The public directory itself was not re-shot in this pass. |
| Admin command centers | Investigation and maker-checker | Admin routes exist, including CeleWallet and CeleRewards summary. | PARTIAL | Not every product has an admin control that was re-tested. |
| Shared infrastructure | Auth, flags, i18n, outbox | Local callback follows the browser port. EN/FR/ZH keys exist for landing copy. | PARTIAL | GitHub Actions has not run. PostgreSQL concurrency tests skip without a test URL. |

## External blockers

These are not implementation gaps that another local commit can close:

- Live money, KYC, KYB, AML, cards, cross-border settlement, and payment-provider activation.
- Real palm matching and biometric template storage.
- Certified GPS, Bluetooth, Find My, and Find Hub on a standard passive card.
- A verified remote model, voice model, or Google/Microsoft calendar connection.
- Paystack sandbox settlement, private GitHub remote, production deploy authorization, and production database migration.
- The CeleRewards and CeleFind SQL files are in the repo and have not been applied to production.

## Invitation experience standard

Stable IDs for the 10 Dec 2026 invitation, thumbnail, and sound directive. A row is not visual acceptance.

| ID | Requirement | Evidence | Status | Remaining gap |
|---|---|---|---|---|
| INV-DNA-001 | Creative identity is recorded per catalogue SKU | `template-creative-registry.ts` fingerprints universe, opening, type, motion, and audio. | PARTIAL | Rendered comparison of every template is not done. |
| INV-AUD-001 | No two catalogue defaults share one recording | `sound-dna.ts` keeps one owner per canonical recording. Other SKUs resolve silent. Organizer-selected audio still plays. Local merge `ee4d8b5039fe3a080779aef929edc84adaf5d313`. | PARTIAL | 11 recordings are already owned. 28 of 47 browse templates stay silent. No licensed replacement was produced or purchased. Kojo & Fafa, Edwin & Lordina, Femmora, and funeral customer recordings were not copied onto other templates. |
| INV-AUD-002 | Memorial defaults stay off cheerful tracks | Funeral rows in `CATALOG_MUSIC_IDENTITY` still exclude party, jazz, and celebration files. | VERIFIED | Verification is the catalogue map, not a listening test. |
| INV-PUB-001 | Publication needs human fidelity review | `evaluateCataloguePublication` can block duplicate audio and weak creative fingerprints. It reports that automation does not prove fidelity. Admin publish and reveal call the gate for a new slug. | PARTIAL | Restoring an existing database row by id still skips the gate. |
| INV-ADM-001 | Reviewers can compare two templates | Signed-in synthetic admin on the development database opened `/admin/invitation-templates/compare`. The page showed Satin Bow Ivory and Onyx & Gold Vows with revision, creative DNA, opening, typography, composition, visual language, sound DNA, one audio control, shared-recording ownership, missing thumbnail and motion preview, and publication review. An anonymous request was redirected to sign-in. | VERIFIED | Thumbnails and motion previews are still unpublished, so those comparisons show the missing-asset state. |
| INV-THM-001 | Thumbnail, preview, and guest view are one revision | The Product Launch Pulse catalogue preview rendered its existing guest still. Eight templates that had no local still now use a dedicated designed card at `/demo-media/{slug}/hero.jpg`. Protected customer layouts were not edited. | PARTIAL | The new cards are catalogue stills, not signature publication. Motion previews stay unpublished. Silent templates still have no licensed soundtrack. |
| INV-LIVE-001 | Published customer invitations stay unchanged | Edwin, Kojo & Fafa, and Femmora asset modules were not edited. Catalogue silence applies only when no event or order track is selected. | PARTIAL | Live guest playback was not re-opened on the public domain. |
| INV-CAT-001 | Catalogue audio starts only from an explicit soundtrack control | Opening a catalogue preview no longer starts music. A Play soundtrack control starts one preview and stops the previous one. | IMPLEMENTED — UNVERIFIED | No browser pass of the control in this session. |
| INV-PUB-002 | A new or materially changed catalogue revision cannot be activated without review | Publish, reveal, restore, upsert, soundtrack assignment, and creative overrides call `assertPublicCatalogueRevision`. On an isolated copy of the development database, a direct public upsert, a confirmation that still fails the automated gate, a thumbnail change to an approved code revision, restoration of a duplicate, and a stale thumbnail approval all throw before the public row changes. A draft save stays inactive and its duplicate is created inactive. | VERIFIED | The admin form buttons were not clicked in the browser. The service enforcement was exercised on the database copy. |
| INV-AUR-001 | Aurelia guest copy forbids pause dashes and keeps ordinary wording | The pause-dash test checks em dashes, en dashes, and spaced hyphens. It requires the published sentence “dressed to be photographed” and keeps “Tse-Addo”, “turn-by-turn”, and “On-site”. Published Aurelia copy was not rewritten. | VERIFIED | The check is the resolver test, not a new guest revision. |
| INT-TSC-001 | Integration typecheck matches the Prisma schema | Prisma 6.19.3. After the preview was stopped, the shared client was replaced with a client generated from the current schema and the five additive SQLite migrations were applied to the development database. Full `tsc --noEmit` exited 0 with peak RSS 4,087,196 KB. Isolated `next build` (`NEXT_DIST_DIR=.next-verify`) exited 0 with peak RSS 5,868,704 KB while ports 3000 and 3001 stayed up. | VERIFIED | The host has 15 GB RAM and no swap. A build attempted while the preview was also running was SIGKILL'd during typecheck. |

## Quality guardian

Discovery reads `src/app` and writes `src/quality/route-inventory.json`. A discovered route is not an accepted page.

| ID | Purpose | Current evidence | Status | Remaining gap |
|---|---|---|---|---|
| QG-ROUTE-001 | Inventory pages, handlers, and dynamic routes without calling them accepted | 759 routes: 216 pages, 543 handlers, 257 dynamic. Surfaces: 84 public, 73 dashboard, 157 administrative, 22 vendor, 418 API, 5 development. Every row is `not_verified`. Static public pages on the preview returned 200, including `/shop` and `/shop/orders`. `/templates` returned 307 to the invitation catalogue. `/tickets/my` and the seat map returned 307 to sign-in. `/dashboard` and `/admin` returned 307 to sign-in. Anonymous order save, hold release, and ticket cancellation returned 401. | PARTIAL | Purpose, forms, localization, and responsive checks have not been run across the inventory. The new cancellation control was not clicked in the browser. |

## Missing specification

The 10 Dec 2026 directive names full commercial products. Where an older document still says implementation is not authorized, sandbox work may continue and live activation may not. No separate founder document was found for payroll rules, reward-funding rates, loyalty tier thresholds, or cross-border fee schedules. Those numbers must not be invented.
