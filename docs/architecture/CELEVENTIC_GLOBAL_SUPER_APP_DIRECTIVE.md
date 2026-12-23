# Celeventic Global Super App Initiative — Cross-Cutting Product, Mobile-First, Performance & AI-Native Architecture Directive

- **Date:** 2026-12-04
- **Branch:** `feature/celeventic-unified-ecosystem` (supplementing `docs/architecture/PHASE0_UNIFIED_ECOSYSTEM_AUDIT_AND_ARCHITECTURE.md`)
- **Governance Rule:** This document is a **cross-cutting product quality & AI-native architecture standard** applied incrementally across all existing and future Celeventic development phases. It **does not** restart completed work, duplicate existing services, or overwrite `feature/celeyou-production-hub` (`dcac58fc`) or `main`.
- **Positioning:** *Build for Ghana. Engineer for the world.*
- **Product name (10 Dec 2026):** Intelligence in this directive is **CelePocket** — "Your Life. Your Agent. Your Pocket." References to CeleAI below are the legacy internal name (`celeai`), not a separate product. The preview flag stays off until explicitly enabled. This note does not mark agent execution, voice, or payments as live.

---

## 1. Mandatory Continuity & Ecosystem Philosophy

All services operate through **one account (`CeleID` / `User`)**, **one design system**, **one notification pipeline**, and **one audit layer**, while enforcing strict service-domain and privacy isolation:

| Pillar | Purpose | Everyday Value |
|---|---|---|
| **Celeventic (EventOS)** | Events, invitations, guest management, seating, funeral/memorial | Entry point & celebration lifecycle |
| **CeleYou** | Digital & physical identity, NFC cards, public action profiles | Professional & social networking |
| **CeleMe** | Messaging, calls, contacts, communities, recovery relay | Daily communication & engagement |
| **CeleWallet / CelePay** | Double-entry ledger, balances, transfers, QR payments, invoices | Daily commerce & retention *(SANDBOX until BoG/PSP approval)* |
| **CeleFind** | Registered accessories, reactive maps, Lost Mode recovery | Hardware lifecycle & optional tracking |
| **Ticketing / Marketplace / Memory Vault / Studio** | Entertainment admission, vendors/venues, memories, creative designs | Weekly/monthly lifestyle utility |
| **CelePocket** *(legacy id `celeai`)* | Unified intelligence layer: consented memory, tasks, scheduling, and human-in-the-loop agents | Personal intelligence across services. Preview-gated; not a second product named CeleAI |

---

## 2. Repository Audit — Mobile Usability, PWA, Performance, Search & AI Findings

Audited directly against `src/app/layout.tsx`, `next.config.ts`, `public/manifest.json`, `public/event-guide-sw.js`, `src/components/layout/mobile-bottom-nav.tsx`, `src/services/ai/*`, and `src/services/workspace/global-search.service.ts`:

### 2.1 Existing Reusable Assets (Reuse — Do Not Duplicate)
- **AI Foundation Seed:** `src/services/ai/ai-provider.interface.ts`, `ai-provider.registry.ts` (`mock` + `openai`; `anthropic` stubbed to `mock`), `AiRequest` & `AiDesignRequest` Prisma models, `src/services/celeventic-guide/guide-assistant.service.ts`.
- **Global Search Seed:** `src/services/workspace/global-search.service.ts` & `/api/search/global/route.ts`.
- **QR & Scanning Seed:** `src/services/qr/qr-routing.service.ts`, `src/lib/qr/parse-qr-payload.ts`, `scanner-config.ts`, `html5-qrcode`.
- **Mobile Navigation & Motion Seed:** `src/components/layout/mobile-bottom-nav.tsx` (already 5-tab with scroll-tuck behavior), `src/components/motion/motion-profile-provider.tsx` (`prefers-reduced-motion` + low-tier / `Save-Data` awareness).
- **Media Upload & Cropping Seed:** `src/components/media/image-crop-dialog.tsx`, `image-upload-cropper.tsx`, `video-uploader.tsx`, `gallery-upload-panel.tsx`, `aws-s3.ts`, range-safe `/api/uploads/[...path]`.
- **PWA & I18n Seed:** `public/manifest.json` (`display: standalone`, icons), `public/event-guide-sw.js`, `src/services/i18n/*`, `src/services/commerce/currency.service.ts`, `viewportFit: "cover"` in `src/app/layout.tsx`.

### 2.2 Critical Mobile, Performance & Security Gaps Identified in Audit

| Category | Verified Finding in Current Repo | Required Remediation |
|---|---|---|
| **Security — User Enumeration (`global-search.service.ts:22–26`)** | **HIGH:** `/api/search/global` queries `User` by `{ email: { contains: q } }` and `{ phone: { contains: q } }` for any signed-in user with no privacy opt-in check, no `status: "ACTIVE"` filter, and no rate limit. | Remove raw `email`/`phone` substring matching from global search; search only opted-in public `@username`/display name/contacts; add strict rate limits and per-entity authorization. |
| **Security — `Permissions-Policy` Header (`next.config.ts:75`)** | `Permissions-Policy: camera=(self), microphone=(), geolocation=(), payment=()` globally blocks `microphone` (needed for CeleMe voice notes & calls) and `geolocation` (needed for CeleFind recenter & voluntary finder pin). | Apply **route-scoped** `Permissions-Policy`: allow `microphone=(self)` on `/dashboard/messages*` and `geolocation=(self)` on `/dashboard/find*` & recovery routes while keeping `geolocation=()` **hard-blocked** on public CeleYou `/u/*`, `/card/*`, `/c/*` profiles. |
| **Security — Prior 4 Financial/Crypto Defects** | Plaintext base64 payout destinations (`gift-withdrawal.service.ts`), plaintext 2FA `backupCodes` (`two-factor.service.ts`), `encryption.ts` HKDF/nonce hardening, `allowDangerousEmailAccountLinking: true` (`auth.ts`). | Fixed first in **P0 / Phase 10.1**. |
| **Performance — Font Payload (`src/app/layout.tsx:2`)** | Loads **4 Google font families** (`poppins`, `playfair`, `cinzel`, `cormorant`) globally on every route, penalizing LCP & data usage on affordable Android phones in Ghana. | Load only primary UI font globally; defer editorial invitation fonts (`playfair`, `cinzel`, `cormorant`) to invitation/studio route layouts. |
| **Mobile & PWA Readiness** | `public/manifest.json` lacks app `shortcuts` (`Scan`, `Pay`, `Messages`), offline shell, low-data adaptive mode, and cache-exclusion security policy. `public/event-guide-sw.js` is event-guide-only. | Upgrade PWA manifest + secure app-shell SW that **explicitly forbids caching** `/api/v2/wallet/*`, `/api/v2/celepay/*`, `/api/v2/celeme/*`, `/api/v2/celefind/*`, and `/api/auth/*`. |
| **Pagination & Virtualization** | `MessageService.getInbox` pulls `take: 500` rows in memory; `@tanstack/react-virtual` and gesture bottom sheets are not installed yet. | Mandate cursor pagination, virtualization (`@tanstack/react-virtual`), lazy module loading, and measured Core Web Vitals budgets on every collection view. |

---

## 3. Cross-Cutting Product Standards (Applied Incrementally to Every Phase)

### 3.1 Mobile-First Engineering & Performance Budgets
- Design for **360px–430px affordable Android & iPhone viewports first**, then progressively enhance for tablet & desktop.
- Support one-handed thumb zones, `env(safe-area-inset-*)`, dynamic viewport (`100dvh`), keyboard avoidance, native-feeling 3-detent bottom sheets, swipe gestures with accessible button equivalents, optimistic UI with rollback, skeleton loading, `Save-Data` / low-data mode, Light + Dark modes, and **WCAG 2.2 AA** accessibility.
- **Measured Performance Targets (Never Claimed Without Recorded Metrics):**
  - `LCP <= 2.5s` (p75 representative mobile network)
  - `INP <= 200ms` (p75)
  - `CLS <= 0.1`
  - Smooth 60 FPS interactions on supported devices, respecting `prefers-reduced-motion`
  - Zero horizontal overflow & zero unnecessary full-page reloads

### 3.2 Unified 5-Pillar Navigation, Intelligent Home & Universal Scanner
- **Primary Mobile Navigation:** `Home` · `Discover` · `Scan` · `Messages` · `You` (preserving backward-compatible deep links; public invitations, tickets, NFC links, and profiles remain accessible without forced sign-in).
- **Intelligent Home:** Modular, lazy-loaded personalized command centre (context-aware greeting, universal search, CelePocket entry when the preview is enabled, configurable quick actions, privacy-toggleable wallet summary, My CeleYou instant share, upcoming events/tickets, recent CeleMe threads, registered CeleFind devices, favorites, ethical non-manipulative recommendations).
- **Universal Scan (`/dashboard/scan`):** Single untrusted-input payload parser validating explicit namespaces before routing: CeleYou profiles (`/u/*`, `/c/*`), event invitations/tickets (`/qr/*`), contact exchange (`/tap/*`), payment requests (`pay-receive`, `pay-fixed`, `pay-invoice`), merchant codes (`merchant`, `pay-vendor`), device registration, lost-card recovery (`/n/*`), and workstation pairing codes. **Scanning a QR never auto-executes a payment, ownership transfer, or security change.**

### 3.3 Ghana-First, Globally Engineered
- First-class **GHS (`GH₵`)** & Ghana Mobile Money (MTN MoMo, Telecel Cash, AT Money) + Ghana Card KYC readiness, built atop multi-currency minor-unit accounting, international E.164 phone/address formats, extensible i18n (`src/services/i18n`), timezone-aware formatting, and low-data adaptive media delivery.

---

## 4. CelePocket Intelligence Workstream (legacy module name CeleAI; cost-controlled, human-in-the-loop)

### 4.1 Architecture (`src/modules/celeai/*` — Evolving `src/services/ai/*`)
Do **not** build a disconnected chatbot. Evolve `ai-provider.registry.ts` into a **provider-agnostic orchestration layer** supporting OpenAI, Anthropic, and approved models with strict separation between **AI reasoning** and **deterministic domain execution**:

| Layer | Responsibility | Hard Invariant |
|---|---|---|
| **Model Provider Adapter** | Provider-agnostic structured JSON outputs, streaming, timeouts, fallback routing, token metering | Zero hardcoded vendor lock-in; strict per-request & monthly budget ceilings. |
| **Permission-Aware Context & Memory** | Scoped retrieval strictly filtered by `session.userId` + RBAC; user-toggleable memory with inspect/delete controls | Zero cross-account leakage; no training on private customer data without explicit consent/disclosure. |
| **Deterministic Tool Registry** | Typed Zod schemas wrapping existing authenticated domain services (EventOS, CeleYou, CeleMe, CelePay, CeleFind) | **AI never writes directly to DB, financial ledgers, ticket inventory, device ownership, or RBAC.** |
| **Human-in-the-Loop Approval Gate** | Generates structured **Action Previews** with expiry & idempotency keys | **Mandatory explicit user confirmation** for payments, bookings, external messages, ownership transfers, destructive actions, and security changes. |
| **Defense-in-Depth Guardrails** | Untrusted-content sandboxing against prompt & indirect prompt injection, output schema validation, rate limits, per-tier token caps, audit logging (without storing raw sensitive prompt PII unnecessarily) | No agent inherits unrestricted admin access; Financial Agent can explain/draft only — never execute debits without user step-up auth. |

### 4.2 Incremental Agent Rollout Order
1. **Wave 1 (Foundation):** Core Orchestrator, Provider Registry, Token/Cost Meter, Tool Auth Framework, Audit & Evaluation Harness, **Support Agent** (evolving `guide-assistant.service.ts`), **Personal & Discovery Agent** (read-only search/recommendations).
2. **Wave 2 (Productivity & Creation):** **Event Agent** (evolving `planner.service.ts` — draft event plan, budget, guest list, venue/vendor shortlist for user review), **Creative Agent** (invitation/card design assistance), **Recovery Agent** (capability-aware Lost Mode walkthrough, never fabricating locations).
3. **Wave 3 (Communication, Business & Finance Assistance):** **Communication Agent** (draft/translate/summarize strictly within user's authorized threads), **Business Agent** (CRM follow-ups/lead organization), **Financial Agent** (read-only spending explanations, budget prep, draft payment requests requiring explicit user step-up approval), **Security & Admin Agents** (permission-bounded anomaly summaries — never unrestricted chat/location access).

### 4.3 CeleAI Dependencies, Cost Controls & Acceptance Gates
- **Dependencies:** Approved LLM API keys (`OPENAI_API_KEY` / `ANTHROPIC_API_KEY`), Redis token-budget counters, structured evaluation dataset.
- **Cost Controls:** Tiered daily/monthly token quotas per account, caching for deterministic queries, fast/small model routing for classification/summaries, circuit breaker on monthly spend cap, cost-per-task observability.
- **Acceptance Gates:** Automated prompt-injection & indirect-injection test suite, cross-tenant retrieval isolation tests, tool-bypass refusal tests (agent cannot debit wallet or bypass approval preview), latency & token-cost budget verification.

---

## 5. Reconciled Priority & Phase Integration Roadmap

Reconciling the Global Super App priorities (**P0–P8**) with the approved **Phase 10.1–10.9** execution plan and **Phase 9.2** hardware continuity:

| Priority | Aligned Phase | Scope | Status / Gate |
|---|---|---|---|
| **Hardware Continuity** | **Phase 9.2** (`feature/celeyou-production-hub`) | Complete `0416:8020` hot-plug & passive HID stages 2–3; procure & HIL-test **ACS ACR1252U** (macOS + Windows) + iPhone/Android tap acceptance. | Active / Independent of software workstreams. |
| **P0** | **Phase 10.1A** | Fix all **5 audited security/privacy defects** (`gift-withdrawal` encryption, hashed 2FA backup codes, `encryption.ts` v2/HKDF, OAuth linking, `global-search` email/phone enumeration) + `Permissions-Policy` route scoping + `deleteUser` safeguards. | Next immediate software checkpoint. |
| **P1** | **Phase 10.1B** | Two-color CeleYou design tokens (Light/Dark), custom SVG icon family, font-loading optimization (Ghana low-data LCP), PWA manifest/shortcuts, unified 5-tab navigation (`Home / Discover / Scan / Messages / You`), standardized upload/crop primitives. | Applied across all subsequent phases. |
| **P2** | **Phase 10.1C + 10.5 + 10.6** | `CeleYou` public profile actions (`CeleMe`/`Pay`/etc.), `CeleMe` virtualized messaging + SSE/Redis + private signed media, `CeleFind` MapLibre reactive map + capability manifest + Lost Mode & restricted finder relay. | Software unblocked; BLE/Find My hardware gated by OEM certification. |
| **P3** | **Phase 10.3B / Parallel** | Permission-safe **Universal Search**, **Universal QR Scanner** (all namespaces), and modular lazy-loaded **Intelligent Home**. | Depends on P0 & P1 primitives. |
| **P4** | **CelePocket intelligence** | Provider-agnostic CelePocket orchestrator (legacy module `celeai`), cost/token metering, human-in-the-loop approval previews, prompt-injection defense, Wave 1–3 specialized agents. | Isolated workstream; zero direct DB/ledger mutation. Preview flag default off. |
| **P5** | **Phase 10.2–10.4 + 10.7** | Double-entry `CeleWallet` GL (`AVAILABLE/PENDING/RESERVED/RESTRICTED`), `CelePay` dashboard, zero-fee internal P2P, namespaced QRs & 60 s single-use `Pay Vendor` codes, `CeleBusiness` merchants/invoices, `CeleMe` financial cards, external rails v2 & Admin Command Centre. | **SANDBOX-only** until BoG Act 987, KYC/AML & provider contracts cleared. |
| **P6** | **Phase 10.8** | Controlled **SQLite → PostgreSQL 16 + Redis** migration + React Native / Expo native iOS & Android apps (`celeyou-mobile` CoreNFC, BLE, biometrics, push, Find My/Find Hub handoff). | Requires staging Postgres/Redis & Apple/Google developer accounts. |
| **P7–P8** | **Phase 10.9 & Years 2–5** | Controlled pilot, regulatory production readiness, advanced ethical personalization, regional/multi-currency expansion & licensed partner financial services. | Written executive, legal & security sign-off mandatory. |

---

## 6. Extended Cross-Cutting Requirements Traceability Matrix

Extends the Phase 0 / Phase 10.0 RTM (`ST-01`..`ST-13`) with Global Super App cross-cutting requirements:

| ID | Cross-Cutting Requirement | Status | Existing Reusable Assets | Remaining Blockers / Acceptance Gate |
|---|---|---|---|---|
| **SA-01** | Mobile-first UX, safe areas, 3-detent bottom sheets, WCAG 2.2 AA | **PARTIAL** | `viewportFit: "cover"`, `MobileBottomNav`, `MotionProfileProvider` | Need mobile-first audit, bottom-sheet primitive, real Android/iPhone physical testing. |
| **SA-02** | Unified 5-tab navigation & modular Intelligent Home | **PARTIAL** | `MobileBottomNav` (5 tabs), `DashboardShell` | Evolve tab targets (`Home/Discover/Scan/Messages/You`) + lazy-loaded modular Home. |
| **SA-03** | Permission-safe Universal Search | **PARTIAL (Security Defect)** | `global-search.service.ts`, `/api/search/global` | **Fix email/phone enumeration in P0**; expand to authorized contacts/chats/txns/devices/actions. |
| **SA-04** | Universal Untrusted-Payload QR Scanner | **PARTIAL** | `qr-routing.service.ts`, `parse-qr-payload.ts`, `html5-qrcode` | Unify scanner UI & strict namespace validation for all 9 QR/recovery/pairing types. |
| **SA-05** | PWA Manifest, Secure Offline Shell & Low-Data Ghana Mode | **PARTIAL** | `public/manifest.json`, `public/event-guide-sw.js`, `next.config.ts` | Defer global Google fonts; add app shortcuts, low-data mode, strict no-cache policy for financial/chat/location APIs. |
| **SA-06** | Performance Budgets (LCP ≤ 2.5s, INP ≤ 200ms, CLS ≤ 0.1) | **NOT MEASURED** | `optimizePackageImports`, `pagination.ts` | Add `@tanstack/react-virtual`, eliminate `take: 500` in-memory inbox, record real device benchmarks. |
| **SA-07** | CelePocket orchestration, agents, security, and cost controls (legacy CeleAI module) | **PARTIAL (Early Seed)** | `ai-provider.registry.ts`, `planner.service.ts`, `guide-assistant.service.ts`, `src/services/celepocket/*` | Build provider-agnostic tool framework, human approval previews, prompt-injection defense, token budgets. Do not present this row as a live assistant. |
| **SA-08** | Privacy-Preserving Product Intelligence & Ethical Engagement | **PARTIAL** | `InvitationAnalyticsEvent`, `NotificationService`, `POSTHOG_KEY` hook | Define privacy-safe event schema (zero private chat/location content), quiet hours & notification controls. |
| **SA-09** | Route-Scoped `Permissions-Policy` (`microphone`, `geolocation`) | **BLOCKED BY CONFIG** | `next.config.ts:75` | Scope `microphone`/`geolocation` strictly to CeleMe/CeleFind/recovery routes while keeping public profiles hard-blocked. |
