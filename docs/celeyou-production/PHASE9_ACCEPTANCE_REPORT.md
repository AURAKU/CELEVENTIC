# Phase 9 — Hardware Compatibility, Hardening & Local Acceptance: Engineering Report

Date: 2026-12-04 · Branch `feature/celeyou-production-hub` · Baseline `458a4b94` · Dev workstation: macOS (Darwin, arm64), Node 24.21.0 (ABI 137), Electron 35.7.5 (ABI 133)

Scope guardrails honoured: `main` untouched · `prisma/production.db` does not exist here and was never accessed · no production credentials · the dev workstation was paired
only to `http://localhost:3000` (isolated dev DB) · nothing deployed, merged or pushed · no simulator in the acceptance flow · **no physical NFC card was encoded, formatted or locked** ·
no output/feature reports were sent to the proprietary reader · no schema migration was added.

Evidence classes used below: **AUTOMATED** (test suites, isolated temp DBs) · **LIVE-SOFTWARE** (real dev server / real Electron window driven by Playwright, no hardware effect) ·
**PHYSICAL** (a human did something to real hardware; observed by an independent observer) · **SIMULATED** (none used as acceptance evidence).

Classification legend: **COMPLETE — VERIFIED** · **IMPLEMENTED — TESTING PENDING** · **PARTIALLY IMPLEMENTED** · **BLOCKED** · **NOT STARTED**.

## Summary table

| # | Requirement | Classification | Evidence / note |
|---|---|---|---|
| 1 | Diff review (unintended changes, duplication, secrets, artifacts, impact) | **COMPLETE — VERIFIED** | Full diff scanned for credentials/tokens/keys/production-DB references: none added. No db files tracked. `agent/dist` (generated) untracked. Two real defects found in review and fixed (reconcile forgery, dispatch re-gate — below). |
| 2 | Dependency reproducibility | **COMPLETE — VERIFIED** (macOS arm64) | Lockfiles tracked and consistent; exact pins for Electron/electron-builder/native modules; `engines`; clean-room `npm ci` OK for both packages. No lockfile exclusion remains in `.gitignore` or `.git/info/exclude`. |
| 3 | Deterministic native ABI strategy | **COMPLETE — VERIFIED** (macOS arm64) | Separate trees per runtime; `verify:native` (tripwire fails before rebuild, passes after; agent tree unaffected); packaged `.app` verified (Mach-O arm64, ABI 133); actionable `[CATEGORY]` diagnostics. Windows/Linux **not tested**. |
| 4 | Desktop identity & security review | **COMPLETE — VERIFIED** (software) / **BLOCKED** (Electron 35.7.5 out of support) | 7 findings fixed and verified live in the real Electron window (`SECURITY_MODEL.md` §5). Electron upgrade is **release-blocking for distribution**; feasibility measured (43.9.1 and 45.6.1 rebuild and load all natives), not applied by design. |
| 5 | USB hot-plug acceptance | **PARTIALLY IMPLEMENTED** (PHYSICAL, core path verified) | Removal and re-plug captured at 11:00 UTC; second removal at 13:35:59 UTC captured and the Hub's disconnected state verified (below). A short 7 s glitch at 13:24 was **not** reflected in the Hub. Second reconnect, 3× repeat, open-job and Connect-offline cases not yet exercised. |
| 6 | `0416:8020` classification | **COMPLETE — VERIFIED** (software) | **SDK_REQUIRED — NFC capabilities unverified**; no RF/chip/write capability inferred; live capabilities `UNKNOWN` (not "unsupported"); chip/OS claims removed from seed and agent; seven-rung evidence ladder documented. Passive card observation **not run** (needs the administrator + spare card). |
| 7 | Manual fallback | **IMPLEMENTED — TESTING PENDING** | UI renders the approved destination and the attestation form (button disabled until attested); server compares the pasted URL and refuses mismatches; four states distinct. **No attestation was submitted** and no physical encoding happened. |
| 8 | Server-side capability enforcement at every layer | **COMPLETE — VERIFIED** (AUTOMATED + LIVE-SOFTWARE) | See "Capability enforcement" below. 2 gaps fixed. |
| 9 | Full regression | See "Gate results" | Counts below. |
| 10 | Documentation | **COMPLETE — VERIFIED** (documents) | New `CONNECT_SETUP_AND_OPERATIONS.md`; updated release engineering, security model, registry audit, compatibility ledger. Untested hardware is never described as verified. |
| 11 | Checkpoint commit | See final report | Software gates only; no push/merge/deploy. |
| — | Physical NFC write/readback, smartphone compatibility | **NOT STARTED** (not authorized) | `VERIFIED` hardware count remains **0**. |
| — | Windows / Linux | **NOT STARTED** | untested |
| — | Code signing / notarization | **BLOCKED** | no credentials (procedure documented only) |
| — | Production SQLite migration | **IMPLEMENTED — TESTING PENDING** (prepared, **not executed**) | `PRODUCTION_SQLITE_MIGRATION_PREPARATION.md`; no schema change in this checkpoint. |

## Defects found and fixed this checkpoint

| Area | Defect | Fix |
|---|---|---|
| **Security (High)** | `POST …/workstation/reconcile` accepted a caller-asserted `verificationSource: "HARDWARE_READBACK"`, which produced **`AUTO_VERIFIED` with no hardware** (any holder of `production.nfc.verify`) | Reconciliation is always `OPERATOR_ATTESTED`; `AUTO_VERIFIED` is reachable only from an agent-reported readback. Existing test updated to assert this. |
| **Security (High)** | A queued command was dispatched even if its reader had since been unplugged/reclassified; the agent fell back to *the first reader* when the target transport was missing and never re-checked live capabilities | Gate re-run at dispatch (refused commands are `FAILED`, audited, never delivered); service-level gate; agent-side gate with strict transport binding. 13 + 13 new tests. |
| **Security (High)** | Desktop renderer injected unescaped USB descriptor strings via `innerHTML` | Escaped; CSP added; verified live. |
| Security (Medium) | No navigation/permission/IPC-sender restrictions, shared generic Electron data dir, live URL baked into the form, plain HTTP allowed to any host, no single-instance lock | Fixed; see `SECURITY_MODEL.md` §5. |
| Truthfulness | Workstation panel said **"Workstation not paired"** while still loading (false for a paired workstation) | "Checking workstation…" state; verified: 0 false statements in 17 samples during load. |
| Truthfulness | `0416:8020` was asserted to support specific chips/OS and labelled "Unsupported Reader" in the Hub | Unverified wording, empty claims, `UNKNOWN` capabilities, shared tested helper. |
| Reliability | `PcscNfcAdapter` never closed its PC/SC context; a standalone agent (and the agent test run, where `pcsclite` loads) never exited | `dispose()` + `CeleYouConnectAgent.dispose()`; `before-quit` releases handles; test hang reproduced and fixed in a clean tree. |
| Release | Agent `dist` was tracked; deps unpinned; no ABI tripwire | Untracked + `prepare`; exact pins; `verify:native`. |
| (earlier this phase) | Deny-list gate, stale "connected" readers, pagination field mismatch (8 clients), clipped action bar, verification-state honesty, lockfile ignores, asar unpack, symlinked dependency | Fixed and recorded in earlier commits. |

## Capability enforcement (item 8)

| Layer | Evidence |
|---|---|
| Hub UI | Write/Read disabled while the reader is `SDK_REQUIRED` or disconnected (0 enabled write buttons, LIVE-SOFTWARE) — convenience only |
| API authorization + gate | **Live HTTP** against the dev server as an authenticated SUPER_ADMIN: READ, VERIFY, WRITE, REWRITE, FORMAT, LOCK (with and without the confirmation phrase), a request carrying a forged `capabilities` body, no reader, unknown workstation → all refused (`424 SDK_REQUIRED`, `403 PERMISSION_DENIED`, `404 DEVICE_NOT_FOUND`, `503 WORKSTATION_OFFLINE`); an unauthenticated POST → `403`. With the reader physically unplugged: `503 DEVICE_DISCONNECTED` for WRITE and READ. **Command rows created: 0; encoding operations created: 0** (dev DB). |
| Command service | `phase9-capability-enforcement.integration.test.ts` (13): refuses on SDK_REQUIRED (READ/VERIFY/WRITE/FORMAT/LOCK), no reader, another workstation's reader, lock-unsupported reader, stale heartbeat; refusals create no rows; positive controls. AUTOMATED |
| Dispatch | Same suite: a READ queued while SUPPORTED is **not** delivered after the reader is reclassified `SDK_REQUIRED` or disconnected; it is `FAILED`, audited, and the next legitimate command is still delivered. AUTOMATED |
| Agent | `capability-enforcement.test.ts` (13): SDK_REQUIRED refuses READ/VERIFY/WRITE/REWRITE/FORMAT/LOCK before touching the adapter; a stale `SUPPORTED` claim does not override live `READ_ONLY`; `UNKNOWN` = deny; **no fallback** to another reader; no transport binding → refused; positive control reaches the adapter. AUTOMATED |
| Adapter | HID / native-USB / manufacturer-SDK adapters return `DEVICE_READ_ONLY` / throw `SDK_REQUIRED` for write/format/lock regardless of caller. AUTOMATED |

Stale capability data cannot authorize an unsafe operation: only the exact string `"SUPPORTED"` passes, and it is re-read at dispatch and by the agent.

## Hot-plug evidence (observer log, UTC, 2026-12-04; PHYSICAL)

The observer (`/tmp`, not committed) compares macOS USB enumeration (`ioreg`), the Hub database device flag and workstation heartbeat age. A person performed the physical actions;
I did not personally witness them — the independent macOS bus reading is the proof that the device left and returned.

| Time (UTC) | Source | Event |
|---|---|---|
| 11:00:43 | USB bus | `0416:8020` **ABSENT** |
| 11:00:44 | Hub DB | `isConnected=0` (+1 s) |
| 11:00:46 | USB bus | **PRESENT** (≈3 s gap) |
| 11:00:47 | Hub DB | same row `isConnected=1` (+1 s); transport id and `SDK_REQUIRED` retained |
| 13:24:06 → 13:24:13 | USB bus | ABSENT → PRESENT (7 s). **No Hub DB change was logged** (heartbeat ages were 8–18 s: the dev server was compiling pages). **Limitation: a sub-~10 s glitch under load was not surfaced; cause not established.** |
| 13:35:59 | USB bus | `0416:8020` **ABSENT** (still absent at the time of writing) |
| 13:36:01 | Hub DB | `isConnected=0` (+2 s); heartbeat age 1 s |
| 13:39 | Hub UI / API | Devices page: "Connected Workstation Hardware (0)", reader under "Previously seen / disconnected", classification label shown; Workstation page: "No reader connected — WS-MAC-01 is online"; WRITE/READ via API → `503 DEVICE_DISCONNECTED`; 0 command rows |

| Checklist item | Result |
|---|---|
| 1 Initial state | Verified (present, connected, heartbeat 0–2 s) |
| 2 Removal | Verified (physical, two events) |
| 3 Removal detected by Hub | Verified (+1–2 s); one short glitch missed (above) |
| 4 Heartbeat continuity | Verified — workstation stayed online while the reader flag flipped |
| 5 Hub shows disconnected | Verified (live UI) |
| 6 Encoding disabled | Verified (UI + API) |
| 7 Reconnect | Verified once (11:00:46); second reconnect **pending** (reader currently unplugged) |
| 8 Rediscovery | Verified once (same row reused) |
| 9 SDK_REQUIRED retained | Verified |
| 10 No duplicate rows | Verified — one row per workstation for this transport; `duplicateKeys=0` before/after |
| 11 No stale ready-to-write | Verified (never ready; also covered by staleness + gate tests) |
| Not exercised | Open job during disconnect; live dashboard repaint at the moment of change; 3× repeat; quitting Connect > 90 s |

## `0416:8020` — what is and is not known

**SDK_REQUIRED — NFC capabilities unverified.** Rung 1 (OS detection) and rung 2 (HID transport; no CCID interface) are established; rungs 3–7 (documented protocol, NFC technology, read, write,
physical read-back) are **unverified**. Nothing in the repository now infers chip support, RF technology or OS support from the VID:PID or marketing text. This is not a permanent verdict.
A passive Interrupt-IN observation with a spare card (`agent/tools/passive-hid-observe.cjs`; no output/feature reports; no interpretation of bytes) is ready but **has not been run**
(it requires the administrator and a spare card).

## Desktop security and Electron

Seven findings fixed and verified in the real Electron window (CSP active, hostile USB strings inert, popups/navigation blocked, HTTP to a remote host refused, `require/process/Buffer` absent
in the renderer, vault in the dedicated `CeleYou Connect` data directory). Electron **35.7.5 is out of support (supported: 43/44/45) with 45 advisories (12 high)**; the upgrade was deliberately **not**
performed. A throwaway-copy trial showed 43.9.1 and 45.6.1 both rebuild and load all four native modules. **Release-blocking for distribution; not blocking local development acceptance.**
Details: `SECURITY_MODEL.md` §5, `RELEASE_ENGINEERING.md` §3.

## Gate results (2026-12-04)

| Gate | Result | Class |
|---|---|---|
| `npm run typecheck` | Pass | AUTOMATED |
| ESLint, 12 changed Hub TS/TSX files | Clean (agent/desktop have no ESLint config; both `tsc` clean) | AUTOMATED |
| Hub tests (lib + services; isolated temp SQLite DBs) | **76 / 76** pass (18 suites) — was 60; +3 classification, +13 enforcement | AUTOMATED |
| Agent tests | **31 / 31** pass — was 18 at the start of this checkpoint (7 originally) | AUTOMATED |
| `migrations:validate:sqlite` | OK (37 files) | AUTOMATED |
| `migrations:test:sqlite` | Pass (clean baseline + `migrate deploy`; partial-failure recovery). Production-copy step skipped — no copy supplied | AUTOMATED |
| Clean-room `npm ci`, agent build/tests, `rebuild:native`, `verify:native`, unsigned package, `verify:native --packaged` | All pass (details in `RELEASE_ENGINEERING.md` §4) | AUTOMATED |
| `npm audit` | agent **0**; desktop `--omit=dev` **0**; desktop all: 9 (electron/extract-zip/tar/electron-builder family; see §3) | AUTOMATED |
| Browser sweep, 14 Hub pages (API-authenticated session) | 14 / 14: no error boundary, **0** console errors, **0** failed API calls | LIVE-SOFTWARE |
| Real Electron window checks (CDP) | CSP, XSS, nav/popup, HTTP refusal, bridge surface, pairing — all pass | LIVE-SOFTWARE |
| `next build` (isolated dev DB) | **Exit 0** — compiled in 92 s, 654 routes; 91 pre-existing lint warnings in unrelated files, **none** in Production Hub files. Two earlier attempts failed for **environment** reasons, not code: JS heap OOM in the type-check worker (needs `NODE_OPTIONS=--max-old-space-size=5120` on this 8 GB machine) and then `ENOSPC` (data volume was at 119 MiB free; ~5 GB of my own temp directories and the partial `.next` were deleted). `.next` removed afterwards | AUTOMATED |

Not run / not passing: full-repository ESLint (changed files only), Windows/Linux builds, any physical write or readback test, passive card observation, smartphone tap tests.

## Administrator actions required

1. **Re-plug the reader** (it was removed at 13:35:59 UTC) to complete the second reconnect record; optionally 2 more cycles, one with an open job and one with Connect quit for > 90 s.
2. **Passive HID run** (≈3 min, spare NFC card, no write) — only if you want rung-3 evidence; reply "ready".
3. **Authorize or decline Phase 9 physical NFC encoding acceptance.** Nothing physical has been written. A verified PC/SC CCID writer (ACS ACR1252U first) is the realistic route to automatic, verified encoding.
4. Schedule the **Electron upgrade** (own task, then re-acceptance) and provide **signing credentials** before any distribution.
5. Approve (or not) the production SQLite migration; it must be run on the production host per `PRODUCTION_SQLITE_MIGRATION_PREPARATION.md`.
6. Optionally restart the unrelated Studio-3 QA dev server on `:3002` (stopped accidentally by a broad `pkill` earlier in this phase).

## Honest limits

- No physical NFC write/readback has been performed by anyone; smartphone compatibility is unverified.
- `VERIFIED` hardware count remains **0**; Windows and Linux are untested.
- Passing tests demonstrate software behaviour against isolated data, not hardware correctness.
- The hot-plug evidence covers one reader on macOS; one short USB glitch was not reflected in the Hub.
- `next build` needs ~3 GB of free disk and a raised Node heap on this machine; the development workstation's data volume is 97 % full.
- The legacy dev vault could not be migrated to the new app identity; the dev workstation was re-paired once (a fresh single-use code against the local dev DB).
