# CeleYou Production Hub — Acceptance Criteria & Release Gates

This document defines non-negotiable acceptance criteria for every phase, mandatory failure scenario (Section 30), and final production deployment (Section 33 & 35).

---

## 1. Release Gate Rules
- **Honest Verification Policy:** No feature is marked `COMPLETE — VERIFIED` without reproducible command output or physical test records.
- **Hardware-in-the-Loop (HIL) Policy:** Physical NFC reader/tag tests must be executed against real hardware (`ACR122U`, `ACR1252U`, `NTAG213/215/216`, iPhone, Android). Because no physical USB NFC reader is connected to this development environment, all physical HIL checks are transparently marked `BLOCKED` (never substituted with simulator output).
- **Desktop Code Signing Policy:** Electron desktop packaging configuration (`apps/celeyou-connect/desktop/electron-builder.yml`) explicitly leaves macOS Developer ID notarization and Windows Authenticode signing disabled/unverified until valid code-signing certificates are provisioned (`BLOCKED`).
- **No Production Touch Without Approval:** No migrations or restarts against `prisma/production.db` or Hostinger VPS without explicit administrator sign-off.

---

## 2. Automated Verification Summary (Phases 0–8)
- `src/lib/celeyou-production/__tests__/*.test.ts` + `src/services/celeyou-production/__tests__/*.test.ts` + `apps/celeyou-connect/agent/src/__tests__/*.test.ts`: **48 / 48 passing across 13 suites**
- `apps/celeyou-connect/agent`: `tsc --noEmit` **PASS (exit 0)**
- `npm run test:auth` (21/21), `npm run test:integrity` (85/85), CeleYou suites (364/365; the single failure is the pre-existing `main` `profile-audit.test.ts:126` regex check on untouched `og-image.tsx`)
- `npm run migrations:validate:sqlite`: **PASS**

---

## 3. Mandatory Failure Scenarios Matrix (Section 30 — Verified Automated Coverage)

| # | Failure Scenario | Expected Safe Behavior | Verified Automated Test Coverage | HIL Status |
|---|---|---|---|---|
| 1 | USB reader disconnected during encoding | Transitions to `RECONCILIATION_REQUIRED` (`DEVICE_DISCONNECTED`); no false verification | `agent-adapters.test.ts` | `BLOCKED` (Physical USB unplug) |
| 2 | Physical card removed during encoding | Aborts (`CARD_REMOVED` / `WRITE_OUTCOME_UNKNOWN`); forces inspection before retry | `agent-adapters.test.ts` | `BLOCKED` (Physical card pull) |
| 3 | Unsupported RFID reader connected | Classified as `UNSUPPORTED` (`125 kHz`); write disabled | `phase5-hardware.integration.test.ts`, `seed-defaults.service.ts` | `BLOCKED` (Physical device) |
| 4 | Read-only reader connected | Classified as `READ_ONLY`; write returns `DEVICE_READ_ONLY` | `phase5-hardware.integration.test.ts` | `BLOCKED` (Physical device) |
| 5 | Incorrect physical card presented | Pre-write/verify detects mismatch (`CARD_CONTENT_CONFLICT` / `CARD_UNSUPPORTED`) | `ndef.test.ts`, `agent-adapters.test.ts` | `BLOCKED` |
| 6 | Previously assigned card presented | Duplicate UID/content check traps `CARD_ALREADY_ASSIGNED` | `phase2-workstation.integration.test.ts` | `BLOCKED` |
| 7 | Locked card presented | Read-only/lock flag detected (`CARD_LOCKED`); write blocked | `ndef.test.ts`, `agent-adapters.test.ts` | `BLOCKED` |
| 8 | Card memory insufficient | Byte capacity checked against actual detected capacity (`CARD_MEMORY_INSUFFICIENT`) | `ndef.test.ts`, `agent-adapters.test.ts` | `BLOCKED` |
| 9 | NFC write succeeds, DB commit fails | Remains `RECONCILIATION_REQUIRED`; readback reconciles DB without re-writing | `phase2-workstation.integration.test.ts`, `phase3-workstation.integration.test.ts` | `BLOCKED` |
| 10 | DB job reservation succeeds, NFC write fails | Job fails cleanly; card stays `UNVERIFIED`, never `PRODUCED` | `phase8-analytics-and-failure-matrix.integration.test.ts` | `BLOCKED` |
| 11 | Network disconnects after authorization | Command times out safely / enters `RECONCILIATION_REQUIRED` | `phase8-analytics-and-failure-matrix.integration.test.ts` | `COMPLETE (Protocol)` |
| 12 | Desktop app crashes during encoding | Lease expires or enters `RECONCILIATION_REQUIRED`; inspection required | `phase8-analytics-and-failure-matrix.integration.test.ts` | `COMPLETE (Protocol)` |
| 13 | Two admins attempt same production job | Atomic conditional claim rejects second admin (`PRODUCTION_JOB_CONFLICT`) | `phase6-manufacturing.integration.test.ts` | `COMPLETE — VERIFIED` |
| 14 | Two workstations attempt same card assignment | Atomic DB check & unique constraints prevent dual claim | `phase2-workstation.integration.test.ts`, `phase6-manufacturing.integration.test.ts` | `COMPLETE — VERIFIED` |
| 15 | Customer changes username after production | `/n/{publicToken}` resolves via `SmartCardNfcDevice -> DigitalBusinessCard` | `phase1-lifecycle.integration.test.ts` | `COMPLETE — VERIFIED` |
| 16 | Customer renews subscription | Physical card & `/n/{publicToken}` immediately resume active resolution | `phase1-lifecycle.integration.test.ts` | `COMPLETE — VERIFIED` |
| 17 | Customer changes digital card design | Physical NFC & QR destinations remain unchanged | `phase1-lifecycle.integration.test.ts` | `COMPLETE — VERIFIED` |
| 18 | Physical card reported stolen | `/n/{publicToken}` immediately blocks access (`no-store`); digital card stays intact | `phase1-lifecycle.integration.test.ts`, `phase7-fulfillment.integration.test.ts` | `COMPLETE — VERIFIED` |
| 19 | Physical card replaced | New token generated; old token permanently `REPLACED` & non-reusable | `phase1-lifecycle.integration.test.ts`, `phase7-fulfillment.integration.test.ts` | `COMPLETE — VERIFIED` |
| 20 | Account deletion fails due to dependent records | Transaction rolls back completely; username, QR, NFC, ownership untouched | `phase1-lifecycle.integration.test.ts` | `COMPLETE — VERIFIED` |
| 21 | Production server restarts | Journal operations recover cleanly via `reconcileEncodingOperation` | `phase8-analytics-and-failure-matrix.integration.test.ts` | `COMPLETE — VERIFIED` |
| 22 | Workstation authorization revoked | Active session & command execution rejected (`WORKSTATION_UNAUTHORIZED`) | `phase3-workstation.integration.test.ts` | `COMPLETE — VERIFIED` |
| 23 | Operator permissions change during production | Server re-reads DB permissions dynamically per request | `phase1-lifecycle.integration.test.ts` | `COMPLETE — VERIFIED` |
| 24 | Malformed or malicious NFC destination submitted | Rejected by `assertApprovedProductionNfcUrl` & signed envelope validation | `foundation.test.ts`, `ndef.test.ts`, `phase8-analytics-and-failure-matrix.integration.test.ts` | `COMPLETE — VERIFIED` |
| 25 | Existing QR code points to wrong customer | Print/QC rejects silent QR mismatch (`CARD_CONTENT_CONFLICT`) | `phase8-analytics-and-failure-matrix.integration.test.ts` | `COMPLETE — VERIFIED` |
| 26 | Unknown hardware exposes undocumented capabilities | Unknown capabilities classified `UNKNOWN`; blind writes blocked | `phase5-hardware.integration.test.ts` | `COMPLETE — VERIFIED` |
| 27 | Operator tries advancing batch without card removal | Card-removal interlock blocks next job (`PRODUCTION_JOB_CONFLICT`) | `phase6-manufacturing.integration.test.ts` | `COMPLETE — VERIFIED` |

---

## 4. Remaining Production Deployment Gates (Manual Admin Approval Required)
1. Attach compatible physical USB NFC reader (`ACR122U` or `ACR1252U`) and execute live end-to-end card write + iPhone + Android tap verification, then promote reader compatibility profile from `UNTESTED` to `VERIFIED` with exact `testedAdapterVersion`.
2. Provision Apple Developer ID & Windows Authenticode certificates and run signed `CeleYou Connect` installers.
3. Take verified backup of production SQLite DB (`prisma/production.db`), approve & apply `20261203180000_celeyou_production_hub`, and deploy application behind feature flags.
