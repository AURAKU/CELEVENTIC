# Phase 0 Audit & Master Architecture — Celeventic Unified Ecosystem Expansion

- **Date:** 2026-12-04
- **Integration Branch:** `feature/celeventic-unified-ecosystem` (branched from `feature/celeyou-production-hub` @ `dcac58fc`)
- **Repository Snapshot:** Next.js `15.3.3` · React `19.1.0` · Prisma `6.9.0` · `prisma/schema.prisma` (**7,932 lines · 260 models · 131 enums · 37 SQLite migrations**)
- **Governance Status:** **Phase 0 Complete — Architecture & Audit Documented.** Zero production data modified, zero live financial operations enabled, zero existing functionality altered.
- **Cross-Cutting Standard:** Supplemented by [`CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md`](./CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md) (mobile-first product engineering, universal search/scan, PWA/Ghana low-data performance budgets, route-scoped `Permissions-Policy`, and the modular `CeleAI` foundation workstream).

---

## 1. Strategic Brand & Bounded-Context Architecture

One shared **`CeleID` (`User`)** identity underpins all modules without duplicate accounts, while internal bounded contexts maintain strict permission, data, and privacy boundaries. Display branding remains configurable through platform settings.

| Customer Brand *(Configurable)* | Internal Bounded Context / Existing Paths | Responsibility & Isolation Rule |
|---|---|---|
| **CeleID** | `src/modules/identity` (extending `src/lib/auth.ts`, `User`, `TwoFactorAuth`) | Single account, RBAC, MFA/TOTP, Passkeys, Payment PIN, step-up auth tokens, device sessions, KYC tier status, account deletion safeguards. |
| **Celeventic (EventOS)** | Existing `events`, `invitations`, `tickets`, `gifts`, `guests`, `seating`, `memory`, `funeral`, `event-guide` | Preserved intact. Event gift/ticket ledgers stay strictly separate from personal wallet funds. |
| **CeleYou** | Existing `src/services/digital-business-card/*`, `/u/[username]`, `/card/[slug]`, `/c/[token]`, `/n/[token]` | Digital identity, `@username` anti-hijacking registry (`CeleYouUsernameRecord`), interactive public profile action hub, physical NFC cards. |
| **CeleMe** *(customer-facing replacement for CeleConnect messaging)* | `src/modules/celeme` (preserving & bridging `UserMessage`, `EventChatChannel`, `SmartCardConnection`) | 1:1/group/event/business/vendor/support/**restricted-recovery** messaging, contacts, voice/video calls, and read-only interactive references to `CelePay` transactions. |
| **CeleWallet** | `src/modules/ledger` + `src/modules/wallet` | Authoritative double-entry general ledger (`ledger_*`), user & merchant balances (`AVAILABLE`, `PENDING`, `RESERVED`), statements, reversals, reconciliation. |
| **CelePay** | `src/modules/celepay` | Payment orchestration: zero-fee eligible internal P2P transfers, namespaced multi-purpose QR & dynamic **Pay Vendor** codes, payment requests, split bills, invoices, external rail adapters. |
| **CeleBusiness** | `src/modules/merchant` (extending `Vendor`, `VendorPayout`, `EscrowHold`) | Merchant onboarding/verification, persistent & fixed collection QRs, multi-branch/staff permissions, settlements, refunds, merchant analytics. |
| **CeleFind** | `src/modules/celefind` (bridging `PhysicalCard`, `SmartCardNfcDevice`, `TrackerProvisioningRecord`) | Map-first accessory management & recovery, explicit capability manifests, AES-256-GCM encrypted location observations, Lost Mode, anonymous finder relay. **Strictly isolated from wallet and private chat permissions.** |
| **CeleYou Connect & Production Hub** | Existing `apps/celeyou-connect/*` & `src/services/celeyou-production/*` | Desktop macOS/Windows USB NFC bridge (Electron 43.9.1 ABI 148 + Node 24 ABI 137) and card manufacturing/inventory/encoding/QC/warranty hub. Preserved untouched. |
| **CeleRewards / CeleMarket / CelePass** | Extensible service contracts (Year 2+ progressive rollout) | Loyalty hooks, vendor marketplace, and policy-controlled membership QRs — clean interfaces without premature complexity. |

> **Namespace Disambiguation:** The existing repository already uses "CeleYou Connect" for two subsystems: (a) `src/services/celeyou-connect/` (web Connect Back lead-capture CRM) and (b) `apps/celeyou-connect/` (desktop USB/NFC bridge). Adopting **`CeleMe`** for customer-facing messaging eliminates brand collision while preserving all internal paths, routes, and database records for backward compatibility.

---

## 2. Existing Repository & Financial Infrastructure Audit

### 2.1 Verified Subsystem Inventory

| Domain | Verified Implementation Files & Models | Verified Maturity |
|---|---|---|
| **Auth & Account Lifecycle** | `src/lib/auth.ts` (NextAuth v4 JWT 30d, Credentials + Google OAuth, `sessionInvalidatedAt` DB sync), `src/middleware.ts`, `TwoFactorAuth` (`two-factor.service.ts`), `DataDeletionRequest` (`compliance.service.ts`), `adminService.deleteUser` (`admin.service.ts:127–181`). | Strong foundation; `deleteUser` blocks deletion when cards/orders/payments exist and atomically holds usernames. Missing step-up PIN/passkey auth, mobile token sessions, and financial/device deletion guards. |
| **Financial Layer 1 — Legacy Event Wallet** | `Wallet`, `WalletTransaction`, `EventExpense` (`src/services/wallet/wallet.service.ts`, `/api/wallet`). | **Legacy budgeting tool.** Event-scoped `Decimal` balance mutated directly via `increment`/`decrement`; no overdraft check on `recordExpense`. |
| **Financial Layer 2 — Event Gift & Ticket Ledger** | `EventWalletAccount` (`GIFT`/`TICKET` books), `EventWalletLedgerEntry`, `EventWalletWithdrawalRequest` (`event-wallet.service.ts`, `gift-withdrawal.service.ts`, `ticket-ledger.service.ts`). | **Best existing ledger pattern**, using integer minor units, append-only rows, unique `idempotencyKey`, and maker-checker `MANUAL_PAYOUT`. However, it is **event-scoped**, **single-entry**, and lacks CAS/row-locking concurrency guards. |
| **Financial Layer 3 — Marketplace Escrow** | `EscrowHold`, `EscrowRelease`, `VendorPayout`, `MarketplaceDispute` (`marketplace-escrow.service.ts`). | `Decimal`-based hold/release workflow, disconnected from any general ledger. |
| **Financial Layer 4 — Payment Gateways & FX** | `Payment`, `PaymentLog`, `Currency`, `ExchangeRate`, `PaymentCurrencyLog` (`payment.service.ts`, `checkout-methods.ts`, `/api/payments/webhook`). Adapters: `PAYSTACK`, `FLUTTERWAVE`, `HUBTEL`, `STRIPE`. | **Collection-only.** Supports card, MTN MoMo, Telecel Cash, AT Money, bank transfer (Paystack) and Alipay/WeChat Pay (Stripe). Paystack raw-body HMAC-SHA512 & `nextPaymentStatus()` terminal guard exist. Missing transfer/disbursement adapters, webhook replay table, circuit breakers, and automated settlement reconciliation. |
| **CeleYou Identity & Public Profiles** | `DigitalBusinessCard`, `CeleYouUsernameRecord` (`ACTIVE`/`SLUG`/`ALIAS`/`HOLD`/`RESERVED`), `/u/[username]`, `/card/[slug]`, `/c/[token]`, `/n/[token]`, `/api/digital-business-cards/pay-qr/route.ts`. | Mature identity & anti-hijack model. Existing `pay-qr` is **only a static uploaded image** (`JPG/PNG/WebP`), not a live payment QR. |
| **Messaging & Networking** | `UserMessage` (`message.service.ts`, `/api/messages`, `/dashboard/messages`), `EventChatChannel`/`EventChatMessage`, `CustomerSupportTicket`, `SmartCardConnection`, `CeleYouProximitySession`. | `MessageService.getInbox()` pulls `take: 500` rows into Node memory to group threads. Text-only 1:1; no groups, attachments, voice, replies, reactions, idempotency keys, search, blocking, reporting, or financial cards. |
| **Real-Time & Calling** | `.env.example` & `system-health.ts` reference optional `PUSHER_*` and `REDIS_URL`; `ioredis` is installed. | **Zero active WebSocket, SSE, Pusher, Redis Pub/Sub, or WebRTC code.** |
| **Maps & Media Storage** | No map SDK in `package.json`. `aws-s3.ts` (`@aws-sdk/s3-request-presigner`) + `src/app/api/uploads/[...path]/route.ts` (range-safe local stream). | `/api/uploads/[...path]` serves files with `Cache-Control: public` and **no membership auth** — unsuitable for private CeleMe attachments. |
| **NFC, Production Hub & Mobile** | `PhysicalCard`, `SmartCardNfcDevice`, `TrackerProvisioningRecord`, `apps/celeyou-connect` (Electron 43.9.1 ABI 148 + Node 24 ABI 137 verified), `celeyou-mobile/` (bare Swift/Kotlin BLE proximity files, `phoneToPhoneReady: false`), `backend/` (unused Laravel 11 scaffold). | `/n/[token]` Lost state shows static *"ignore the tap"* copy. `0416:8020` stays `SDK_REQUIRED`; **ACS ACR1252U** approved as replacement PC/SC writer (physical acceptance pending delivery). |

### 2.2 Critical Ledger Verdict
> **The existing ticketing/gift ledger (`EventWalletAccount` / `EventWalletLedgerEntry`) must NOT be repurposed into a general-purpose customer wallet.** Ticket proceeds, gift funds, marketplace escrow, merchant settlements, customer wallet balances, platform revenue, fees, and refunds must remain strictly segregated in a dedicated double-entry general ledger.

### 2.3 Immediate Security Defects Discovered During Audit (Fix in Phase 1)
1. **Unencrypted Payout Destinations (`src/services/gifts/gift-withdrawal.service.ts:39–45`):** `encryptDestination()` base64url-encodes raw JSON with a SHA-256 fingerprint instead of encrypting it. Must be replaced with authenticated AES-256-GCM encryption.
2. **Plaintext 2FA Backup Codes (`src/services/auth/two-factor.service.ts:35–58`):** `backupCodes` are stored as plaintext strings in JSON. Must store salted hashes only.
3. **Encryption Utility Hardening (`src/lib/encryption.ts`):** Uses `NEXTAUTH_SECRET` fallback, 16-byte IVs instead of standard 12-byte GCM nonces, and has no key-versioning (`v2:`) or HKDF domain separation (distinct keys for API secrets vs payout destinations vs CeleFind coordinates vs CeleMe payloads).
4. **OAuth Account Linking & Rate Limit Fallback (`src/lib/auth.ts:81`, `src/lib/rate-limit.ts`):** `GoogleProvider` sets `allowDangerousEmailAccountLinking: true` (ATO risk for financial accounts), and rate limiting silently degrades to per-process memory when `REDIS_URL` is absent.
5. **Global Search User Enumeration (`src/services/workspace/global-search.service.ts:22–26`):** `/api/search/global` matches any `User` by raw `email` or `phone` substring for any authenticated caller without privacy opt-in, active-status filtering, or rate limiting.
6. **Global `Permissions-Policy` Blocking Future Features (`next.config.ts:75`):** `microphone=()` and `geolocation=()` are globally disabled; must be route-scoped to CeleMe / CeleFind / recovery routes while keeping public CeleYou profiles hard-blocked from geolocation.

---

## 3. Financial Ledger & CelePay Architecture

### 3.1 Double-Entry General Ledger (`src/modules/ledger`)
- **Accounting Model:** Every monetary movement writes an immutable `LedgerJournalEntry` with \(\ge 2\) `LedgerJournalLine` rows in the **same currency** using **integer minor units (`BigInt`)** where \(\sum \text{debits} = \sum \text{credits}\).
- **Immutability & Reversals:** Posted rows are never updated or deleted. Refunds, failed payouts, chargebacks, and authorized adjustments write compensating entries referencing `reversesEntryId`.
- **Concurrency & Double-Spend Prevention:** Account projections (`postedBalanceMinor`, `pendingBalanceMinor`, `reservedBalanceMinor`) update only inside the journal transaction using optimistic `version` CAS (SQLite) and deterministic sorted-ID `SELECT ... FOR UPDATE` row locks (PostgreSQL) plus `CHECK (balance >= 0)` on customer/merchant liability accounts and unique `idempotencyKey`.
- **Transactional Outbox (`OutboxEvent`):** Committed atomically with journal postings for durable notifications, webhooks, reconciliation, and CeleMe transaction-card status updates.
- **Account Segregation:**
  - Liability: `USER_AVAILABLE`, `USER_PENDING`, `USER_RESERVED`, `MERCHANT_AVAILABLE`, `MERCHANT_PENDING`, `MERCHANT_SETTLEMENT`, `DISPUTE_HOLD`, `REFUND_CLEARING`.
  - Asset: `PROVIDER_CLEARING:<provider>`, `PROVIDER_SETTLEMENT:<provider>`, `PROVIDER_SANDBOX`, `TICKET_PROCEEDS_CLEARING`, `MARKETPLACE_ESCROW_CLEARING`.
  - Revenue/Expense: `PLATFORM_FEE_REVENUE:<category>`, `PROVIDER_FEE_EXPENSE:<provider>`.
- **Zero Admin Balance Edits:** No endpoint may mutate balances directly. Adjustments require maker-checker approval posting balanced journal lines with an immutable `AuditLog`.

### 3.2 Free Internal Transfers & Transparent External Pricing
- Configurable fee schedule: eligible internal P2P transfers (`CeleYou ↔ Celeventic ↔ CeleMe ↔ Personal Receive QR`) evaluate to **`0` fee** (`feeMinor = 0`).
- External MoMo/bank deposits, withdrawals, and merchant collections compute and **explicitly disclose** fees before step-up confirmation. Provider costs are booked transparently to `PROVIDER_FEE_EXPENSE` (no silent subsidization).

### 3.3 Namespaced Multi-Purpose QR & Dynamic "Pay Vendor" Infrastructure
Every QR uses an explicit versioned namespace (`cele://v1/<namespace>/<token>` / canonical HTTPS path) with server-side purpose validation so a profile QR can **never** debit a wallet:

| Namespace | Route | Properties & Enforcement |
|---|---|---|
| `profile` | `/c/[token]`, `/u/[username]` | Persistent identity share; non-financial. |
| `pay-receive` | `/pay/r/[token]` | Persistent, revocable personal receive QR bound to immutable `userId`. |
| `merchant` | `/pay/m/[token]` | Persistent, revocable verified merchant (+ optional branch) collection QR. |
| `pay-fixed` | `/pay/f/[token]` | Exact `amountMinor` + `currency` + configurable expiry/usage cap. |
| `pay-invoice` | `/pay/i/[token]` | Bound to `Invoice.id`; invalidated automatically on `PAID` or `VOID`. |
| `pay-vendor` | Dynamic Payer Code (QR + Code 128 barcode for supported POS scanners) | **256-bit opaque `PaymentSessionToken` (SHA-256 hashed in DB)**, **60 s TTL**, auto-refresh, **atomic single-use**, replay-proof, merchant-bound on scan, displays merchant + amount + fees for payer approval + step-up authorization. Screenshots become invalid after 60 s or first use. |
| `ticket` | `/qr/[token]` | Existing event admission QR preserved unchanged. |
| `recovery` | `/n/[token]` | CeleFind Lost Mode recovery page only. |
| `membership` | `/pass/[token]` | Policy-controlled future CelePass membership QR. |

### 3.4 Payment PIN, Step-Up Auth & Safe External Payouts
- **Payment PIN:** Dedicated `UserFinancialCredential` storing salted slow hashes (`bcrypt`/Argon2id), separate from login password, progressive lockout after failed attempts, never logged.
- **Step-Up Token:** 2-minute single-use `StepUpAuthorizationToken` bound to exact `{action, amountMinor, currency, recipientId, deviceId}`.
- **Unknown-Outcome Payout State Machine:** `RESERVED → DISPATCH_PENDING → PROVIDER_SUBMITTED → UNKNOWN_OUTCOME → CONFIRMED | FAILED_VERIFIED → REVERSED`. On provider timeout, payouts **never** blindly retry; they enter `UNKNOWN_OUTCOME` and reconcile with the provider under the same `idempotencyKey`.
- **Webhook Protection:** Dedicated `ProviderWebhookEvent` deduplication table + raw-body HMAC verification + server-side `verifyTransactionDetailed` amount/currency/reference match before posting credit.

---

## 4. CeleMe — Unified Messaging, Real-Time, Calling & Financial Cards

### 4.1 Normalized Data Model (Preserving Legacy Records)
- **Contacts & Privacy:** `ContactRelationship` (`PENDING_REQUEST`, `CONNECTED`, `BLOCKED`, `ARCHIVED`), `ContactTag`, `CommunicationPrivacySetting` (bridging `SmartCardConnection` from QR/NFC exchanges).
- **Conversations:** `Conversation` (`DIRECT | GROUP | EVENT | BUSINESS | VENDOR | SUPPORT | RECOVERY_RESTRICTED`, `disappearingTtlSeconds`), `ConversationParticipant` (`OWNER | ADMIN | MEMBER | FINDER_GUEST`, folder, archive/mute, `lastReadSeq`, denormalized `unreadCount` for \(O(1)\) cursor-paginated inbox).
- **Messages:** Monotonic per-conversation `seq` (`BigInt`), unique `(conversationId, senderId, clientIdempotencyKey)`, `kind` (`TEXT | IMAGE | VIDEO | VOICE | DOCUMENT | CONTACT_CARD | CELEYOU_CARD | EVENT_INVITE | TICKET | PAYMENT_REQUEST | PAYMENT_RECEIPT | SPLIT_PAYMENT | DIGITAL_GIFT | INVOICE | SYSTEM`), replies, reactions, edit/delete policies, pins, stars, scheduled sends, search, disappearing TTL.
- **Private Media Delivery:** New attachments stored outside public `/uploads/` and served strictly via membership-checked `/api/v2/media/[attachmentId]` issuing short-lived signed S3 URLs (or auth-verified range-safe local streams), MIME/magic-byte validated, malware-scanner hook-ready.
- **Financial Cards in Chat:** Store immutable transaction references (`walletTransactionId` / `paymentRequestId`) and render authoritative ledger states (`PENDING`, `COMPLETED`, `FAILED`, `EXPIRED`, `REVERSED`, `DISPUTED`). CeleMe **never** directly mutates balances.

### 4.2 Real-Time Transport, Calling & E2EE Decisions
- **Real-Time Transport:** Authenticated **SSE (`/api/v2/realtime/stream`) + Redis Pub/Sub (`ioredis`)** behind an `IRealtimePublisher` abstraction (using raw `ReadableStream` byte chunks — no `TransformStream` — to avoid the Node/undici stream bug already mitigated in this repo), with `seq`-based `Last-Event-ID` catch-up and per-channel membership checks. Upgradable to a dedicated WebSocket/Soketi gateway without changing domain code.
- **Voice & Video Calling:** Phased WebRTC 1:1 with server-authenticated signaling + managed STUN/TURN, scaling to managed/self-hosted **LiveKit SFU** for group calls. Native background ringing (Apple CallKit / Android ConnectionService) scoped explicitly to native mobile apps (Phase 7).
- **E2EE Decision (Honest Classification):** Baseline provides **TLS 1.3 in transit + AES-256-GCM at rest** (never falsely labeled E2EE) to support server-side search, multi-device sync, financial receipt verification, and moderation. True E2EE ("Secret Chats" via Signal Protocol / MLS) is documented as a separate future opt-in track once native mobile keystores exist, acknowledging its trade-offs for search, backups, and moderation.

---

## 5. CeleFind — Reactive Map-First Accessory Recovery Architecture

### 5.1 Map Provider Abstraction & Zero-Remount Reactive Engine
- **Provider Choice:** **`maplibre-gl`** behind `IMapViewportAdapter` (`src/modules/celefind/map/provider.ts`) — open-source BSD-3 WebGL engine, custom Celeventic light/dark map styles, 3D pitch/compass, satellite/terrain layer switcher, native Supercluster GeoJSON clustering, zero per-load vendor lock-in, with optional server-proxied geocoding/satellite layers and deep-link handoff to Apple Maps / Google Maps.
- **Reactive Updates:** WebGL map mounts once (`next/dynamic({ ssr: false })`); live authorized location/telemetry updates patch GeoJSON sources imperatively by stable `accessoryId` without remounting or resetting camera. `AbortController` cancels stale viewport queries; event deduplication prevents out-of-order jumps; **stale coordinates are never synthetically interpolated**.

### 5.2 Device Capability Manifest, Custom Icons & Privacy/Anti-Stalking
- **Explicit Capability Manifest** (`VERIFIED | UNSUPPORTED | UNVERIFIED | UNAVAILABLE`) per `RegisteredAccessory`: `passiveNfc`, `qrRecovery`, `remoteProfileDeactivation`, `bleNearbyDiscovery`, `audibleAlert`, `batteryTelemetry`, `chargingTelemetry`, `precisionFindingUwb`, `gpsCellular`, `firmwareManagement`, `appleFindMy`, `googleFindHub`, `manufacturerNetwork`. Passive NTAG213 cards always mark GPS/BLE/battery/sound `UNSUPPORTED`.
- **Custom SVG Product Icons & Accessible Status Grammar:** Silhouettes reflecting purchased SKU material/color (`CeleYou Card`, `Metal`, `Find Card`, `Ring`, `Tag`, `Key`, `Band`, `Badge`, `Pet`, `Connect Workstation`). Status indicators pair color + icon + text label (WCAG 2.2 AA) across `CONNECTED_NEARBY`, `RECENTLY_LOCATED`, `SEARCHING`, `LOCATION_OUTDATED`, `LOW_BATTERY`, `LOST_MODE`, `OFFLINE`, `LOCATION_UNAVAILABLE`, and `CHARGING`.
- **Location Privacy & Anti-Stalking:** Coordinates encrypted at rest (HKDF-isolated AES-256-GCM key); public card taps **never** collect visitor GPS; `DeviceShareGrant` is explicit, time-limited, revocable, and audited in `LocationAccessAuditLog`; `OwnershipTransfer` atomically revokes all prior-owner access; administrators have **zero unrestricted access** to customer location histories or private messages; unwanted-tracking reports supported; Apple Find My & Google Find Hub handled strictly via official app handoff without credential requests or private API scraping.
- **Lost-Card Recovery Relay:** Marking a card Lost turns `/n/[token]` and `/c/[token]` into a privacy-preserving recovery page (exposing zero owner PII/wallet/location history) allowing a finder to initiate a rate-limited **`RECOVERY_RESTRICTED` CeleMe thread** and optionally submit a one-time consented GPS pin (`VOLUNTARY_FINDER_REPORT` / `UNVERIFIED`).

---

## 6. Mobile Architecture & Database Migration Strategy

### 6.1 Native Mobile Recommendation
- **React Native (Expo Prebuild + custom Swift/Kotlin native modules)** inside `celeyou-mobile/`, wrapping existing `ios/CeleYouProximity.swift` and `android/CeleYouProximity.kt` and sharing pure TypeScript contracts with Next.js.
- Versioned `/api/v2/*` JSON API with cursor pagination, short-lived JWT access tokens + rotating hashed refresh tokens bound to `MobileDeviceSession`, hardware biometric keystore for payment step-up, native CoreNFC/BLE/push/CallKit/Find My & Find Hub handoffs.
- Retire/defer the unused `backend/` Laravel scaffold to maintain a single authoritative API codebase.

### 6.2 Controlled SQLite → PostgreSQL 16 Migration Plan (Zero Execution Without Approval)
1. **Phases 1–5 (Isolated Dev/Sandbox):** Build all new models with PostgreSQL-compatible types (`BigInt` minor units, versioned CAS, no SQLite-only SQL).
2. **Staging Parity (Phase 8 Gate):** Provision PostgreSQL 16 + mandatory Redis 7 (`docker-compose.yml`), generate PostgreSQL migrations, audit all 260+ models for case sensitivity/`Json`/`BigInt` parity.
3. **Verifiable ETL & Restore Drills:** Idempotent migration script verifying exact row counts, checksums, and financial ledger sums (`SUM(amountMinor)` before == after), plus populated backup/restore drills.
4. **Controlled Cutover:** Maintenance window → snapshot → freeze → ETL + parity proof → switch `DATABASE_URL` + mandatory `REDIS_URL` → smoke & invariant verification.

---

## 7. Regulatory, Hardware & Infrastructure Dependency Register

| ID | Category | Dependency | Status | Blocking Impact |
|---|---|---|---|---|
| **DEP-01** | Regulatory (Ghana) | Bank of Ghana Act 987 legal opinion & licensing / licensed PSP or bank wallet sponsorship + safeguarding trust account | **NOT STARTED** | Blocks all live real-money `CeleWallet` stored-value, deposits, withdrawals, P2P. Software runs **SANDBOX-only** until cleared. |
| **DEP-02** | KYC / AML | Licensed Ghana Card (NIA) KYC vendor + sanctions/PEP screening + FIC Ghana AML workflows | **NOT STARTED** | Blocks tiered live wallet limits and regulatory onboarding. |
| **DEP-03** | Payment Rails | Written Paystack / Hubtel / Flutterwave / bank disbursement & virtual-account contracts per operation | **UNVERIFIED** (collections only) | Blocks live funding & automated MoMo/bank payouts. |
| **DEP-04** | Production Hub NFC | **ACS ACR1252U** (`072f:223b`) PC/SC CCID 13.56 MHz writer | **APPROVED FOR PROCUREMENT (2026-12-04)** | Physical NTAG213 desktop encode/readback acceptance pending hardware delivery & HIL test. |
| **DEP-05** | Existing USB Reader | Official OEM SDK for `0416:8020` (Winbond/Nuvoton) | **NOT FOUND (concluded)** | `0416:8020` remains `SDK_REQUIRED`; remaining admin hot-plug & passive HID stages 2–3 pending. |
| **DEP-06** | Smart Trackers | ZQTag / OEM BLE tracker SDK, GATT spec, Apple MFi Find My & Google Find Hub certifications | **UNVERIFIED** | Blocks verified BLE telemetry & finding-network hardware claims. |
| **DEP-07** | Mobile Stores | Apple Developer & Google Play accounts | **NOT VERIFIED** | Blocks TestFlight / Play Internal Testing & native push/NFC runs. |
| **DEP-08** | Production Infra | Managed PostgreSQL 16, Redis 7, KMS, isolated staging environment | **LOCAL DOCKER ONLY** | Blocks production fintech concurrency & cluster rate limits. |

---

## 8. Consolidated Phased Roadmap & Requirements Traceability Matrix

### 8.1 Unified Governance Phases
- **Phase 0 *(Complete)*:** Repository, ledger, security, regulatory, hardware & architecture audit (this document).
- **Phase 1:** Fix 4 audited security defects (`encryption.ts` HKDF/v2, `gift-withdrawal` encryption, hashed 2FA backup codes, OAuth linking), establish custom Celeventic SVG icon system, adopt `CeleMe` branding, upgrade `/u/[username]` & `/card/[slug]` public profile actions, extend `deleteUser` guards, unified 5-tab navigation (`Home / Discover / Scan / Messages / You`).
- **Phase 2:** Double-entry `ledger_*` foundations (`BigInt`, balanced, immutable, CAS/locking, `OutboxEvent`), Payment PIN + step-up auth, velocity limits, **SANDBOX** zero-fee internal P2P transfer engine.
- **Phase 3:** `CelePay` mobile-first dashboard (balances, history, analytics, PDF/CSV statements, security) + namespaced `pay-receive`, `pay-fixed`, and payment links.
- **Phase 4:** `CeleBusiness` merchant verification, branches/staff RBAC, persistent `merchant` QR, `pay-invoice` QR, and **60 s single-use `pay-vendor` dynamic QR + Code 128 barcode**.
- **Phase 5:** `CeleMe` unified cursor-paginated messaging (SSE + Redis Pub/Sub, private signed media, virtualized UI, voice/attachments) + ledger-referenced financial message cards + `CeleFind` MapLibre reactive map, custom product icons, Lost Mode & `RECOVERY_RESTRICTED` finder relay.
- **Phase 6:** External payment-provider adapters v2 (webhook replay table, `UNKNOWN_OUTCOME` payout state machine, reconciliation, circuit breakers — sandbox until DEP-01..03).
- **Phase 7:** Least-privilege Admin Command Centre (Ledger Explorer, Reconciliation, Risk, Compliance, Disputes, Maker-Checker Adjustments, privacy-bounded Device & Comms Ops) + native mobile APIs & React Native (`celeyou-mobile`) integration.
- **Phase 8:** Controlled SQLite → PostgreSQL 16 + Redis staging migration, security/concurrency/performance acceptance across representative devices, full EventOS/Marketplace/CeleYou/Production Hub regression.
- **Phase 9:** Controlled pilot & regulatory production-readiness review (explicit written approval required before enabling live real-money flows).

### 8.2 Baseline Requirements Traceability Matrix

| ID | Domain | Status | Existing Assets | Remaining Blockers |
|---|---|---|---|---|
| **ST-01** | `CeleMe` branding & backward-compatible messaging | **PARTIAL** | `UserMessage`, `/api/messages`, `SmartCardConnection` | Build `CeleMe` domain/UI layer while preserving legacy tables/routes. |
| **ST-02** | Public CeleYou profile actions & custom SVG icons | **PARTIAL** | `/u/[username]`, `/card/[slug]`, `.vcf`, `/og` | Build SVG icon family + privacy/eligibility-gated `CeleMe`/`Pay` action bar. |
| **ST-03** | Production double-entry ledger (isolated from ticket/gift) | **NOT STARTED** | `EventWalletLedgerEntry` (single-entry event pattern only) | Build `ledger_*` GL, CAS/locks, outbox; Postgres before live launch. |
| **ST-04** | `CelePay` dashboard & free internal P2P transfers | **NOT STARTED** | Event-only `/dashboard/wallet` | Depends on ST-03 + PIN/step-up; live blocked by **DEP-01..03**. |
| **ST-05** | Multi-purpose namespaced QR & dynamic `Pay Vendor` codes | **PARTIAL** | `/qr/[token]`, `/c/[token]`, `/n/[token]` | Build payment QR namespaces + 60 s single-use `pay-vendor` tokens. |
| **ST-06** | `CeleBusiness` merchant collections, invoices & branches | **PARTIAL** | `Vendor`, `VendorPayout`, `EscrowHold` | Build merchant verification, QRs, invoices, branch/staff RBAC, settlements. |
| **ST-07** | `CeleMe` core/advanced messaging, real-time & financial cards | **PARTIAL** | Basic `UserMessage`, `ioredis` installed | Build normalized schema, SSE+Redis, private signed media, virtualized UI, financial cards. |
| **ST-08** | External provider abstraction, replay & safe payouts | **PARTIAL** | `payment.service.ts` (collections), `checkout-methods.ts` | Add webhook replay table, `UNKNOWN_OUTCOME` payout SM, reconciliation; live blocked by **DEP-03**. |
| **ST-09** | Financial security (PIN, step-up, limits, 4 audit fixes) | **PARTIAL** | `encryption.ts`, `password.ts`, `two-factor.service.ts`, `fraud.service.ts` | Fix 4 audited defects; add Payment PIN, step-up tokens, velocity engine. |
| **ST-10** | `CeleFind` reactive MapLibre UI, capability manifest & Lost Mode | **PARTIAL / BLOCKED (BLE)** | `PhysicalCard`, `SmartCardNfcDevice`, `TrackerProvisioningRecord` | Map/recovery software unblocked; BLE/Find My hardware blocked by **DEP-06**. |
| **ST-11** | Unified Admin Command Centre & maker-checker | **PARTIAL** | `/admin/*` (40+ sections), `AuditLog` | Add Ledger Explorer, Reconciliation, Risk/KYC/Dispute queues, privacy-bounded ops. |
| **ST-12** | PostgreSQL 16 + Redis 7 scalability & acceptance | **BLOCKED (staging)** | `docker-compose.yml`, restore drill scripts | Controlled staging migration + concurrency stress tests (**DEP-08**). |
| **ST-13** | Production Hub USB NFC acceptance (`0416:8020` / ACR1252U) | **PARTIAL / BLOCKED (delivery)** | Electron 43.9.1 verified; `PcscNfcAdapter` NTAG213 ready | **ACS ACR1252U approved (2026-12-04)**; physical delivery & HIL encoding tests pending (**DEP-04**). |

---

## 9. Existing Functionality Preservation Plan

1. **Branch Isolation:** `main` and `feature/celeyou-production-hub` (`dcac58fc`) remain untouched; all ecosystem expansion proceeds on `feature/celeventic-unified-ecosystem`.
2. **Additive-First Compatibility:** Never drop or rename existing tables, public URLs (`/u/*`, `/card/*`, `/c/*`, `/n/*`, `/tap/*`, `/invite/*`, `/e/*`, `/qr/*`, `/gift/*`, `/event-guide/*`), or `apps/celeyou-connect` hardware bridges.
3. **Financial & Hardware Fail-Closed Defaults:** Keep `EventWalletAccount`, `Wallet`, and `EscrowHold` untouched; keep `0416:8020` `SDK_REQUIRED`; keep live real-money `CeleWallet` endpoints feature-flagged to **SANDBOX** until DEP-01..03 are documented.
4. **Mandatory Regression Gate per Phase:** `npm run test:all`, `npm run test:financial`, CeleYou Production Hub lib + integration tests, `apps/celeyou-connect` agent + desktop tests, `migrations:validate:sqlite` + `migrations:test:sqlite`, `tsc --noEmit`, ESLint, and isolated `next build`.
