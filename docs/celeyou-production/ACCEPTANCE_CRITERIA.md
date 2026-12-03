# CeleYou Production Hub — Acceptance Criteria & Release Gates

This document defines non-negotiable acceptance criteria for every phase, mandatory failure scenario (Section 30), and final production deployment (Section 33 & 35).

---

## 1. Release Gate Rules
- **Honest Verification Policy:** No feature is marked `COMPLETE — VERIFIED` without reproducible command output or physical test records.
- **Hardware-in-the-Loop (HIL) Policy:** Physical NFC reader/tag tests must be executed against real hardware (`ACR122U`, `ACR1252U`, `NTAG213/215/216`, iPhone, Android). When hardware is unavailable, tests must be reported as `BLOCKED` or `NOT RUN` — never substituted with simulator results.
- **No Production Touch Without Approval:** No migrations or restarts against `prisma/production.db` or Hostinger VPS without explicit administrator sign-off.

---

## 2. Automated Verification Baseline (Phase 0)
- `npm run migrations:validate:sqlite`: **PASS** (scanned 38 migration files; no SQLite incompatibilities).
- `npm run test:celeyou`: **Baseline recorded** — all suites pass except pre-existing failure in `src/lib/digital-business-card/__tests__/profile-audit.test.ts:126` (`og-image.tsx` `fit: "cover"` vs `fit: "contain"`).

---

## 3. Mandatory Failure Scenarios Matrix (Section 30)

Every scenario below must have an automated integration/unit/security test (and HIL test where hardware applies) before Phase 8 sign-off:

| # | Failure Scenario | Expected Safe Behavior | Verification Target |
|---|---|---|---|
| 1 | USB reader disconnected during encoding | Operation transitions to `RECONCILIATION_REQUIRED` (`DEVICE_DISCONNECTED` / `WRITE_OUTCOME_UNKNOWN`); no false verification | Phase 3–4 + HIL |
| 2 | Physical card removed during encoding | Operation aborts cleanly (`CARD_REMOVED` / `WRITE_OUTCOME_UNKNOWN`); requires card inspection before retry | Phase 4 + HIL |
| 3 | Unsupported RFID reader connected | Classified as `UNSUPPORTED` or `UNTESTED`; write disabled; no undocumented commands sent | Phase 3 & 5 |
| 4 | Read-only reader connected | Classified as `READ_ONLY`; read/UID allowed if supported; write disabled | Phase 3 & 5 |
| 5 | Incorrect physical card presented | Pre-write or verification detects mismatch (`CARD_CONTENT_CONFLICT` / `CARD_UNSUPPORTED`); job not completed | Phase 4 |
| 6 | Previously assigned card presented | Pre-write read detects existing CeleYou token or assigned status (`CARD_ALREADY_ASSIGNED`); blocks accidental overwrite | Phase 2 & 4 |
| 7 | Locked card presented | Read-only/lock flag detected (`CARD_LOCKED`); write blocked cleanly | Phase 2 & 4 |
| 8 | Card memory insufficient | Pre-write capacity check compares encoded NDEF bytes against detected capacity (`CARD_MEMORY_INSUFFICIENT`) | Phase 2 |
| 9 | NFC write succeeds, DB commit fails | Operation stays in durable journal (`WRITE_OUTCOME_UNKNOWN` / `RECONCILIATION_REQUIRED`); readback reconciles DB without re-writing | Phase 2 & 4 |
| 10 | DB job reservation succeeds, NFC write fails | Job released or marked `FAILED`; no `PhysicalCard` marked `VERIFIED` or `ACTIVE` | Phase 2 & 4 |
| 11 | Network disconnects after authorization | Desktop finishes or safely times out local step, queues attested result locally, reconciles on reconnect without replay | Phase 3–4 |
| 12 | Desktop app crashes during encoding | Stale lease expires or operation enters `RECONCILIATION_REQUIRED`; restart forces tag inspection before retry | Phase 3–4 |
| 13 | Two admins attempt same production job | Atomic lease/claim rejects second admin (`PRODUCTION_JOB_CONFLICT` / HTTP 409) | Phase 1 & 6 |
| 14 | Two workstations attempt same card assignment | DB unique/lease constraint prevents dual claim (`PRODUCTION_JOB_CONFLICT`) | Phase 1 & 6 |
| 15 | Customer changes username after production | `/n/{publicToken}` resolves via `SmartCardNfcDevice -> DigitalBusinessCard.slug`, never username; card keeps working | Phase 1 |
| 16 | Customer renews subscription | Physical card & `/n/{publicToken}` immediately resolve live without re-encoding tag | Phase 1 |
| 17 | Customer changes digital card design | Physical NFC & QR destinations remain unchanged | Phase 1 |
| 18 | Physical card reported stolen | `PhysicalCard` + `SmartCardNfcDevice` updated; `/n/{publicToken}` with `no-store` immediately withholds profile; digital profile & QR stay intact | Phase 1 & 7 |
| 19 | Physical card replaced | New token generated; old token permanently `REPLACED` & non-reusable; digital card & subscription preserved | Phase 1 & 7 |
| 20 | Account deletion fails due to dependent records | Transaction rolls back completely; username, QR `/c/{token}`, NFC `/n/{token}`, and `PhysicalCard` ownership remain untouched | Phase 1 |
| 21 | Production server restarts | Expired workstation leases & pending journal operations recover cleanly on boot/reconnect | Phase 3–4 |
| 22 | Workstation authorization revoked | Active session & pending command execution immediately rejected (`WORKSTATION_UNAUTHORIZED`) | Phase 3 |
| 23 | Operator permissions change during production | Server re-reads DB permissions on every request; revoked operator cannot authorize or complete next step | Phase 1 & 3 |
| 24 | Malformed or malicious NFC destination submitted | Rejected by URL allowlist (`isCeleYouProductionGuestUrl`) & signed command verification (`DESTINATION_INVALID`) | Phase 1–3 |
| 25 | Existing QR code points to wrong customer | Print/QC QR decoder verification flags mismatch and blocks QC approval / dispatch | Phase 6 |
| 26 | Unknown hardware exposes undocumented capabilities | Unknown capabilities classified `UNKNOWN`; never executes undocumented write commands | Phase 3 & 5 |
| 27 | Operator tries advancing batch without card removal | Batch interlock blocks next job until card-removal event or explicit verified swap is confirmed | Phase 6 |

---

## 4. Final Production Acceptance Workflow (Section 35)
Production deployment requires:
1. All automated unit, integration, security, concurrency, regression, TypeScript, lint, and build checks passing.
2. Live hardware acceptance completed on actual connected USB NFC reader(s) and verified with real iPhone and Android physical taps.
3. Explicit administrator approval for database migration (`prisma migrate deploy` + backup verification) and PM2 deployment.
