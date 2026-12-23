# Service responsibility registry

**Purpose:** Living ownership map required by `docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md` §3.  
**Rule:** Do not add competing implementations of owned capability. Fill or correct rows during founder-directed service reviews — not as a mass rewrite.

**Verification statuses:** `VERIFIED` · `IMPLEMENTED — VERIFICATION PENDING` · `PARTIAL` · `BLOCKED` · `NOT IMPLEMENTED` · `NOT APPLICABLE`

Evidence snapshots may also exist in `docs/ECOSYSTEM_FEATURE_REGISTRY.md` (legacy classification labels). Prefer the statuses above for new review reports.

| Service | Purpose | Owned functionality (summary) | Owned data (summary) | Primary routes | Primary APIs | User perms | Admin perms | Depends on | Shared components | Guide | i18n EN/FR/zh | Status |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| EventOS / Celeventic | Celebrations, events, invitations, ticketing lifecycle | Events, invitations, guests, seating, tickets | Event / invitation / ticket models | `/dashboard/events`, `/dashboard/invitations`, `/dashboard/tickets` (catalogue), `/dashboard/tickets/manage`, `/dashboard/ticketing/studio` | Event/invitation/ticket APIs | Organizer/guest roles | Event/admin tools | Auth, CelePay (payments), CeleMe (contact) | Shell, media upload, ticket catalogue | Partial | Partial | PARTIAL |
| CeleYou | Digital & physical identity | Public profile, Smart QR, NFC, studio, username | `DigitalBusinessCard`, NFC devices, tokens | `/dashboard/business-card`, `/u/*`, `/c/*`, `/n/*` | Digital card APIs | Card owner | CeleYou admin / production | Auth, CelePay (billing add-ons) | Share desk, QR | Partial | Partial | PARTIAL |
| CelePalm | Biometric CeleYou channel (premium) | Consent, add-on, camera preview, gated enroll/recognize/discovery | Consent ledger, channel prefs, device refs (no live templates) | `/dashboard/celeid/celepalm`, `/palm`, `/dashboard/scan` | `/api/v2/celepalm/*` | Card owner + consent | Consent/device/provider health; no raw biometrics | CeleYou, CelePay (addon + recipient lookup) | Palm camera, Universal Scanner | Synced Assignment 10 | EN/FR/zh via copy + catalog | PARTIAL — matching BLOCKED |
| CeleMe | Messaging & calls | Threads, messages, attachments; calls gated | Message models | `/dashboard/messages` | Message APIs | Participants | Support tools (least privilege) | Auth, media | Message UI | Partial | Partial | PARTIAL |
| CelePay | Authoritative finance product | Wallet UI, drafts, member transfers (sandbox), gated live rails | CelePay intents; CeleWallet ledger namespace | `/dashboard/celepay` | `/api/v2/celepay/*`, `/api/v2/celewallet/*` | Account holder | Financial admin (masked) | Auth, identity lookup via CeleYou | Wallet client | Partial | Partial (copy keys) | PARTIAL — live money BLOCKED |
| CelePocket | AI assistance | Consented memory/tasks/assistant (preview-gated) | AI request/memory models | `/dashboard/celepocket` (and flag routes) | AI/guide assistant APIs | Account + flags | Cost/ops controls | Guide, auth, domain tools | Assistant UI | Must stay current | Partial | PARTIAL — preview gated |
| CeleFind | Tracking / recovery marks | Registered accessories, recovery marks (not live GPS claim) | Device / mark models | `/dashboard/celefind` | CeleFind APIs | Owner | Device ops | CeleYou (passive card) | Find UI | Partial | Partial | PARTIAL — live track BLOCKED |
| CeleRewards | Loyalty points | Non-cash points; no GHS wallet posts | Points ledger | Rewards routes | Rewards APIs | Member | Rule approval | Bookings/events | Rewards UI | Partial | Partial | PARTIAL |
| CeleBusiness | Business / vendor surfaces | Vendor booking status & business tools | Vendor/booking models | Business/vendor dashboards | Vendor APIs | Vendor/organizer | Vendor admin | Marketplace, CelePay | Vendor UI | Partial | Partial | PARTIAL |
| Marketplace / Shop | Goods & event services commerce | Shop orders, vendor bookings (separate books) | Commerce* / Vendor* | `/marketplace`, shop/vendor routes | Commerce/booking APIs | Buyer/seller | Commerce admin | CelePay (when configured), CeleMe contact | Marketplace UI | Partial | Partial | PARTIAL |
| Memory Vault / MemoryBook | Memories & albums | Galleries, albums, access presentation | Media/memory models | Memory routes | Media APIs | Owner/guests | Moderation | Media storage | Gallery UI | Partial | Partial | PARTIAL |
| Studio | Creative design surfaces | Invitation/card design tools | Design assets | Studio routes | Design APIs | Creator | Template admin | Media, EventOS, CeleYou | Studio UI | Partial | Partial | PARTIAL |
| Celeventic Guide | Help center | Articles, search, contextual help | Guide content | Guide routes | Guide APIs | All users | Guide CMS | i18n, CelePocket refs | Guide UI | Authoritative help | Must be EN/FR/zh | PARTIAL |
| Platform admin | Operations | Cross-service ops consoles | Ops configs, flags, audits | `/admin/*` | `/api/admin/*` | Staff roles | Role-scoped | All services | Admin shell | Ops docs | Partial | PARTIAL — per-control verify |

### Registry maintenance

- Update the owning row in the **same PR/scope** as a founder-directed service review.
- Prefer linking to existing code paths over inventing parallel registries in `src/`.
- Product display names: CelePay owns finance UX (legacy `celewallet` routes/flags may remain as aliases). CelePocket owns assistance (legacy `celeai` flag key may remain).
