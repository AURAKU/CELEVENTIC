# CeleYou Production Hub — Requirements Traceability Matrix

**Status Legend:**
- `COMPLETE — VERIFIED`: Implemented end-to-end and verified by passing automated tests / HIL checks.
- `IMPLEMENTED — TESTING PENDING`: Code complete, verification pending.
- `PARTIALLY IMPLEMENTED`: Core subset built, remaining modules pending later phase.
- `BLOCKED`: Requires external hardware, certificates, or admin approval.
- `NOT STARTED`: Scheduled for an upcoming phase.

| Req ID | Requirement Summary | Target Phase | Implementation Files (Planned / Actual) | Automated & HIL Tests | Status |
|---|---|---|---|---|---|
| REQ-01 | Mandatory repository discovery & 7 engineering docs | Phase 0 | `docs/celeyou-production/*.md` | Manual audit & git verification | **COMPLETE — VERIFIED** |
| REQ-02 | Isolated branch (`feature/celeyou-production-hub`) & isolated dev DB | Phase 0 | Git branch `feature/celeyou-production-hub`, `prisma/celeyou-production-dev.db` | Git status, migration checks | **COMPLETE — VERIFIED** |
| REQ-03 | Admin Production Hub route `/admin/celeyou/production` + sidebar nav | Phase 1 | `src/app/admin/celeyou/production/**`, `src/components/celeyou-production/**`, `src/components/layout/admin-sidebar.tsx` | `tsc`, `eslint`, `next build` (313 pages), RBAC API checks | **COMPLETE — VERIFIED** |
| REQ-04 | Granular `production.*` permissions & operational role model | Phase 1 | `src/lib/rbac/types.ts`, `src/lib/rbac/permissions.ts`, `src/lib/celeyou-production/permissions.ts`, `src/lib/require-admin.ts` | `foundation.test.ts` (5 RBAC tests), `phase1-lifecycle.integration.test.ts` (Scenario #23) | **COMPLETE — VERIFIED** |
| REQ-05 | SQLite-safe Production Hub schema & migration (no unsafe cascade delete) | Phase 1 | `prisma/schema.prisma`, `prisma/migrations/20261203180000_celeyou_production_hub/`, `scripts/sql/apply-celeyou-production-sqlite.ts` | `migrations:validate:sqlite`, `migrations:test:sqlite`, `prisma/celeyou-production-dev.db` integrity check | **COMPLETE — VERIFIED** |
| REQ-06 | Account deletion & lifecycle integrity fix (`adminService.deleteUser`) | Phase 1 | `src/services/admin/admin.service.ts`, `src/services/digital-business-card/username.service.ts`, `src/app/api/admin/users/route.ts` | `phase1-lifecycle.integration.test.ts` (Scenario #20) | **COMPLETE — VERIFIED** |
| REQ-07 | Permanent `/n/{publicToken}` NFC identity + `no-store` cache headers | Phase 1 | `next.config.ts`, `src/services/digital-business-card/nfc-device.service.ts`, `src/lib/celeyou-production/tokens.ts` | `foundation.test.ts`, `phase1-lifecycle.integration.test.ts` (Scenarios #15–19) | **COMPLETE — VERIFIED** |
| REQ-08 | Transactional production state machines & durable operation journal | Phase 1–2 | `src/lib/celeyou-production/state-machine.ts`, `src/services/celeyou-production/encoding.service.ts` | `foundation.test.ts`, `phase2-workstation.integration.test.ts` (reconciliation & conflict tests) | **COMPLETE — VERIFIED** |
| REQ-09 | Physical Card Registry + serialized card records & lifecycle actions | Phase 1–2 | `src/services/celeyou-production/registry.service.ts`, `src/app/admin/celeyou/production/registry/page.tsx`, `src/app/api/admin/celeyou/production/registry/**` | `phase1-lifecycle.integration.test.ts`, `phase2-workstation.integration.test.ts`, `next build` | **COMPLETE — VERIFIED** |
| REQ-10 | Standard NFC Encoding Engine (NDEF URI, prefix compression, capacity, readback) | Phase 2 | `src/lib/celeyou-production/ndef.ts`, `src/lib/celeyou-production/errors.ts` | `ndef.test.ts` (5 comprehensive suites passed) | **COMPLETE — VERIFIED** |
| REQ-11 | Three-Panel NFC Workstation UI/UX + Live `DigitalCardFace` + Manual Fallback | Phase 2 | `src/app/admin/celeyou/production/workstation/**`, `src/components/celeyou-production/workstation-client.tsx`, `src/app/api/admin/celeyou/production/workstation/**` | `phase2-workstation.integration.test.ts`, ESLint, `tsc --noEmit` | **COMPLETE — VERIFIED** |
| REQ-12 | Hardware-Agnostic Adapter Layer (Adapters A–G) & Compatibility Registry | Phase 3–5 | `src/lib/celeyou-production/hardware.ts`, `apps/celeyou-connect/agent/src/adapters/**` | Adapter contract & simulator tests | NOT STARTED |
| REQ-13 | `CeleYou Connect` Desktop Companion + Secure Workstation Pairing & Signed Commands | Phase 3 | `apps/celeyou-connect/**`, `src/app/api/celeyou/connect-agent/**` | Pairing, replay, expiry & revocation tests | NOT STARTED |
| REQ-14 | Real Hardware NFC Operations (Detect, Read, Write, Verify, Reconcile) | Phase 4 | `apps/celeyou-connect/agent/**`, `src/services/celeyou-production/encoding.service.ts` | **HIL physical reader tests (`BLOCKED` until hardware connected)** | NOT STARTED |
| REQ-15 | Batch Production Engine (CSV, multi-workstation leases, card-removal interlock) | Phase 6 | `src/services/celeyou-production/batch.service.ts`, `/admin/celeyou/production/batches` | Concurrency & batch interlock tests | NOT STARTED |
| REQ-16 | Print & Personalization Studio (ID-1 85.60×53.98 mm, bleed, PDF/SVG/PNG, QR verify) | Phase 6 | `src/lib/celeyou-production/print.ts`, `src/services/celeyou-production/print.service.ts` | Geometry & QR parity tests | NOT STARTED |
| REQ-17 | Quality Control System & Quarantine Gate | Phase 6 | `src/services/celeyou-production/qc.service.ts`, `/admin/celeyou/production/qc` | Quarantine & dispatch gate tests | NOT STARTED |
| REQ-18 | Inventory & Supply Chain (SKUs, POs, lots, non-negative ledger) | Phase 6 | `src/services/celeyou-production/inventory.service.ts`, `/admin/celeyou/production/inventory` | Transactional stock & negative-block tests | NOT STARTED |
| REQ-19 | Packaging, Dispatch, Returns, Warranty, Replacements & Optional Trackers | Phase 7 | `src/services/celeyou-production/fulfillment.service.ts`, `tracker.service.ts` | Replacement, warranty & revocation tests | NOT STARTED |
| REQ-20 | Production Analytics, Append-Only Audit Logs & Enterprise Hardening | Phase 8 | `src/services/celeyou-production/analytics.service.ts`, `/admin/celeyou/production/analytics` | Security, performance & all 27 failure scenarios | NOT STARTED |
| REQ-21 | Signed Desktop Distribution (macOS notarization & Windows Authenticode) | Phase 3/8 | `apps/celeyou-connect/desktop/electron-builder.yml` | **Signing requires Apple Developer ID & Windows code-signing cert** | BLOCKED (No Signing Certs) |
