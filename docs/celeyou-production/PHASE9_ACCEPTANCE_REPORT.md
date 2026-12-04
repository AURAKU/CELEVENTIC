# Phase 9 — Hardware Compatibility, Acceptance & Release Engineering: Engineering Report

Date: 2026-12-04 · Branch `feature/celeyou-production-hub` · Dev workstation: macOS (Darwin, arm64), Node 24.21.0, Electron 35.7.5 (ABI 133)

Scope guardrails honoured: `main` untouched · `prisma/production.db` does not exist here and was never accessed · no production credentials ·
dev workstation paired only to `http://localhost:3000` (isolated dev DB) · nothing deployed or pushed · no simulator in the acceptance flow ·
no physical NFC card encoded, formatted or locked · no output/feature reports sent to the proprietary reader.

Classification legend: **COMPLETE — VERIFIED** (executed and evidenced) · **IMPLEMENTED — TESTING PENDING** (built and tested in software, needs physical/other-environment proof) ·
**PARTIALLY IMPLEMENTED** · **BLOCKED** · **NOT STARTED**.

## Summary table

| # | Requirement | Classification | Evidence / note |
|---|---|---|---|
| 1 | Runtime reconciliation (versions, ABI, native modules) | **COMPLETE — VERIFIED** | Desktop 1.0.0 / Agent 1.0.0 / Electron 35.7.5 / ABI 133 now reported in every heartbeat and shown on the Workstations page. Fixed: desktop previously reported Electron's version as the app version. Four native modules load under Node 24 from a clean `npm ci`. |
| 2 | Hot-plug acceptance | **PARTIALLY IMPLEMENTED** (core path VERIFIED) | One physical unplug/replug captured by the independent observer on 2026-12-04 (see "Hot-plug evidence"): removal, reconnection, inventory sync, heartbeat continuity and no-duplicate verified. **Not yet exercised:** active production job during disconnect, live dashboard repaint at the moment of change, repeat 3× cycle, workstation-offline (quit Connect) case. |
| 3 | Passive investigation of `0416:8020` | **PARTIALLY IMPLEMENTED** | Passive Interrupt-IN observer built (no output/feature reports, no interpretation); idle dry run (5 s) = 0 unsolicited reports. Baseline / card-present / removal runs await the admin with a spare card. |
| 4 | Compatibility registry audit | **PARTIALLY IMPLEMENTED** | Audit + gap list + additive schema design written (`HARDWARE_REGISTRY_AUDIT.md`); ACR1552U candidate added. Evidence-record table **designed, not migrated**. |
| 5 | Diagnostics center | **COMPLETE — VERIFIED** (for current scope) | Hub export route + UI button; live export scanned: no credential/hash/session-token patterns; includes devices, recent commands, audit events, classification and diagnostics. Connect-side export also clean. |
| 6 | Full Production Hub browser acceptance | **PARTIALLY IMPLEMENTED** | All 14 pages: HTTP 200, 0 console errors, 0 page errors, 0 failed API calls. Defects found and fixed (below). Deep write-flows (batch creation, print, QC pass/fail, dispatch) are covered by service integration tests, not driven end-to-end in the browser this phase. |
| 7 | Manual smartphone NFC fallback | **IMPLEMENTED — TESTING PENDING** | Form + attestation gate verified in browser (submit disabled until attested; Write/Read disabled). Four states rendered distinctly via one helper + tests. **No attestation was submitted** (would modify a card record without a physical card). |
| 8 | PC/SC readiness docs + reusable checklist | **COMPLETE — VERIFIED** (documents) / **BLOCKED** (hardware) | `PCSC_READER_READINESS.md`, `HARDWARE_ACCEPTANCE_CHECKLIST.md`. No ACR122U/1252U/1552U exists locally → none marked verified. |
| 9 | NFC/QR destination integrity | **PARTIALLY IMPLEMENTED** | Existing tests cover username/design/renewal (permanent `/n/{token}`), stolen→replacement, failed deletion, redirect safety, unverified-dispatch block. **Gaps (no resolver-level tests yet):** admin suspension/deactivation, subscription expiry, ownership transfer. |
| 10 | Failure & security acceptance | **PARTIALLY IMPLEMENTED** | New default-deny gate (10 tests); existing tests: tampered/expired signed commands, permission denial, secret redaction, simulator blocked in production. Not yet exercised physically: disconnect-mid-write, card removal, Windows. |
| 11 | Dependency / lockfile / reproducibility | **COMPLETE — VERIFIED** (macOS arm64) | Lockfiles un-ignored and tracked; stale agent lock regenerated; clean-room `npm ci` OK; unsigned packaged `.app` built (arm64 `pcsclite.node` unpacked). **Open:** Electron advisory (needs major upgrade), Windows/Linux packaging, signing (procedure only). |
| 12 | Production SQLite migration preparation | **COMPLETE — VERIFIED** (preparation only) | `PRODUCTION_SQLITE_MIGRATION_PREPARATION.md`; additive-only; rehearsed on a temp copy of `dev.db`; **not executed on production**. |
| 13 | Final verification | **COMPLETE — VERIFIED** | See "Final gate results". |
| 14 | Phase 9 checkpoint commit | **COMPLETE** | Software checkpoint only — see commit message; physical acceptance remains open. |

## Defects found and fixed this phase

| Area | Defect | Fix |
|---|---|---|
| Security | Server-side hardware check was a **deny-list** (`writeNdef === "UNSUPPORTED"` only): an `UNKNOWN`/missing capability, a stale workstation or an SDK-required reader could still be sent a write | Replaced with **default-deny gate** `device-gate.ts` (+10 tests); also rejects offline/stale workstations |
| Truthfulness | A reader stayed "CONNECTED" in the Hub indefinitely if the app stopped heartbeating (observed during a real ~12 min outage) | Connected = flag **and** workstation online; `staleConnection` exposed; regression test |
| Pagination | Eight Hub clients read non-existent `totalPages` → "Page 1/undefined", and pagination controls **never rendered** on Orders, QC, Inventory, Warranty, Print, Dispatch, Devices, Workstations | Use API's `pages`; contract test prevents recurrence |
| UX | Action bar buttons clipped in the narrow third panel ("Assign New Co…") | Single column below `2xl`, wrapping labels; verified 0 clipped at 1440 and 1920 px |
| Verification honesty | Failed verification looked identical to "pending" in the registry; workstation badge keyed on `FAILED` (value is `VERIFICATION_FAILED`); analytics merged auto-verified with human-attested | One display helper; four distinct states; analytics split into auto-verified / operator-attested / failed |
| Release | Agent lockfile out of sync (`npm ci` failed); lockfiles hidden by two ignore rules; asar did not unpack native modules; `file:` symlink dependency could not be packaged; path-with-spaces breaks `node-gyp` | Fixed or documented in `RELEASE_ENGINEERING.md` |
| Agent | Network calls had no timeout (a hung server would freeze the loop) | 15 s abort timeouts + test (earlier in phase) |
| Registry | ACR1552U missing | Added as `UNTESTED` (no guessed product ID) |

## Final gate results (2026-12-04)

| Gate | Result |
|---|---|
| `npm run typecheck` | Pass |
| ESLint on all changed TS/TSX | Clean |
| Hub tests (lib + services, isolated temp DBs) | 60 / 60 pass |
| Agent tests | 7 / 7 pass |
| `npm run migrations:validate:sqlite` | OK (37 files) |
| `npm run migrations:test:sqlite` | Pass (production-copy step skipped — no copy supplied) |
| `next build` | Exit 0 (pre-existing unused-import warnings in unrelated files) |
| Browser sweep | 14 / 14 pages OK |
| Clean-room `npm ci` + native load (agent) | Pass |
| `npm audit --omit=dev` (agent, desktop) | 0 / 0 |

Not run / not passing: full-repository ESLint (only changed files linted), Windows/Linux builds, any physical write or readback test.

## Hot-plug evidence (observer log, UTC, 2026-12-04)

The observer is read-only and compares three independent sources: macOS USB enumeration (`ioreg`), the Hub database device flag, and workstation heartbeat age.
I did not personally witness the physical action; the macOS bus reading is the independent proof that the device left and returned.

| Time (UTC) | Source | Event |
|---|---|---|
| 11:00:35 | snapshot | USB present, Hub connected, heartbeat age 0 s |
| 11:00:43 | USB bus | `0416:8020` **ABSENT** |
| 11:00:44 | Hub DB | device `isConnected=0` (**+1 s**) |
| 11:00:46 | USB bus | `0416:8020` **PRESENT** (re-enumerated, ~3 s gap) |
| 11:00:47 | Hub DB | same device row `isConnected=1` (**+1 s**), `hid://0416:8020:HF5259855F`, `SDK_REQUIRED` retained |
| 11:00:56 → 11:01:26 | snapshots | heartbeat age 0–2 s throughout; `totalRows=6`, `duplicateKeys=0` |

| Requirement | Result |
|---|---|
| Removal detection | **Verified** (≈1 s) |
| Connection detection / reconnection recovery | **Verified** (≈1 s; same row reused, classification kept) |
| Reader inventory sync | **Verified** (DB flag followed the bus both ways) |
| Heartbeat continuity (workstation vs reader connectivity distinct) | **Verified** — workstation stayed online while the reader flag flipped |
| Duplicate prevention | **Verified** — 1 row for this workstation's transport; `duplicateKeys=0` before/after |
| Stale ready-to-write | **Verified in software** (gate + staleness tests); not observed live because Write is already disabled for this reader |
| Active production job during disconnect | **Not exercised** (no open job at the time) |
| Live dashboard repaint | **Not captured** (state verified via DB/API; no browser was open at that moment) |

Two `USB_BUS … UNKNOWN` lines (12:39:29, 13:06:07) are observer `ioreg` query failures; the device was `PRESENT` in the next reading and the Hub flag did not change. They are not device events.

## Evidence about the attached reader (`0416:8020`)

Enumerated by macOS as `AppleUserUSBHostHIDDevice` (HID, interface 0, serial `HF5259855F`), no CCID interface (0 PC/SC readers), no serial port.
Classified **`SDK_REQUIRED`**; read/write/verify/format/lock reported `UNSUPPORTED` and blocked at agent **and** backend. Idle passive observation (5 s): 0 unsolicited input reports.
This is *not* a "permanently unsupported" verdict — the protocol is undocumented, and a vendor SDK/protocol document would allow re-evaluation. No bytes from this device are treated as card IDs or NDEF.

## Administrator actions required

1. **Hot-plug repeat (optional, ≈5 min):** one cycle is already recorded. To complete section B of the checklist: unplug/replug 2 more times, and once do it while a job is open in the Hub (Assign New Card), then once quit CeleYou Connect for >90 s and reopen it. The observer is running.
2. **Passive HID run** (≈3 min, spare NFC card, no write): baseline with no card → present card for ~20 s → remove for ~20 s.
3. **Purchase a CCID PC/SC reader** (ACS ACR1252U first, ACR1552U alternative) — the only route to automatic, verified NDEF writing. Until then: manual smartphone fallback (`OPERATOR_ATTESTED`).
4. After a PC/SC reader arrives: run the checklist sections A–C, then **explicitly approve** section D (write on a spare NTAG213; no lock).
5. Decide on the **Electron upgrade** (high-severity advisory, major version → re-verification of native modules) and provide **signing credentials** (Apple Developer ID, Windows Authenticode) when a distributable build is wanted.
6. Approve (or not) the production SQLite migration; it must be executed on the production host per `PRODUCTION_SQLITE_MIGRATION_PREPARATION.md`.
7. Optionally restart the unrelated Studio-3 QA dev server on `:3002` — it was stopped accidentally by a broad `pkill` during this phase (not used by this workstream).

## Honest limits

- No physical NFC write/readback has been performed by anyone in this phase.
- `VERIFIED` hardware count remains **0**.
- Windows behaviour is untested.
- Passing tests demonstrate software behaviour against simulated/isolated data, not hardware correctness.
