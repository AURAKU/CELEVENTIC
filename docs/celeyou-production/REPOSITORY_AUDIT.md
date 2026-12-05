# CeleYou Production Hub — Repository Audit

**Audit Date:** December 3, 2026  
**Branch:** `feature/celeyou-production-hub` (branched from `main` at `d2d95e01`)  
**Audited Commit:** `d2d95e01`  
**Database Provider:** **SQLite** (`prisma/schema.prisma`: `provider = "sqlite"`)

---

## 1. Executive Summary

Celeventic is a Next.js 15 App Router + React 19 + Prisma 6 + SQLite platform running as a single-writer Node.js (`v24.21.0`) PM2 fork process (`celeventic`) plus a background job worker (`celeventic-video-worker`) on a Hostinger VPS (`/var/www/CELEVENTIC`). A legacy Laravel skeleton exists under `backend/`, and a mobile native BLE foundation exists under `celeyou-mobile/` (excluded from Next.js build).

CeleYou (historically named `SmartCard` / `celecard` in internal paths and Prisma models) already has substantial digital identity, sharing, QR, and NFC token infrastructure implemented. **However, no physical manufacturing pipeline, hardware abstraction layer, desktop companion (`CeleYou Connect`), batch encoding engine, inventory/supply-chain ledger, QC/print studio, or fulfillment/warranty lifecycle exists yet.** Additionally, the audit identified one **critical account-deletion integrity bug** and one **pre-existing baseline test failure** documented below.

---

## 2. System Inventory

### 2.1 Celeventic Platform Architecture
- **Framework:** Next.js `^15.3.3` (`15.5.19` installed), React `^19.1.0`, TypeScript `^5.8.3`, Tailwind CSS v4, Radix UI primitives (`src/components/ui/*`).
- **Database:** **SQLite** (`prisma/schema.prisma`, `provider = "sqlite"`), NOT PostgreSQL. Runtime pragmas enforced in `src/lib/db/sqlite-runtime.ts` and `src/lib/prisma.ts`: WAL mode, `foreign_keys = ON`, `busy_timeout = 5000`, `socket_timeout = 30`, single-writer guard (`CELEVENTIC_WEB_INSTANCES=1`).
- **Migrations & Schema Safety:** Dual-safe workflow: Prisma SQL migrations (`prisma/migrations/`), validated by `npm run migrations:validate:sqlite` (`scripts/validate-sqlite-migrations.ts`) and `npm run migrations:test:sqlite`, plus additive SQLite helper `scripts/sql/apply-celeyou-sqlite.ts`. Note: SQLite forbids non-constant `DEFAULT` expressions on `ALTER TABLE ... ADD COLUMN` and PostgreSQL `CREATE TYPE` / `ENUM` / `JSONB` / `ALTER COLUMN`.
- **Deployment & Processes (`ecosystem.config.js`, `scripts/deploy-vps.sh`):**
  - `celeventic` PM2 fork instance on `127.0.0.1:3001`.
  - `celeventic-video-worker` running `scripts/video-jobs-worker.ts` against `BackgroundJob` (`background_jobs` table).
  - Never run `pm2 restart all` (co-hosted apps exist on VPS).
- **Local Build/Typecheck Note:** `npm run typecheck` (`tsc --noEmit`) can hit Node's default ~2GB heap limit due to schema/component size; `NODE_OPTIONS='--max-old-space-size=8192' npx tsc --noEmit` succeeds.

### 2.2 Existing CeleYou Architecture & Models (`prisma/schema.prisma`)
- `DigitalBusinessCard` (`digital_business_cards`, lines 2215+):
  - Identity & Routing: `id`, `userId` (**currently `onDelete: Cascade`!**), `slug` (unique), `publicToken` (unique `/c/{publicToken}`), `displayName`, `title`, `company`, `bio`, `email`, `phone`, `website`, `socials` (JSON), `themeId`, `avatarUrl`.
  - Capabilities & Flags: `nfcEnabled`, `connectBackEnabled`, `defaultMode`, `isPublished`, `proximityDiscoverable`.
  - Lifecycle & Billing: `subscriptionStatus`, `subscriptionExpiresAt`, `adminSuspendedAt`, `adminDeactivatedAt`, `entitlementKind`, `lastActivatedAt`, `lastActivationPaymentId`, `publishedDesignVersionId`, `lastCourtesyAt`, `unclaimedEmail`, `unclaimedPhone`, `claimedAt`, `deletedAt`.
- `SmartCardNfcDevice` (`smartcard_nfc_devices`, lines 2458–2483):
  - **Existing physical NFC token model!**
  - Fields: `id`, `cardId` (**currently `onDelete: Cascade`!**), `publicToken` (`@unique`, resolves `/n/{publicToken}`), `claimSecretHash`, `name`, `deviceType` (`card|sticker|wristband|keychain|badge|other`), `status` (`ACTIVE|DISABLED|LOST|REPLACED`), `assignedMode`, `campaignId`, `tapCount`, `lastTapAt`, `createdAt`, `updatedAt`.
  - **Gap:** Lacks manufacturing metadata (production serial, SKU/variant, material, batch/order, workstation, hardware adapter, chip technology, detected capacity, NDEF encoding/verification records, QC approval, dispatch, warranty, tracker ecosystem, production cost).
- Related Existing Models:
  - `CeleYouUsernameRecord` & `CeleYouUsernameEvent` (with SQLite `BEFORE DELETE ON users` trigger `celeyou_hold_usernames_on_user_delete`)
  - `CeleYouTrialRecord` & `CeleYouTrialEvent`
  - `SmartCardClaimInvite`, `SmartCardEntitlementGrant`, `SmartCardVariant`, `SmartCardDesignVersion`, `SmartCardLifecycleEvent`, `CeleCardLifecyclePolicy`
  - `SmartCardConciergeOrder` (intake -> awaiting payment -> paid -> in progress -> ready -> delivered -> cancelled; design + subscription fee in integer GHS `designFeeGhs`, `subscriptionFeeGhs`, `totalGhs`)
  - `SmartCardConnection`, `CeleYouConnectAutomation`, `CeleYouConnectDelivery`, `CeleYouConnectEvent`, `CeleYouConnectPreference`, `CeleYouConnectReminder`
  - `SmartCardCampaign`, `SmartCardInteraction`, `SmartCardAccessCode`, `SmartCardAccessGrant`, `SmartCardAccessRequest`
  - `CeleYouProximitySession`, `CeleYouProximityShareToken`, `CeleYouProximityHistory`, `CeleYouProximitySecurityEvent`
- **Existing Invitation Production Pattern (Reference Only):** `InvitationOrder`, `ProductionAssignment`, `InvitationApproval`, `src/services/invitations/production-workflow.service.ts` handle digital invitation orders separately from CeleYou cards. Do not merge physical NFC manufacturing into `Event` or `InvitationOrder`.

### 2.3 Public Card, QR, Username & NFC Resolution
- **Public Card Routes (`src/app/`):**
  - `/card/[slug]` (`src/app/card/[slug]/page.tsx`) — canonical digital card landing page (`resolveCeleYouPublicShare` in `src/lib/digital-business-card/access.ts`).
  - `/u/[username]` (`src/app/u/[username]/page.tsx`) — resolves `ACTIVE`, `ALIAS`, `HOLD` (with `redirectTo`), and `SLUG` records via `src/services/digital-business-card/username.service.ts`.
  - `/c/[token]` (`src/app/c/[token]/page.tsx`) — permanent Smart QR redirect (`SmartCard.publicToken` -> `/card/{slug}`), handles OG unfurlers with 200 HTML.
  - `/n/[token]` (`src/app/n/[token]/page.tsx`) — permanent physical NFC tap resolver (`SmartCardNfcDevice.publicToken`), uses `peekNfcDeviceCard` and `resolveNfcDeviceTap` (`src/services/digital-business-card/nfc-device.service.ts`) + `resolveCeleYouPublicShare` (`channel: "nfc"`). Supports `open`, `profile`, `paused`, `lost`, `replaced`, `unknown` via `DigitalCardNfcTapView`.
  - **Note on Cache Headers:** `/n/[token]/page.tsx` exports `export const dynamic = "force-dynamic"`, and `next.config.ts` does not cache `/n/*` or `/u/*`. However, explicit `Cache-Control: no-store, no-cache, must-revalidate, private` headers on `/n/[token]` responses (via middleware or response headers) and revocation propagation checks should be strengthened to prevent reverse-proxy/CDN caching of revoked/stolen cards.
- **QR Generation (`src/app/api/qr/image/route.ts`, `src/lib/qr/branded-qr-generator.ts`, `src/lib/digital-business-card/share-identity.ts`):**
  - `celeYouCameraScanUrl(publicToken)` encodes `https://www.celeventic.com/c/{publicToken}`.
  - `celeYouNfcScanUrl(nfcToken)` encodes `https://www.celeventic.com/n/{nfcToken}`.
  - Open-redirect protection: `isAllowedPublicQrDestination` and `celeYouAbsoluteGuestPayload` enforce approved Celeventic hosts & guest paths only.
- **Plate Visual Preview (`src/components/digital-business-card/digital-card-face.tsx`):**
  - Renders the 85.6 × 53.98 mm (ID-1 ratio) plate face across 30+ themes (`DIGITAL_CARD_THEMES`), compositions, ornaments, atmospheres, custom paper, portrait frame, company mark, and QR badge (`CeleCardQrBadge`). **Directly reusable for Production Hub Live Preview and Print Studio!**

### 2.4 Existing Admin Navigation & CeleYou Admin Routes
- **Sidebar (`src/components/layout/admin-sidebar.tsx`):** Under **Commerce**, currently links:
  - `/admin/celecard` ("CeleYou services")
  - `/admin/celecard/concierge` ("CeleYou concierge")
- **Admin Pages (`src/app/admin/celecard/`):**
  - `page.tsx` (`CeleYouAdminServicesDesk`)
  - `[id]/page.tsx` (`CeleCardCardDetail` — already includes a basic `Sharing` tab with NFC register/pause/resume/lost/replace/revoke buttons)
  - `new/page.tsx` (`CeleCardCreateWizard`)
  - `concierge/page.tsx` (`CeleCardConciergeQueue`)
- **Admin APIs (`src/app/api/admin/celecard/`):**
  - `route.ts`, `cards/route.ts`, `cards/[id]/route.ts`, `cards/[id]/action/route.ts`, `bulk/route.ts`, `concierge/**`, `pricing/route.ts`, `services/route.ts`, `tap/route.ts`, `templates/route.ts`, `usernames/route.ts`, `users/route.ts`
- **Route Alignment Decision:** Prompt requests `/admin/celeyou/production` as the base route for the Production Hub, while existing CeleYou admin lives at `/admin/celecard`. We will implement the full **CeleYou Production Hub** at `/admin/celeyou/production` (plus sub-modules), add it to the Admin Sidebar under **CeleYou**, and cross-link bidirectionally from `/admin/celecard` and `/admin/celecard/[id]` so there are zero duplicate/competing management paths.

### 2.5 Authentication, RBAC & Audit Logging
- **Auth (`src/lib/auth.ts`, `src/lib/require-admin.ts`):** NextAuth v4 JWT session synced against live DB role (`syncUserTokenFromDb`) with `sessionInvalidatedAt` support.
- **RBAC (`src/lib/rbac/types.ts`, `src/lib/rbac/permissions.ts`, `src/lib/digital-business-card/admin-permissions.ts`):**
  - Uses explicit `Permission` constants mapped via `ROLE_PERMISSIONS` (`SUPER_ADMIN`, `ADMIN`, `ORGANIZATION`, `VENDOR`, `USER`).
  - `requireCeleCardPermission(permission)` enforces server-side permission checks in API routes.
  - **Gap:** Currently `UserRole` only has `ADMIN` and `SUPER_ADMIN` as admin panel roles, with no operational sub-roles (e.g., NFC Operator, Quality Inspector, Inventory Manager, Dispatch Officer, Print Operator, Auditor) or granular `production.*` permissions. Phase 1 will extend `Permission` and introduce operational production role/permission assignments (persisted in DB) layered cleanly on top of `requireAdminSession` + `Permission` checks without creating a competing auth system.
- **Audit Logging (`src/lib/audit.ts`, `prisma/schema.prisma` `AuditLog`):**
  - `createAuditLog` writes to `audit_logs`.
  - **Gap:** `createAuditLog` currently swallows errors with `console.error` (acceptable for non-blocking legacy calls, unacceptable for manufacturing/security operations) and lacks correlation IDs, workstation/device IDs, adapter version, previous/resulting state, and append-only tamper-evident chaining/integrity fields. Phase 1 will introduce a dedicated append-only `ProductionAuditEvent` log (with strict DB persistence inside/coupled to operational handlers and correlation IDs) while also writing high-level entries to `AuditLog`.

### 2.6 Rate Limiting, Pagination & Error Conventions
- **Rate Limiting (`src/lib/rate-limit.ts`):** Redis-backed (`rl:v2:*`) with single-process memory fallback (suitable on single-writer PM2 fork).
- **Pagination (`src/lib/pagination.ts`):** Shared `parsePaginationInput`, `parsePaginationFromUrl`, `paginatedResult`, `ADMIN_TABLE_LIMIT = 20`, `MAX_LIMIT = 100`. Must be used across all Production Hub tables/APIs.
- **API Conventions:** JSON `{ success: true, data, correlationId }` / `{ error, code, correlationId }`, Zod validation, `export const dynamic = "force-dynamic"`, no stack trace leaks.

### 2.7 Existing NFC Capabilities & Honest Gaps
- `src/lib/digital-business-card/nfc-capability.ts` & `nfc-write.ts`:
  - Only supports Web NFC (`NDEFReader`) on Chrome Android. Correctly refuses iOS and desktop browsers with honest guidance.
  - **No NDEF readback verification, no chip identification, no capacity detection, no lock/password/format handling, no USB reader support, no desktop companion.**
- `celeyou-mobile/`: Native iOS/Android BLE proximity stubs (`phoneToPhoneReady: false`). Excluded from web build.
- `OfflineDevice` (`offline_devices`): Existing model for event QR check-in scanner pairing (`deviceToken`, `isAuthorized`, `lastSyncAt`). Conceptually similar, but event-scoped (`eventId` required); therefore Production Workstations require dedicated production workstation/session models rather than overloading `OfflineDevice`.

---

## 3. Critical Findings & Pre-Existing Issues Discovered

### 3.1 CRITICAL: Unsafe Account Deletion & Cascading Risk (Section 22)
Inspection of `src/services/admin/admin.service.ts` (lines 126–147) and `prisma/schema.prisma` revealed two serious defects:
1. **Orphaned Username Holding on Failed Delete:** `adminService.deleteUser(userId)` calls `await holdUsernamesForDeletedAccount(userId, userId)` **before** executing `prisma.user.delete({ where: { id: userId } })` outside a transaction. If `prisma.user.delete` subsequently fails (e.g., due to foreign key constraints on `Payment`, `AuditLog`, `TicketOrder`, `InvitationOrder`, `OfflineDevice`, etc.), the user still exists, **but their active CeleYou `@username` and card slugs have already been converted to `HOLD` with `redirectTo: null`**, breaking their public `/u/{username}` identity!
2. **Uncontrolled Cascading Deletion of Digital & Physical Cards:** `DigitalBusinessCard.user` has `onDelete: Cascade` (`prisma/schema.prisma`), and `SmartCardNfcDevice.card` has `onDelete: Cascade`. If `adminService.deleteUser` succeeds on a user who has `events === 0` (e.g., a CeleYou-only customer with a manufactured physical NFC card), SQLite cascades and **destroys both `DigitalBusinessCard` and `SmartCardNfcDevice`**, invalidating live physical cards and losing manufacturing/warranty/audit records!
- **Remediation (Phase 1):**
  - Never put `onDelete: Cascade` from `User` or `DigitalBusinessCard` onto physical card registry or manufacturing/audit records (`Restrict` / soft-archive / dependency block).
  - Refactor `adminService.deleteUser` and add lifecycle guards inside a single database transaction with explicit dependency discovery (`DigitalBusinessCard`, `SmartCardNfcDevice`, `PhysicalCard`, `ProductionOrder`, `Payment`, etc.): suspend/deactivate or block hard delete when dependent physical/financial records exist, and **never** mutate username/QR/NFC records outside an atomic transaction that commits cleanly.
  - Add dedicated automated tests covering Scenario #20 ("Account deletion fails because of dependent records").

### 3.2 Pre-Existing Baseline Test Failure
Running `npm run test:celeyou` on unmodified `main` (`d2d95e01`) yields 1 pre-existing failure out of the CeleYou suite:
- **File:** `src/lib/digital-business-card/__tests__/profile-audit.test.ts:126` (`10 share tile contain-fits the card and compresses the crawler image`)
- **Cause:** The test asserts `og-image.tsx` matches `/fit: "contain"/`, whereas `src/lib/digital-business-card/og-image.tsx` currently uses `sharp(photoRaw).resize(168, 168, { fit: "cover" })`.
- **Policy:** Left unmodified in Phase 0 so unrelated code is preserved and baseline status is reported truthfully.

### 3.3 No Unfinished Production Stubs / TODOs
- `rg` across `src/**/digital-business-card/**` and `src/app/**/celecard/**` found **0** `TODO`/`FIXME`/`HACK` markers.
- `docs/legal/CELEVENTIC_DELETION_POLICY_GAPS.md` documents that automated user deletion (`DataDeletionRequest`) is intentionally gated behind manual review (`PENDING_REVIEW`).

---

## 4. Reuse vs Build Decision Matrix

| Capability | Existing Asset | Decision |
|---|---|---|
| Public NFC URL (`/n/{token}`) | `src/app/n/[token]/page.tsx`, `SmartCardNfcDevice`, `nfc-device.service.ts` | **Reuse & Extend** with `Cache-Control: no-store`, lifecycle linkage to `PhysicalCard`, and revocation propagation |
| Public QR & Profile URLs (`/c/{token}`, `/u/{username}`, `/card/{slug}`) | `share-identity.ts`, `username.service.ts`, `access.ts` | **Reuse Intact** — zero breaking URL changes |
| Card Visual Plate Rendering | `DigitalCardFace`, `CeleCardQrBadge`, `themes.ts`, `design.ts` | **Reuse** inside NFC Workstation Live Preview & Print Studio |
| QR Rendering & Validation | `/api/qr/image`, `branded-qr-generator.ts`, `isAllowedPublicQrDestination` | **Reuse & Verify** QR destination parity in Print/QC |
| Concierge Intake & Orders | `SmartCardConciergeOrder`, `concierge.service.ts` | **Integrate** as upstream order intake feeding `ProductionOrder` |
| Admin RBAC & Auth | `requireAdminSession`, `Permission`, `ROLE_PERMISSIONS`, `NextAuth` | **Extend** with granular `production.*` permissions & operational role assignments |
| Pagination & Rate Limiting | `src/lib/pagination.ts`, `src/lib/rate-limit.ts` | **Reuse** on all Production Hub endpoints and workstation/desktop channels |
| Hardware NFC I/O & Desktop Bridge | Browser-only Web NFC (`nfc-write.ts`) | **Build New** hardware-agnostic adapter HAL + `CeleYou Connect` desktop companion + authenticated protocol |
| Manufacturing, Batch, Inventory, QC, Print, Dispatch, Warranty | None for CeleYou physical cards | **Build New** under `/admin/celeyou/production` and modular backend services |
