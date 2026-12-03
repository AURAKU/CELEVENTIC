# CeleYou Production Hub — System Architecture

**Version:** 1.0 (Phase 0 Baseline)  
**Product:** CeleYou by Celeventic  
**Base Route:** `/admin/celeyou/production` (integrated with `/admin/celecard`)

---

## 1. Architectural Overview

CeleYou Production Hub separates **authoritative manufacturing governance (Cloud Server)** from **local physical hardware execution (`CeleYou Connect` Desktop Companion)** and **browser presentation (Celeventic Admin UI)**.

```
+-----------------------------------------------------------------------+
|                    CELEVENTIC ADMIN WEB APPLICATION                   |
|  /admin/celeyou/production  (Command Center, NFC Workstation,         |
|   Orders, Queue, Batch, Registry, Print, QC, Inventory, Dispatch...)  |
+-----------------------------------+-----------------------------------+
                                    | HTTPS (NextAuth Session + CSRF + RBAC)
                                    v
+-----------------------------------------------------------------------+
|                 CELEVENTIC PRODUCTION HUB API & SERVICES              |
|  - Authorization & RBAC (production.* permissions)                    |
|  - Production State Machine & Durable Operation Journal               |
|  - PhysicalCard Registry & SmartCardNfcDevice Bridge                  |
|  - Short-Lived Signed Command Token Issuer & Replay Guard             |
|  - Workstation Pairing, Heartbeat & Outbound Command Queue / SSE/WS   |
|  - SQLite Database (WAL, FK=ON, Single-Writer Transaction Safety)      |
+-----------------------------------+-----------------------------------+
                                    ^
        Authenticated Outbound TLS  | (Workstation Token + Signed Commands
        (Long-Poll / WS / Command   |  + Result Attestation + Heartbeat)
         Lease + Result Ack)        |
+-----------------------------------+-----------------------------------+
|               CELEYOU CONNECT DESKTOP COMPANION (LOCAL)               |
|  - Electron Hardened Shell + Decoupled TypeScript Hardware Agent Core |
|  - OS Keychain Credential Store (Workstation Secret / Refresh)        |
|  - Hardware Abstraction Layer (INfcAdapter)                           |
|    * Adapter A: PC/SC (PCSC.framework / WinSCard / pcsclite)          |
|    * Adapter B: USB HID (Keyboard-emul, Read-only, Bidirectional/Wr)  |
|    * Adapter C: USB Serial (Protocol-verified serial writers)         |
|    * Adapter D: Native USB (libusb explicit VID/PID allowlist)        |
|    * Adapter E: Manufacturer SDK Plugin Interface                     |
|    * Adapter G: Simulator Adapter (DEV/TEST ONLY — blocked in prod)   |
+-----------------------------------+-----------------------------------+
                                    | Local USB / OS Driver Stack
                                    v
                   [ Physical NFC Reader / Writer & Tag ]
```

**Browser-Optional Adapter F** (`WebUSB`, `WebHID`, `Web Serial`, `Web NFC` on Android Chrome) executes strictly inside the Admin browser when runtime capability checks succeed, and submits verification evidence to the same server-authorized command pipeline — never treated as universal desktop hardware support.

---

## 2. Architecture Decision Records (ADRs)

### ADR-001: Desktop Companion Framework — **Electron + Decoupled TypeScript Hardware Agent Core** vs Tauri v2
- **Context:** Section 8 mandates evaluating Tauri vs Electron against actual hardware library requirements, OS support (macOS Apple Silicon/Intel, Windows 10/11 x64/ARM64, future Linux), security, distribution, and maintainability.
- **Toolchain & Codebase Reality Check:**
  - Celeventic is 100% TypeScript/Node.js (`v24.21.0`, Zod, Prisma, Next.js).
  - Neither `cargo` nor `rustc` is installed on the development host or CI environment.
  - All NDEF codec logic, error taxonomy, capability descriptors, protocol schemas, and state machines live in TypeScript.
- **Comparison:**
  - **Tauri v2 (Rust + OS WebView):** Smaller binary (~10–15 MB) and lower idle RAM; native Rust crates (`pcsc`, `hidapi`, `serialport`, `rusb`). However, requires a Rust toolchain across dev/CI/signing pipelines, cross-compiling native C bindings (`libusb`/`hidapi`) for macOS Universal + Windows x64/ARM64, and maintaining duplicate NDEF/command-verification schemas in Rust and TypeScript (or embedding a Node sidecar, which negates binary size benefits).
  - **Electron (Hardened Main Process + Decoupled Node/TS Hardware Core):** Larger binary (~95–130 MB), runs Chromium + Node.js. Enables **zero-drift code sharing** of TypeScript NDEF encoding/decoding, Zod protocol schemas, error normalization, and adapter tests across web, server, and desktop; native addon bindings (`nfc-pcsc`/`@pokusew/pcsclite`, `node-hid`, `serialport`, `usb`) with clean optional dynamic loading so missing native modules fail gracefully (`DRIVER_REQUIRED`/`SDK_REQUIRED`) without crashing the app; mature `electron-builder` packaging, auto-update verification, system tray, macOS notarization, and Windows code-signing workflows.
- **Decision:** Adopt **Electron (`apps/celeyou-connect/desktop`) wrapping a cleanly separated TypeScript Hardware Agent Core (`apps/celeyou-connect/agent`)** that shares protocol/NDEF/error modules (`src/lib/celeyou-production/`) with the server.
- **Security Hardening for Electron:** `nodeIntegration: false`, `contextIsolation: true`, `sandbox: true`, strict CSP, no remote arbitrary URL navigation, preload bridge exposes only typed IPC methods, and **no unauthenticated localhost HTTP server** is opened.
- **Honest Platform Caveats:**
  - Windows ARM64 (`win32-arm64`) native Node addons (e.g., `pcsclite` / `node-hid`) may require x64 emulation or native MSVC ARM64 compilation when prebuilds are unavailable; the adapter loader detects missing native bindings cleanly and reports honest diagnostic codes.
  - Signed distribution requires valid Apple Developer ID certificates + App Store Connect notarization credentials and a Windows Authenticode EV/OV certificate; installers cannot be marked signed without valid credentials.

### ADR-002: Database Strategy — **SQLite-Compatible Additive Schema**
- **Context:** Production uses SQLite (`provider = "sqlite"`), single-writer PM2 fork (`celeventic`).
- **Decision:**
  - All new Prisma models map strictly to SQLite-compatible column types (`TEXT`, `INTEGER`, `REAL`, `DATETIME`, `BOOLEAN`) — using `String` for status/state fields backed by Zod & TypeScript enums (avoiding SQLite DDL traps), integer minor units (`Int`, pesewas/cents) for production costs/financial valuation, and composite indexes for paginated queues.
  - **Crucial Referential Integrity Change:** Physical manufacturing records (`PhysicalCard`, `ProductionOrder`, `ProductionJob`, `EncodingOperation`, `ProductionAuditEvent`, `InventoryMovement`) must **never** use `onDelete: Cascade` from `User` or `DigitalBusinessCard`. Use `onDelete: Restrict` or nullable `SetNull` + explicit soft-archival and dependency blocking.
  - Keep `SmartCardNfcDevice` intact for 100% backward compatibility with existing `/n/{token}` cards; link `PhysicalCard.nfcDeviceId` (1:1 optional/required upon encoding) to `SmartCardNfcDevice` so existing cards remain active and seamlessly visible in the Production Registry.

### ADR-003: Desktop-to-Web Communication — **Authenticated Outbound TLS Channel (Cloud-Mediated Command Queue + Signed Command Grants)**
- **Decision:** Reject an unauthenticated local HTTP/WebSocket server on `localhost` (which would expose local NFC hardware to CSRF/DNS-rebinding from malicious websites).
- **Protocol:**
  1. Admin creates a one-time short-lived pairing code (`10 min` TTL) in Celeventic Admin for a named Workstation.
  2. `CeleYou Connect` authenticates outbound over HTTPS/TLS (`POST /api/celeyou/connect-agent/pair`), exchanging the pairing code + hardware fingerprint + app version for a workstation-bound secret credential stored in OS keychain (hashed with SHA-256 on server).
  3. Every session generates a short-lived workstation session bearer token + heartbeat (`POST /api/celeyou/connect-agent/heartbeat`) reporting connected devices & capabilities.
  4. For every NFC write/format/lock/read operation, the Admin UI requests a server-authorized **Command Grant** (`ProductionCommand` with unique `commandId`, `idempotencyKey`, `expiresAt`, HMAC/Ed25519 signature over `{commandId, workstationId, jobId, cardId, publicToken, expectedUrl, operation, expiresAt}`, and `nonce` for replay prevention).
  5. `CeleYou Connect` receives pending authorized commands via authenticated outbound channel (HTTPS long-poll / SSE stream with automatic reconnect + future WebSocket upgrade compatible with single-instance Node), verifies signature, expiry, and `expectedUrl` host allowlist (`isCeleYouProductionGuestUrl`), executes the adapter operation, and posts attested results (`POST /api/celeyou/connect-agent/commands/{id}/result`) back to the server.

### ADR-004: Admin Routing — `/admin/celeyou/production` Unified with `/admin/celecard`
- **Decision:** Build the Production Hub at `/admin/celeyou/production` (with clean sub-routes or module views for Command Center, Workstation, Orders, Queue, Batch, Registry, Personalization, Print, QC, Inventory, Suppliers, Workstations, Devices, Packaging, Dispatch, Returns, Warranty, Replacements, Analytics, Audit, Settings).
- Cross-link from `/admin/celecard` ("Open Production Hub") and `/admin/celecard/[id]` ("Open in NFC Workstation / Production Registry"), and update `AdminSidebar` under a dedicated **CeleYou** section so administrators never encounter duplicate workflows.

### ADR-005: Transactional Production & Reconciliation Workflow
Physical NFC writes cannot participate in a SQLite transaction. Therefore:
1. **Reserve Job (`CLAIMED` lease with `leaseExpiresAt`)** -> prevents two operators/workstations claiming the same job.
2. **Pre-flight Inspection:** Read current tag (UID, technology, memory bytes, lock state, existing NDEF).
3. **Create Durable `EncodingOperation` (`AUTHORIZING` -> `AUTHORIZED` -> `DISPATCHED` -> `IN_PROGRESS`)** before touching hardware.
4. **Write NDEF URI (`https://www.celeventic.com/n/{publicToken}`)** -> **Read Back** -> **Exact Byte/URL Comparison** -> **Destination Check**.
5. **Commit Outcomes:** Persist `EncodingVerification`, link `PhysicalCard` + `SmartCardNfcDevice`, transition state machine (`VERIFIED`).
6. **Crash/Disconnect Reconciliation (`WRITE_OUTCOME_UNKNOWN` / `RECONCILIATION_REQUIRED`):** Any interrupted write marks the operation `RECONCILIATION_REQUIRED`. Automatic retries are **blocked** until the operator performs a non-destructive readback inspection of the physical tag to determine whether the expected `publicToken` URL landed on the chip.

---

## 3. Production State Machine Architecture

To avoid ambiguous combined enums (Section 15), CeleYou Production Hub separates three orthogonal state machines:

1. **Production Job Manufacturing Status (`ProductionJobStatus`):**
   `QUEUED` -> `CLAIMED` -> `ARTWORK_PENDING` -> `ARTWORK_APPROVED` -> `AWAITING_ENCODING` -> `ENCODING` -> `ENCODED` -> `AWAITING_VERIFICATION` -> `VERIFIED` -> `AWAITING_QUALITY_CONTROL` -> `QUALITY_APPROVED` -> `PACKAGED` -> `DISPATCHED` -> `DELIVERED` -> `COMPLETED`  
   With controlled failure/exception paths: `FAILED` (retryable after inspection), `RECONCILIATION_REQUIRED`, `QUARANTINED`, `CANCELLED`.
2. **Physical Card Lifecycle Status (`PhysicalCardLifecycleStatus`):**
   `IN_STOCK` -> `RESERVED` -> `ASSIGNED` -> `PRODUCED` -> `ACTIVE` -> `SUSPENDED` / `LOST` / `STOLEN` / `DEFECTIVE` / `REPLACED` / `RETIRED`.
3. **Encoding / Verification Status (`EncodingStatus` / `VerificationStatus`):**
   - Encoding: `NOT_STARTED` -> `PENDING_COMMAND` -> `WRITING` -> `WRITTEN_UNVERIFIED` -> `FAILED` -> `WRITE_OUTCOME_UNKNOWN` -> `VERIFIED`
   - Verification: `UNVERIFIED` -> `AUTO_VERIFIED` | `OPERATOR_ATTESTED` | `VERIFICATION_FAILED`

Every transition passes through a strict backend transition validator (`canTransitionJobStatus`, `canTransitionCardLifecycle`) and writes an immutable `ProductionAuditEvent`.

---

## 4. Module Boundaries

- `src/lib/celeyou-production/` — Pure TypeScript domain logic (zero DB imports, fully unit-testable):
  - `types.ts`, `errors.ts` (all 28 standardized error codes + recovery guidance)
  - `state-machine.ts` (manufacturing, card lifecycle, encoding & verification transitions)
  - `ndef.ts` (NFC Forum Type 2/4 NDEF URI builder, prefix compression table RFC/NFC Forum URI RTD, TLV framing, parser, capacity calculator, readback exact comparator)
  - `hardware.ts` (`INfcAdapter` interface, capability taxonomy `SUPPORTED|UNSUPPORTED|UNAVAILABLE|UNKNOWN`, compatibility statuses, unknown device triage)
  - `protocol.ts` (workstation pairing, signed command envelope, replay protection, version negotiation)
  - `print.ts` (ID-1 `85.60 x 53.98 mm` coordinate geometry, bleed/safe-margin math, supplier profiles)
  - `permissions.ts` (`production.*` granular RBAC mapping & operational role presets)
- `src/services/celeyou-production/` — Server Prisma services & transactional workflows.
- `src/app/api/admin/celeyou/production/**` — Authenticated admin API routes (paginated, Zod-validated, RBAC-enforced, audited).
- `src/app/api/celeyou/connect-agent/**` — Workstation pairing, heartbeat, command lease, and attested result APIs (workstation credential + signature verified).
- `src/app/admin/celeyou/production/**` — Next.js App Router pages and React manufacturing UI.
- `apps/celeyou-connect/` — Cross-platform desktop companion (`agent/` + `desktop/` Electron shell + adapters).
