# Architecture Decision Records — Celeventic Unified Ecosystem (Phase 1 Foundations)

**Date:** 2026-12-04  
**Branch:** `feature/celeventic-unified-ecosystem` (cut from verified checkpoint `dcac58fc`)  
**Status:** Phase 1 Foundations Implemented — Awaiting Acceptance Gate

---

## ADR-001: Customer-Facing Product Architecture & Preserved Internal Namespaces

- **Decision:** Adopt the 10-product customer-facing brand architecture in `src/lib/ecosystem/brand-registry.ts`:
  - `Celeventic`, `CeleYou`, `CeleMe`, `CeleWallet`, `CelePay`, `CeleFind`, `CeleYou Connect`, `CeleBusiness`, `CeleRewards`, `CelePass`.
- **Namespace Preservation:** Customer-facing **CeleMe** replaces `CeleConnect` in UI/copy while preserving the internal `celeconnect` namespace in code/routes/tables to avoid zero-value migration risk.
- **Iconography:** Original cohesive 24x24 rounded-stroke SVG icon set (`src/components/ecosystem/ecosystem-icons.tsx`) with zero third-party brand copying.

---

## ADR-002: Branch Ownership, Workstreams & Migration Ordering

- **Integration Branch:** `feature/celeventic-unified-ecosystem` owns all Phase 1 ecosystem foundations.
- **Preserved Hardware Branch:** `feature/celeyou-production-hub` @ `dcac58fc` remains untouched and authoritative for CeleYou Production Hub Phase 9.1 and parallel physical USB NFC acceptance (`0416:8020` `SDK_REQUIRED`; **ACS ACR1252U** `072f:223b` approved for procurement).
- **Migration Ordering:**
  1. Existing verified migrations through `20261202120000_celeyou_production_hub`.
  2. Additive Phase 1 migration `20261204180000_ecosystem_phase1_foundations` adding only three new tables (`ecosystem_outbox_events`, `ecosystem_private_media_assets`, `ecosystem_user_privacy_settings`) with zero breaking edits to existing tables.
- **Production Safety:** No production database touched, no deployment, no merge to `main`.

---

## ADR-003: Single Authoritative Identity, Privacy & Admin Boundaries

- **Single Account:** `users` remains the sole identity table across all ecosystem domains (`identity`, `messaging`, `financial`, `location`, `events`, `commerce`, `production`).
- **Domain Separation & Admin Boundaries:** `evaluateDomainAccess()` (`src/lib/ecosystem/identity-contracts.ts`) strictly blocks unrestricted `ADMIN`/`SUPER_ADMIN` reads of private `messaging`, `location`, and `financial` resources unless a time-bound audited break-glass approval with documented purpose is attached.
- **Account Deletion Integrity:** `adminService.deleteUser()` refuses hard deletion when a user owns `digitalBusinessCards`, `physicalCardsCustomer`, `productionOrdersCustomer`, `productionJobsCustomer`, `payments`, `invitationOrders`, `ticketOrders`, `privateMediaAssets`, `eventWalletLedgerEntries`, or `eventWalletWithdrawalRequests` (suspends & invalidates sessions instead).
- **Public Profile Return Flow:** Unauthenticated visitors tapping Message on a CeleYou public profile receive an HMAC-SHA256 signed, expiring (`<= 15m`) return token (`createPublicProfileReturnToken` / `verifyPublicProfileReturnToken`) that cannot be tampered with or used as an open redirect.
- **Anti-Enumeration:** `/api/search/global` no longer matches raw `email` or `phone` substrings, enforces `status = ACTIVE`, minimum 2-char queries, and per-user rate limiting.

---

## ADR-004: Durable Real-Time Delivery (Transactional Outbox + SSE + Redis Pub/Sub)

- **Transport vs. Durability:** Redis Pub/Sub is strictly a low-latency multi-instance fan-out layer and is **never** durable message storage.
- **Transactional Outbox:** `EcosystemOutboxEvent` (`streamSeq` monotonic primary key, `eventId`, `idempotencyKey @unique`, `status`, `attempts`, `nextRetryAt`) persists every domain event atomically with optional Prisma transaction participation (`enqueueOutboxEvent(input, { tx })`).
- **Reconnect Recovery:** `/api/v2/realtime/stream` authenticates NextAuth sessions, enforces strict channel ownership (`user:<userId>`), caps concurrent streams (`MAX_CONCURRENT_SSE_PER_USER = 5`), replays missed events using `Last-Event-ID` or `?cursor=` against `streamSeq`, deduplicates live pushes during replay, sends 20 s keepalive heartbeats, sets `X-Accel-Buffering: no`, and propagates `session.revoked` closures.
- **Dead-Letter Handling:** `markOutboxDeliveryFailure()` applies exponential backoff and transitions events to `DEAD_LETTER` after 5 failed attempts.

---

## ADR-005: Domain-Separated Encryption, Key Rotation & Encrypted Message Search

- **Cipher & KDF:** `src/lib/encryption.ts` implements `v2` HKDF-SHA256 domain-separated AES-256-GCM (`12`-byte random nonce, AAD bound to `v2:<keyVersion>:<domain>`) across `secrets | payouts | messaging | location | media | identity` with `ENCRYPTION_KEY_PREVIOUS` rotation and seamless legacy `v1` decryption.
- **Hardened Secrets:** Gift payout destinations now use `encryptForDomain("payouts", ...)` instead of base64url encoding; 2FA backup codes use salted `scrypt` hashes (`hashBackupCode` / `verifyBackupCode`).
- **Encrypted Message Search Strategy (No Uncontrolled Plaintext Copies):**
  - Phase 1 establishes domain-encrypted payloads at rest.
  - Phase 2 search over encrypted CeleMe messages will use **per-conversation keyed blind-index tokens** (HMAC-SHA256 over normalized bigrams/terms keyed by a dedicated `messaging-search` HKDF subkey, scoped to `conversationId` so cross-conversation frequency correlation is prevented) OR client-side indexed decryption within the authenticated user's session for future audited E2EE threads. Plaintext search tables or third-party plaintext search indexes are prohibited for private messages.
- **Claims Discipline:** End-to-end encryption (E2EE) is **not** advertised in Phase 1; TLS 1.3 is **not** claimed until verified on the deployed production reverse proxy.

---

## ADR-006: Private Media Security Foundation

- **No Public Upload URLs for Private Attachments:** Private attachments are stored outside `public/` under `PRIVATE_MEDIA_ROOT` (or private object storage in production) and delivered strictly through `/api/v2/media/[attachmentId]`.
- **Controls Enforced:** Magic-byte signature verification (`detectFileSignature`), strict MIME allow-list, size caps, malware quarantine state machine (`PENDING_SCAN | CLEAN | QUARANTINED | BLOCKED` — only `CLEAN` is deliverable), short-lived HMAC signed access tokens (`<= 300s`), authorized byte-range requests (`206`), `Cache-Control: private, no-store`, `Content-Security-Policy: sandbox`, and audit logging on access.

---

## ADR-007: Financial Foundations, Zero-Fee Policy & 11 QR Namespaces

- **Ledger Invariants:** `src/lib/ecosystem/financial-contracts.ts` defines the double-entry GL account hierarchy separating `USER_AVAILABLE`, `USER_PENDING`, `USER_RESERVED`, `USER_RESTRICTED`, merchant, event proceeds, platform revenue, provider clearing, and sandbox accounts. `validateBalancedJournalEntry()` enforces `BigInt` integer minor units, single currency, and `sum(DEBIT) === sum(CREDIT)`.
- **Configurable Pricing:** `evaluateTransferFee()` models zero-fee eligible internal P2P transfers via configurable `PricingRule` policies while transparently separating external provider charges, promotional waivers, and per-transaction net margin.
- **11 Distinct QR Namespaces:** `src/lib/ecosystem/qr-namespaces.ts` enforces strict separation between `personal_receive`, `merchant_receive`, `dynamic_pay`, `fixed_request`, `invoice`, `event_contribution`, `group_contribution`, `refund_ref`, `celeyou_profile`, `event_admission`, and `device_recovery`. Only `dynamic_pay` (max 60 s TTL, single-use, step-up auth) may authorize a debit.
- **Regulatory Fail-Closed Gate:** Live financial flags require both explicit env opt-in AND `ECOSYSTEM_REGULATORY_LIVE_CLEARANCE=APPROVED`. All real-money operations remain disabled in Phase 1.

---

## ADR-008: CeleFind MapLibre Architecture, Commercial Tile Policy & Location Privacy

- **Map Engine:** MapLibre GL behind a provider abstraction (scheduled for Phase 3/4 UI integration, lazy-loaded).
- **Commercial Map Data Policy:** MapLibre GL is an open-source renderer only — production deployments MUST provision commercially licensed vector tiles, satellite imagery, and geocoding providers with contractual attribution and provider-compliant caching TTLs (no scraping free/community tile servers).
- **Hardware Truthfulness:** `buildPassiveNtag213Manifest()` explicitly marks GPS, BLE, UWB, battery, sound, Find My, and Find Hub as `UNSUPPORTED` for passive NTAG213 cards. Live tracking is never simulated.
- **Browser Location Cache:** `AccountScopedLocationCache` enforces bounded expiry, strict user isolation, and explicit purge on logout, permission revocation, or ownership transfer.

---

## ADR-009: Database & Infrastructure Progression (SQLite Dev → PostgreSQL Staging Parity Gate)

- **Development:** SQLite preserved for isolated local development and fast deterministic migration testing (`npm run migrations:validate:sqlite && npm run migrations:test:sqlite`).
- **Mandatory Gate Before Live Financial Operations:** Full PostgreSQL staging parity is mandatory before any real-money CeleWallet/CelePay launch due to row-level `SELECT ... FOR UPDATE` ledger locking, `SERIALIZABLE` / `READ COMMITTED` concurrency guarantees, connection pooling (PgBouncer), point-in-time recovery (PITR) backups, and tested rollback playbooks.
- **Startup-to-Scale Progression:**
  - Stage 1 (Phase 1–2): Single app cluster + PostgreSQL primary + Redis (Pub/Sub + rate limits) + private S3-compatible object storage + Nginx (`proxy_buffering off` on `/api/v2/realtime/stream`, `proxy_read_timeout 3600s`).
  - Stage 2 (Growth): Read replicas, dedicated outbox relay worker, LiveKit media cluster, background malware scanning worker (ClamAV/cloud AV).
  - Stage 3 (Regional Scale): Multi-AZ PostgreSQL with ledger partitioning, dedicated financial core service, HSM/KMS envelope encryption.

---

## ADR-010: Measurable Phase 1 Performance Budgets

| Metric | Target Budget | Measurement Method |
| --- | --- | --- |
| Domain HKDF AES-256-GCM encrypt+decrypt | `< 0.5 ms` p95 per payload | Phase 1 Node micro-benchmark |
| Cursor encode + verify | `< 0.1 ms` p95 | Phase 1 Node micro-benchmark |
| QR namespace parse & validation | `< 0.05 ms` p95 | Phase 1 Node micro-benchmark |
| Outbox replay query (100 events) | `< 15 ms` p95 (SQLite local) | Phase 1 SQLite integration benchmark |
| API list queries | Bounded `<= 100` items/page (`clampCursorLimit`) | Contract enforcement |
| SSE concurrent streams per user | Hard cap `5` | `acquireUserStreamSlot` |
| Map / media heavy bundles | Lazy-loaded, zero upfront impact on `/dashboard` | Route-level dynamic import policy |

---

## ADR-011: Physical Product Classification (`CELEYOU_STANDARD` vs `CELEYOU_FIND`), Chip Authenticity Separation & Backward Compatibility

- **Product Classes:** `ProductSku.productClass` and `PhysicalCard.productClass` distinguish `CELEYOU_STANDARD` (passive NFC business card with zero powered tracking hardware) from `CELEYOU_FIND` (optional tracking-enabled accessory with independently verified tracking hardware). Product display names remain configurable in the admin catalog.
- **Non-Simultaneous Tracking Networks:** `validateTrackingNetworkCompatibility()` prohibits assuming Apple Find My and Google Find Hub operate simultaneously on the same `CELEYOU_FIND` hardware unless independent dual-certification evidence exists.
- **10 Independent Verification Dimensions & Authenticity Separation:** `HardwareVerificationMatrix` (`src/lib/ecosystem/device-capabilities.ts`) tracks chip identification, manufacturer originality signature (`VERIFIED | INVALID_SIGNATURE | UNVERIFIED | UNSUPPORTED`), NFC readability, NDEF compatibility, NFC writability, auto write/readback verification, QR verification, smartphone compatibility, tracking-network certification, and hardware QC approval independently. `INVALID_SIGNATURE` does not automatically fail NFC functionality, and functional NFC never certifies genuine NXP hardware — commercial release under a genuine NXP spec requires secondary inspection.
- **CeleFind Passive Recovery Eligibility:** `resolveCeleFindUiFeatures()` grants `CELEYOU_STANDARD` cards all 10 passive recovery capabilities (`device_registration`, `lost_mode`, `anonymous_finder_contact`, `voluntary_finder_location`, `notify_when_found`, `mark_as_recovered`, `nfc_token_revocation`, `replacement_request`, `ownership_transfer`, `recovery_history`) while strictly blocking fabricated live GPS, battery percentage, Bluetooth connectivity, proximity distance, and silent tap location capture.
- **Backward Compatibility & Direct-Profile URLs:** Existing direct-profile NFC cards (`/u/{username}` or `/card/{slug}`) remain 100% functional and MUST NOT be automatically rewritten. `classifyNfcDestinationMode()` documents that direct-profile URLs cannot provide independent physical-card revocation or per-device recovery identification unless migrated to a permanent per-device `/n/{token}` architecture.
- **Restricted Physical Evidence:** Administrator physical inspection telemetry (UIDs, customer URLs) is stored strictly in `docs/celeyou-production/PHYSICAL_HARDWARE_INSPECTION_LOG.md` and never hardcoded in `src/`.

---

## ADR-012: Double-Entry Financial Ledger Accounting Classifications, Balance Policies & Phase 10.2 Concurrency Model (Phase 10.0 Amendment)

- **Five Accounting Classifications (`LedgerAccountClass`):** `ASSET`, `LIABILITY`, `EQUITY`, `REVENUE`, and `EXPENSE`, each with an explicit normal balance (`DEBIT` for `ASSET`/`EXPENSE`; `CREDIT` for `LIABILITY`/`EQUITY`/`REVENUE`) enforced via `getNormalBalanceForAccountClass()`.
- **No Universal Non-Negative Constraint:** A blanket `balance >= 0` rule across all GL accounts is accounting-invalid (contra, clearing, adjustment, and equity/margin accounts may legitimately move below zero depending on normal balance semantics). Instead, each account purpose carries an explicit `AccountBalancePolicy`:
  - `NON_NEGATIVE_SPENDABLE`: Strictly enforced for customer and merchant spendable buckets (`USER_AVAILABLE`, `USER_PENDING`, `USER_RESERVED`, `MERCHANT_AVAILABLE`, `MERCHANT_PENDING`, `MERCHANT_SETTLEMENT`).
  - `ALLOW_NEGATIVE_CONTRA`: Permitted for authorized clearing, settlement, suspense, and equity/contra GL accounts with reconciliation controls.
- **Immutability, Reversals & Concurrency (Phase 10.2 PostgreSQL Spec):**
  - Posted journals are strictly immutable (`UPDATE`/`DELETE` prohibited at DB privilege/trigger level); corrections MUST be posted as linked reversal entries (`reversesEntryId`).
  - Atomic balanced posting acquires deterministic row-level locks (`SELECT ... FOR UPDATE` ordered by `accountId ASC` to prevent deadlocks), enforces single-currency isolation and `SANDBOX` vs `LIVE` environment isolation, verifies spendable balance constraints inside the transaction, and updates authoritative balance projections in the same transaction.
  - Periodic and on-demand reconciliation (`reconcileBalanceFromJournalLines()`) asserts that projected balances equal the signed sum of posted journal lines.

---

## ADR-013: Durable Real-Time Event Persistence, Replay & Resynchronization (Phase 10.0 Amendment)

- **Why Pub/Sub Alone Is Insufficient:** Redis Pub/Sub is fire-and-forget and drops events during reconnects, mobile network handoffs (Ghana 3G/4G edge conditions), or server restarts.
- **Durable Architecture:** All real-time events are written atomically to `EcosystemOutboxEvent` with a monotonic `streamSeq` identifier and unique `idempotencyKey` (duplicate suppression). Redis Pub/Sub serves strictly as a low-latency wake-up/fan-out transport.
- **Reconnect Recovery:** SSE clients reconnect with `Last-Event-ID` (or `?afterSeq=`) and replay missed events ordered by `streamSeq > cursor` directly from durable storage.
- **Redis Streams vs DB Outbox Evaluation:** Phase 10.1 uses DB-backed transactional outbox (`EcosystemOutboxEvent`) + optional Redis Pub/Sub wake-up so event persistence shares the exact ACID transaction with domain writes. At higher regional scale (Stage 2+), Redis Streams (`XADD`/`XREADGROUP`) may be layered as a hot fan-out buffer fed by the transactional outbox relay while retaining DB outbox as the authoritative replay window (7-day hot retention; cursor gaps older than retention return a `RESYNC_REQUIRED` control frame triggering a bounded cursor refetch).

---

## ADR-014: Account Lifecycle Separation & Lawful Anonymization (Phase 10.0 Amendment)

- **Five Distinct Account Lifecycle Operations (`src/services/ecosystem/account-lifecycle.service.ts`):**
  1. **Suspend (`SUSPEND`):** Reversible administrative/security lock (`status = SUSPENDED`, `sessionInvalidatedAt = now()`). Preserves data and username ownership.
  2. **Deactivate (`DEACTIVATE`):** User- or admin-initiated reversible deactivation (`status = INACTIVE`, `sessionInvalidatedAt = now()`).
  3. **Restore (`RESTORE`):** Explicit reactivation to `ACTIVE` with audit record.
  4. **Anonymize (`ANONYMIZE`):** Lawful privacy fulfillment when financial, dispute, tax, or event-record retention prohibits hard deletion — strips direct PII (`name`, `email`, `phone`, `bio`, `avatarUrl`), revokes active sessions, preserves immutable financial ledger/payment/audit integrity under restricted retention, and records an accurate audit entry.
  5. **Permanent Delete (`PERMANENT_DELETE`):** Allowed ONLY after preflight confirms zero blocking financial, dispute, event, card, accessory, subscription, or organization foreign-key obligations. Username reservation (`holdUsernamesForDeletedAccount`) and user deletion execute inside a single atomic DB transaction — usernames are NEVER mutated before confirming permanent deletion can complete safely.

---

## ADR-015: Infrastructure Cost Assumptions & Non-Speculative Capacity Governance (Phase 10.0 Amendment)

- **Planning Assumptions Only:** All infrastructure cost figures are planning assumptions subject to vendor pricing, FX volatility (GHS/USD), and usage telemetry.
- **Mandatory Cost Line Items (15 Categories):**
  1. AI inference (tokens / embeddings / vision)
  2. AI agent execution & orchestration compute
  3. SMS & OTP delivery (local Ghanaian telco routes + global fallback)
  4. Push notifications (APNs / FCM / Web Push)
  5. Transactional & campaign email
  6. KYC & KYB identity/business verification providers
  7. Voice & video calling (LiveKit / WebRTC media servers)
  8. TURN relay bandwidth
  9. Private & public object storage
  10. CDN egress traffic
  11. Commercial map tile data & geocoding (MapLibre-compatible provider)
  12. Encrypted database backups & point-in-time recovery storage
  13. Observability, APM, log retention & alerting
  14. Security infrastructure (WAF, KMS/HSM, malware scanning, DDoS protection)
  15. Payment provider transaction & settlement charges (Paystack, MoMo rails, card rails)
- **Non-Speculative Capacity Rule:** Engineering reports MUST NOT claim specific concurrent-user or transactions-per-second capacities without representative load-test evidence (e.g., k6 / staging soak test metrics).

---

## ADR-016: CeleMe Continuity & Phase 10.5 Normalized Messaging Migration Path

- **Phase 10.1 Continuity:** `CeleMe` branding is adopted additively across messaging UIs and signed public CeleYou profile actions while reusing existing conversation/message tables, event chat, notifications, and permissions with zero schema breakage.
- **Phase 10.5 Migration Path:** Normalized CeleMe conversation tables (`CeleMeConversation`, `CeleMeParticipant`, `CeleMeMessage`, `CeleMeMessageRequest`) will be introduced additively in Phase 10.5 alongside a read-through adapter for legacy event messages, cursor-paginated delivery, and outbox-backed real-time fan-out, ensuring zero history loss during cutover.

---

## ADR-017: Encryption Deployment Preflight, Key Rotation & Rollback Playbook (Phase 10.1B)

- **No Uncontrolled Startup Crash:** Missing `ENCRYPTION_KEY` does not crash Next.js process boot or public read routes. Instead, sensitive cryptographic operations (`encryptForDomain`, `decryptForDomain`) fail closed in `NODE_ENV=production`, and `getEncryptionPreflightStatus()` exposes non-throwing deployment readiness telemetry.
- **Deployment Preflight Checklist:**
  1. Provision a 256-bit random `ENCRYPTION_KEY` (minimum 32 chars) in the deployment secret manager.
  2. Set `ENCRYPTION_KEY_VERSION=k1` (increment to `k2`, `k3` on rotation).
  3. Verify `REDIS_URL` is reachable for high-risk rate-limited auth/2FA/recovery routes (`rateLimitHighRisk()`).
  4. For existing deployments upgrading from pre-Phase-10.1 `NEXTAUTH_SECRET` ciphertexts, set `ENCRYPTION_KEY_PREVIOUS=<previous-nextauth-secret>` during the controlled migration window so all legacy secrets decrypt cleanly while new writes use the dedicated `ENCRYPTION_KEY`.
- **Zero-Downtime Key Rotation:**
  1. Move current `ENCRYPTION_KEY` into `ENCRYPTION_KEY_PREVIOUS`.
  2. Set new `ENCRYPTION_KEY` and increment `ENCRYPTION_KEY_VERSION`.
  3. Run controlled batch re-encryption (e.g. `reencryptLegacyPayoutDestination()`) verifying row counts and zero errors before retiring `ENCRYPTION_KEY_PREVIOUS`.
- **Rollback Safety:** Retaining the previous key in `ENCRYPTION_KEY_PREVIOUS` allows immediate application rollback without data loss for any envelope written under `k1` or legacy v1 formats.



