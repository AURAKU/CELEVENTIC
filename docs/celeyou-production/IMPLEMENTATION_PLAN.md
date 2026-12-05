# CeleYou Production Hub — Phased Implementation Plan

**Branch:** `feature/celeyou-production-hub`  
**Development Database:** Isolated SQLite database (`prisma/celeyou-production-dev.db` and ephemeral test DBs under `/tmp/`). Live `prisma/production.db` is never touched.

---

## Phase Overview & Exit Gates

### Phase 0 — Discovery and Safety (`COMPLETE`)
- Full repository inspection across Celeventic, CeleYou, RBAC, DB/SQLite, migrations, account deletion, QR/NFC routes, and local toolchains.
- Establish isolated feature branch `feature/celeyou-production-hub` and isolated dev DB.
- Author and baseline all 7 engineering documents in `docs/celeyou-production/`.
- **Exit Gate:** All 7 documents committed/present, baseline test results documented honestly, branch/DB isolated.

### Phase 1 — Production Hub Foundation (`COMPLETE`)
- **RBAC:** Add granular `production.*` permissions (`production.view` through `production.analytics.view`) and operational role assignments (`ProductionManager`, `NfcOperator`, `PrintOperator`, `QualityInspector`, `InventoryManager`, `DispatchOfficer`, `TechnicalAdmin`, `Auditor`, `SuperAdmin`) extending `src/lib/rbac/`.
- **Database Schema & SQLite Migration:** Add additive SQLite-safe Prisma models (`PhysicalCard`, `ProductionOrder`, `ProductionBatch`, `ProductionJob`, `EncodingOperation`, `EncodingVerification`, `ProductionWorkstation`, `WorkstationSession`, `WorkstationCommand`, `HardwareDevice`, `HardwareCompatibility`, `ProductSku`, `InventoryLot`, `InventoryMovement`, `Supplier`, `PurchaseOrder`, `PrintArtworkProfile`, `PrintJob`, `QualityInspection`, `DispatchRecord`, `WarrantyClaim`, `CardReplacement`, `ProductionAuditEvent`, `ProductionRoleAssignment`, `TrackerProvisioningRecord`) with `onDelete: Restrict` / safe retention, composite indexes, and idempotency keys.
- **Account Lifecycle Safety Fix:** Fix `adminService.deleteUser` and `DigitalBusinessCard` / `SmartCardNfcDevice` delete safety so failed or guarded deletions never mutate usernames, QR tokens, NFC URLs, or physical card ownership.
- **Stable NFC Identity Hardening:** Enhance `/n/{publicToken}` with `Cache-Control: no-store, no-cache, must-revalidate, private` headers, revocation/lost/stolen/replaced checks, and linkage between `PhysicalCard` and `SmartCardNfcDevice`.
- **Admin Navigation & Foundation UI:** Add `/admin/celeyou/production` route, Production Command Center skeleton backed by real aggregate queries, and sidebar links.
- **Exit Gate:** SQLite migration validation passes (`migrations:validate:sqlite`, `migrations:test:sqlite`), unit & integration tests pass for state machines, permissions, account-deletion failure, and `/n/{token}` resolution; TypeScript & lint pass.

### Phase 2 — NFC Workstation MVP (`COMPLETE`)
- **NDEF Codec & Standardized Error Engine:** Complete pure-TS NDEF URI encoder/decoder (with NFC Forum URI prefix codes `0x00`–`0x24`, TLV Type 2 framing, memory capacity validator, readback exact comparator) and all 28 standardized error codes.
- **Three-Panel NFC Workstation Console (`/admin/celeyou/production/workstation`):**
  - Left Panel: Paginated customer search, digital card search, production order/batch selection, subscription & lifecycle status, pending queue.
  - Center Panel: Real `DigitalCardFace` live front preview + ID-1 back preview, customer portrait, branding, QR code, permanent `/n/{publicToken}` URL, print approval status.
  - Right Panel: Workstation/reader status, capabilities, tag state, NDEF inspector, progress, diagnostics, and contextual action bar with keyboard shortcuts, `prefers-reduced-motion` support, and configurable audio cues.
- **Manual Encoding Fallback:** Operator-attested verification workflow with evidence logging, clearly separated from hardware-verified encoding.
- **Durable Operation Journal:** Track `EncodingOperation` states including `WRITE_OUTCOME_UNKNOWN` and reconciliation workflows.
- **Exit Gate:** Unit + integration tests for NDEF codec, error mapping, workstation UI states, manual fallback attestation vs auto-verification, and open-redirect/URL validation.

### Phase 3 — `CeleYou Connect` Desktop Companion & Secure Protocol (`COMPLETE — Code-signing BLOCKED without Apple/Windows certs`)
- **Shared Hardware Abstraction Layer (`INfcAdapter`) & Protocol:** Adapters A–E + G (Simulator dev/test only), workstation pairing, short-lived signed command envelopes, nonce replay protection, rate limiting, and workstation revocation.
- **Server Endpoints (`/api/celeyou/connect-agent/*`):** Pairing code generation, pairing exchange, heartbeat, command polling/stream, command attestation, and workstation diagnostics export (with secret redaction).
- **Desktop Application (`apps/celeyou-connect/`):**
  - `agent/`: Headless TypeScript workstation runtime + PC/SC adapter + hot-plug/card presence monitor + local diagnostics.
  - `desktop/`: Hardened Electron app (`contextIsolation: true`, `sandbox: true`, system tray, pairing UI, diagnostics view, update manifest check, macOS/Windows packaging scripts).
- **Exit Gate:** Integration tests for pairing, replay rejection, revoked workstation rejection, expired command rejection, unauthorized write rejection; desktop build & packaging script validation (signing marked `BLOCKED` without certs).

### Phase 4 — Real NFC Operations & Reconciliation (`COMPLETE in software/simulator — Physical HIL reader/tag verification BLOCKED`)
- End-to-end card detection, existing content inspection, NDEF read, server-authorized NDEF write, readback verification, physical card registration, controlled rewrite, supported format/lock workflows, and crash/disconnect reconciliation (`RECONCILIATION_REQUIRED`).
- **Hardware-in-the-Loop Tests:** Executed only if compatible physical reader/tags are connected; otherwise explicitly marked `BLOCKED` / `NOT RUN` (never substituted with simulator results).

### Phase 5 — Advanced Hardware Support & Compatibility Registry (`COMPLETE`)
- USB HID adapter (keyboard-emulation vs read-only UID vs bidirectional HID vs HID writer), USB Serial adapter, Native USB adapter, Manufacturer SDK plugin loader, Browser Hardware APIs (WebUSB/WebHID/WebSerial capability detection), multi-reader workstation orchestration, and unknown USB device triage workflow.
- Admin **Hardware Compatibility Registry** & **Diagnostics Center** UI (`/admin/celeyou/production/devices` & `/hardware`).

### Phase 6 — Manufacturing Infrastructure (Batch, Orders, Inventory, Print, QC) (`COMPLETE`)
- **Production Orders & Queue**, **Batch Production Engine** (CSV import, multi-workstation durable job claims/leases, confirmed card-removal interlock between batch items, duplicate detection, pause/resume).
- **Inventory & Supply Chain** (SKUs, variants, suppliers, POs, goods received, lots, warehouse locations, transactional movements preventing negative stock, reorder alerts).
- **Print & Personalization Studio** (`85.60 x 53.98 mm` ID-1 reference, supplier profiles, bleed/safe-margin overlays, QR destination verification before approval, high-res SVG/PNG/PDF exports via `pdf-lib` & `sharp`).
- **Quality Control System** (structured inspection checklist, optional smartphone tap/scan attestations, quarantine gate blocking dispatch).

### Phase 7 — Fulfillment, Post-Production Lifecycle & Tracking Cards (`COMPLETE`)
- **Packaging & Dispatch** (shipment tracking, batch dispatch, carrier/manifest records).
- **Lost/Stolen/Returns/Warranty/Replacements** (non-reusable revoked public tokens, replacement linkage preserving digital card & subscription, explicit UI warning that server revocation cannot wipe physical tag EEPROM).
- **Optional Premium Tracking Card Management** (`Apple Find My` / `Google Find Hub` / proprietary ecosystem separation, independent from NFC encoding, anti-stalking safe).

### Phase 8 — Enterprise Hardening, Analytics & Release Gates (`COMPLETE — Software & build verified; Physical HIL & Code-Signing BLOCKED`)
- **Production Analytics** (real operational throughput, yield, costs/profitability in integer minor units, CSV/JSON exports distinguishing real vs simulated/test data).
- **Full Failure Matrix Verification** (all 27 scenarios in Section 30 tested in automated integration/security suites).
- **Security, Performance, Accessibility & Regression Gate** (`tsc`, `next build`, lint, unit, integration, security, regression tests).

---

## 3. Feature Flag Strategy
- `CELEYOU_PRODUCTION_HUB_ENABLED` (default `true` in dev, explicit rollout flag in prod)
- `CELEYOU_PRODUCTION_SIMULATOR_ENABLED` (forced `false` when `NODE_ENV === "production"`, only allowed in dev/test)
- `CELEYOU_PRODUCTION_EXPERIMENTAL_ADAPTERS` (default `false`; experimental HID/Serial/Native USB plugins hidden unless explicitly enabled & verified)
- `CELEYOU_CONNECT_MIN_AGENT_VERSION` (enforces minimum desktop protocol version)
