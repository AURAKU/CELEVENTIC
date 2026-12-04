# CeleYou Production Hub — Security Model & Threat Model

**Scope:** Celeventic Web Admin, Production Hub APIs, `CeleYou Connect` Desktop Companion, Local USB/NFC Hardware, Public `/n/{publicToken}` Resolver, and Manufacturing Data Lifecycle.

---

## 1. Security Objectives
1. **Server-Authoritative Encoding:** No physical card may receive an official CeleYou destination without explicit server authorization, operator RBAC validation, and an active workstation binding.
2. **Least-Privilege Local Hardware Bridge:** Compromised web origins, unauthorized browsers, or unauthenticated local processes must never send raw APDUs or arbitrary USB writes to local readers.
3. **Immutable Physical Card Identity:** NFC chip UIDs are inventory/telemetry metadata only (`NFC_HARDWARE_UID_IS_NOT_AUTH = true`) and are never used for authentication or exclusivity.
4. **Minimal Public NFC Payload:** Tags store only the approved public HTTPS URL (`https://www.celeventic.com/n/{publicToken}`). No customer PII, emails, phones, passwords, payment secrets, or tokens are written to the chip.
5. **Lifecycle & Deletion Integrity:** Account deletion failures, suspensions, or card replacements must never corrupt usernames, break unrelated QR codes, or cascade-delete physical card registry/audit records.

---

## 2. Threat Model (STRIDE Analysis)

| Threat Category | Attack Vector / Failure Mode | Mitigation Controls |
|---|---|---|
| **Spoofing (Workstation / Operator)** | Attacker impersonates a paired workstation or hijacks another operator's session | One-time high-entropy pairing code (`10 min` TTL) exchanged for a workstation-bound credential (`256-bit` random secret stored hashed with SHA-256 on server, raw secret stored in OS Keychain / encrypted store); live NextAuth DB role verification (`requireAdminSession`) + `production.*` permission checks. |
| **Tampering (Command / NDEF Payload)** | Compromised browser, MITM, or malicious payload attempts to redirect NFC write to phishing URL (`https://evil.com`) or execute arbitrary APDUs | Server builds the exact `expectedUrl` via `celeYouNfcScanUrl(publicToken)` and signs an HMAC-SHA256 Command Grant (`commandId`, `workstationId`, `jobId`, `operation`, `expectedUrl`, `nonce`, `expiresAt`). `CeleYou Connect` rejects unsigned/expired commands, validates `isCeleYouProductionGuestUrl(expectedUrl)`, and **never exposes raw APDU execution APIs**. |
| **Replay Attacks** | Intercepted valid NFC write command replayed to overwrite multiple blank tags with the same token or reuse an old command | Single-use `commandId` + cryptographic `nonce` + short `expiresAt` (default `120s`); server enforces atomic claim (`status: AUTHORIZED -> DISPATCHED -> COMPLETED`), rejecting duplicate submissions; workstation enforces card-removal interlock between batch jobs. |
| **Localhost CSRF / Malicious Website Access** | Untrusted website in the operator's browser sends `fetch("http://127.0.0.1:xxxx/write")` to hijack `CeleYou Connect` | **No unauthenticated local HTTP/WS server** is exposed by `CeleYou Connect`. All command delivery uses outbound authenticated TLS connections initiated by `CeleYou Connect` to Celeventic. |
| **Privilege Escalation / IDOR** | Low-privilege user or non-inspector approves QC, locks NTAG permanently, or reassigns cards across customers | Every endpoint validates `session.user.role`, granular `Permission` (`production.nfc.lock`, `production.quality.approve`, `production.card.reassign`), and explicit elevated confirmation + audit reason (>= 8 chars) for irreversible actions (`lock`, `revoke`, `reassign`). |
| **Information Disclosure** | Diagnostic exports or audit logs leak workstation secrets, pairing tokens, or private PII; stale caches serve revoked/stolen cards | Diagnostic exporter redacts all tokens, authorization headers, secret keys, and full contact details. `/n/{publicToken}` enforces `Cache-Control: no-store, no-cache, must-revalidate, private` so `LOST`/`STOLEN`/`REPLACED`/`DISABLED` cards take effect immediately. |
| **Repudiation (Manufacturing & Audit)** | Operator denies overwriting, locking, or approving defective card | Append-only `ProductionAuditEvent` log capturing `operatorUserId`, `workstationId`, `deviceId`, `physicalCardId`, `jobId`, `operation`, `previousState`, `nextState`, `authResult`, `verificationResult`, `errorCode`, `adapterVersion`, `correlationId`, `timestamp`. |
| **Denial of Service / Race Conditions** | Concurrent operators claim same job/card; unbounded table loads crash browser/SQLite | Atomic job leases (`claimedByWorkstationId`, `leaseExpiresAt`), unique constraints on `publicToken`/`serialNumber`, mandatory bounded pagination (`<= 100`), rate limiting on pairing/agent endpoints, and single-writer SQLite `busy_timeout`. |

---

## 3. Granular Permission Matrix (`production.*`)

- `production.view` — Read Production Command Center, Queue, Orders, Registry
- `production.manage` — General production settings, priority, operational controls
- `production.orders.create` / `production.orders.assign` — Create & assign orders
- `production.batch.manage` — Create, CSV-import, pause, resume, dispatch batches
- `production.nfc.read` — Read/inspect tags via workstation or manual view
- `production.nfc.write` — Authorize NDEF URI writes
- `production.nfc.rewrite` — Re-encode previously written/assigned tags (requires reason)
- `production.nfc.format` — Format/initialize blank/unformatted tags (requires confirmation)
- `production.nfc.lock` — **Irreversible** permanent tag lock (Super Admin / Technical Admin / elevated confirmation required)
- `production.nfc.verify` — Submit verification & manual attestation evidence
- `production.card.register` — Register physical card records
- `production.card.reassign` — Transfer physical card to another digital card/owner (elevated reason)
- `production.card.revoke` / `production.card.replace` — Mark lost/stolen/retired and issue replacements
- `production.print.manage` — Artwork profiles, QR verification, print jobs/exports
- `production.quality.approve` — Pass/fail/quarantine QC inspections
- `production.inventory.manage` — SKUs, suppliers, POs, lots, stock movements & adjustments
- `production.dispatch.manage` — Packaging, shipping, returns, warranty claims
- `production.workstation.manage` — Pair, authorize, revoke workstations
- `production.hardware.manage` — Manage compatibility registry & hardware adapters
- `production.audit.view` — View & export production audit logs & diagnostics
- `production.analytics.view` — View throughput, yield, cost & margin reports

Operational presets (`ProductionManager`, `NfcOperator`, `PrintOperator`, `QualityInspector`, `InventoryManager`, `DispatchOfficer`, `TechnicalAdmin`, `Auditor`, `SuperAdmin`) are assignable via `ProductionRoleAssignment` for admin-panel users; `SUPER_ADMIN` retains full access while `ADMIN` receives operational grants bounded by role policy and explicit `production.nfc.lock` safeguards.

---

## 4. Cryptography & Token Standards
- **Physical Card `publicToken`:** >= 128 bits CSPRNG (`randomBytes(16).toString("base64url")`), checked against `RESERVED_CELEYOU_SHARE_TOKENS`.
- **Workstation Pairing Code:** Short-lived 12-character Crockford/hex or base32 token hashed with SHA-256 on server; single-use.
- **Workstation Credential:** 256-bit CSPRNG secret (`randomBytes(32).toString("base64url")`) stored hashed (`SHA-256`) in `ProductionWorkstation.credentialHash`.
- **Command Grant Signature:** HMAC-SHA256 keyed by `CELEYOU_COMMAND_SIGNING_SECRET` (with fallback derived safely from `NEXTAUTH_SECRET` in dev only; distinct secret recommended in production) signing canonical JSON payload + `nonce` + `expiresAt`.
- **URL Validation:** Only `https://` URLs matching `isCeleYouProductionGuestUrl` on approved Celeventic domains are signable and writable.

---

## 5. CeleYou Connect desktop — Phase 9 security review (2026-12-04)

Reviewed `desktop/src/{main,preload}.ts`, `renderer/{index.html,renderer.js}` and the agent. Findings are recorded as found.

| # | Finding | Severity | Resolution |
|---|---|---|---|
| 1 | Renderer built device rows with `innerHTML` from **unescaped USB descriptor strings** (manufacturer, model, serial, driver text): a malicious USB device could inject markup into the privileged window | High | All interpolations escaped (`esc()`); verified live over CDP with hostile strings (0 injected elements, no script execution) |
| 2 | No Content-Security-Policy | Medium | `default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'`; verified live (inline handler injection does not run) |
| 3 | Unpackaged builds shared the generic `Electron` data directory (and keychain entry) with every other Electron app | Medium | Dedicated name/data directory `CeleYou Connect`, `appId com.celeventic.celeyou.connect`; vault encrypted with `safeStorage`, file mode `0600`. Legacy dev vault migration is best-effort (not decryptable under the new identity → re-pair once; the old file is left untouched) |
| 4 | Live server URL hard-coded as the form default; plain HTTP to any host was possible | Medium | Default comes from the main process: installed builds → production HTTPS; development builds → `http://localhost:3000`. The **agent** enforces the policy on every pair (`server-url.ts`): HTTPS only, loopback HTTP only when `!app.isPackaged`, no embedded credentials / query / hash. Verified: `http://example.com` refused in the real window |
| 5 | IPC handlers did not validate payloads or sender | Medium | `ipcMain.handle` wrapper accepts only the bundled `index.html` frame; pairing payload shape/length/charset validated |
| 6 | No navigation/popup/permission restrictions; no single-instance lock | Medium | `setWindowOpenHandler → deny`, `will-navigate`/`will-redirect`/`will-attach-webview` prevented, all permission requests/checks denied, `webviewTag:false`; single-instance lock (two agents would race). Verified: `window.open` → blocked, `location.href` change → stays on the app |
| 7 | `before-quit` stopped polling but never released the PC/SC context | Low | `agent.dispose()` closes adapter handles (also fixed a test-process hang) |

Already in place and re-verified: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, `webSecurity: true`; the renderer sees only
`getStatus/getConfig/discover/pair/unpair/exportDiagnostics/onStatusChange` (no `require`/`process`/`Buffer`); no production secrets in the package
(803-entry `app.asar` scan); credentials and pairing codes are redacted from diagnostics.

**Residual / release-blocking (documented, not hidden):**
- **Resolved in Phase 9.1:** Electron 35.7.5 (out of support, 45 advisories) was upgraded to **43.9.1** (0 Electron advisories). Historical note: it was not changed in the original checkpoint (uncontrolled major upgrade was prohibited);
  a controlled upgrade is shown feasible in `RELEASE_ENGINEERING.md` §3. **Do not distribute** until done.
- Windows/Linux not tested; no code signing/notarization (procedure only); `--remote-debugging-port` is accepted by Electron if an operator passes it
  (used for acceptance automation) — installed builds are launched by the OS without it.
- `style-src 'unsafe-inline'` remains because the status badges use inline `style` attributes; scripts are strictly `'self'`.

## 6. Hardware capability enforcement (defence in depth)

See `CONNECT_SETUP_AND_OPERATIONS.md` §1. Principle: a command is only ever as authorized as the reader's *current, live* capability report, checked
at the route, the command service, dispatch and the agent. Verification states cannot be forged from the API: `AUTO_VERIFIED` is reachable
only through an agent-reported readback; reconciliation and manual attestation always record `OPERATOR_ATTESTED`.
