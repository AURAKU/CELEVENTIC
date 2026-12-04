# CeleYou Hardware Compatibility Registry — Phase 9 Audit

Audit date: 2026-12-04. Scope: `HardwareCompatibility`, `HardwareDevice`, the agent's adapter classification, and the
backend enforcement gate. Principle: **detection ≠ compatibility ≠ verified support**, and no claim of universal compatibility.

## 1. Two separate sources of truth (by design)

| Source | What it says | Trusted for enforcement? |
|---|---|---|
| **Registry** (`production_hardware_compatibility`) | Curated, evidence-based knowledge about reader *models* (candidate / verified / limited) | **No** — informational and admin-curated |
| **Live device report** (`production_hardware_devices.capabilitiesJson`, from the agent heartbeat) | What *this attached reader* can do right now, as detected by the agent | **Yes** — via the backend gate |

Enforcement never trusts a registry row's `canWrite`/`canLock`. It trusts only the live per-device report, and treats
anything other than the exact string `"SUPPORTED"` (including `UNKNOWN`, `UNAVAILABLE`, missing, malformed) as **not supported**.

## 2. Enforcement (default-deny) — `src/lib/celeyou-production/device-gate.ts`

Called by `POST /api/admin/celeyou/production/workstations/commands` before any command is queued.

| Condition | Result |
|---|---|
| Workstation not `ACTIVE`, or heartbeat older than 90 s | `WORKSTATION_OFFLINE` (blocks stale "ready to write") |
| No device selected / not found / belongs to another workstation | `DEVICE_NOT_FOUND` |
| Device not connected | `DEVICE_DISCONNECTED` |
| Status `SDK_REQUIRED` / `DRIVER_REQUIRED` / `UNSUPPORTED` / `INCOMPATIBLE` | All card operations blocked (`SDK_REQUIRED` / `DRIVER_REQUIRED` / `DEVICE_UNSUPPORTED`) |
| Status `READ_ONLY` | READ and VERIFY allowed (if capability supported); WRITE/REWRITE/FORMAT/LOCK blocked (`DEVICE_READ_ONLY`) |
| WRITE/REWRITE | requires `writeNdef` **and** `verifyNdef` = `SUPPORTED` (no write without independent read-back) |
| FORMAT / LOCK | require `formatCard` / `lockCard` = `SUPPORTED`; LOCK additionally needs the `LOCK_PERMANENTLY` confirmation phrase |
| DISCOVER / RESET | Not card-touching → not gated |

Covered by 10 tests in `src/lib/celeyou-production/__tests__/device-gate.test.ts` (all passing). The UI mirrors the gate
(`readerSupportsWrite`) but is not the enforcement point.

## 3. Display honesty

- A reader is shown **connected only while its workstation is heartbeating** (`staleConnection` flag otherwise). Previously
  a stopped app left rows `isConnected=1` indefinitely. Regression test: `phase9-device-staleness.integration.test.ts`.
- Devices page lists connected readers first; historic rows sit in a collapsed "Previously seen / disconnected" list.
- Verification states are rendered by one helper (`verification-display.ts`): `AUTO_VERIFIED`, `OPERATOR_ATTESTED`,
  `VERIFICATION_PENDING` (stored `UNVERIFIED`), `VERIFICATION_FAILED` — visibly distinct.

## 4. Current registry contents (dev DB seed)

| Model | VID:PID | Status | Evidence |
|---|---|---|---|
| Nuvoton/generic RFID Reader/Copier | `0416:8020` | SDK_REQUIRED | **Physically enumerated** (this phase) |
| ACS ACR122U | `072f:2200` | UNTESTED | none — candidate |
| ACS ACR1252U | `072f:223b` | UNTESTED | none — candidate |
| ACS ACR1552U | `072f:?` | UNTESTED | none — candidate (**added Phase 9**; PID recorded at first enumeration, not guessed) |
| Identiv uTrust 3700 F | `04e6:5816` | UNTESTED | none |
| HID OMNIKEY 5022 / 5427 CK | `076b:5022` | UNTESTED | none |
| Generic 13.56 MHz keyboard wedge | — | READ_ONLY | class-level |
| Generic 125 kHz LF reader | — | UNSUPPORTED | frequency mismatch (class-level) |

Zero rows are `VERIFIED`.

## 5. Gaps found (not all fixed — listed honestly)

| # | Gap | Severity | Status |
|---|---|---|---|
| 1 | `VERIFIED` guard only requires a free-text `testedAdapterVersion`; no structured evidence (OS, reader firmware, chip models, operation list, operator, date, linked acceptance record) | High (a row could be marked VERIFIED with a typed string) | **Open — design below** |
| 2 | No first-class field for "SDK/protocol document required" or SDK version/status | Medium | Open — design below |
| 3 | Per-OS support lives in `osSupportJson` as free strings (`macos-arm64` …); no per-OS *status* (a reader can be VERIFIED on Windows and UNTESTED on macOS) | Medium | Open — design below |
| 4 | Candidate seed rows declare `canLock: true` while `UNTESTED` (e.g. ACR1252U) | Low (not used for enforcement, but could mislead) | Open — recommend `false` until a lock test is recorded. New ACR1552U row is seeded with `canLock:false`. |
| 5 | ACR1552U absent | Low | **Fixed** (Phase 9) |
| 6 | Registry could not tell "detected" from "supported" in one place | Medium | **Mitigated**: per-device status + gate; registry statuses unchanged |
| 7 | 0416:8020 `osSupportJson` says `["windows-x64"]` (vendor SDK platform), unverified | Low | Documented; treat as claim, not evidence |

## 6. Proposed extension (additive; NOT migrated)

Add a table rather than overloading JSON columns, so the registry stays extensible and every "supported" claim is traceable:

```
production_hardware_acceptance_records
  id, compatibilityId → production_hardware_compatibility.id
  osPlatform, osVersion, osArch
  readerFirmware, driverVersion, adapterVersion, electronVersion
  chipModel (NTAG213/215/216 …), cardLot
  operations JSON: { discover, readUid, readNdef, writeNdef, verifyNdef, format, lock } each PASS|FAIL|NOT_RUN
  result: PASS | FAIL | PARTIAL
  operatorUserId, testedAt, evidenceRef (checklist id / log hash — never raw card data)
```

Rules: a registry row may be set to `VERIFIED` only if ≥1 `PASS` record exists for each OS the row claims; `lastVerifiedAt`
derives from the newest record; `sdkRequirement` / `sdkStatus` fields added to the row. This is an **additive** SQLite migration to be
prepared in a later phase, after physical acceptance has produced real records to store. It is intentionally not executed now.

## 7. Compatibility claims policy

- Never state or imply universal compatibility. Allowed phrasing: "verified on {OS} with {reader} + {chip}" with a record id.
- Status vocabulary is fixed: `VERIFIED · PARTIALLY_SUPPORTED · READ_ONLY · DRIVER_REQUIRED · SDK_REQUIRED · UNTESTED · UNSUPPORTED · INCOMPATIBLE`.
- `UNSUPPORTED` is reserved for physical impossibility (e.g. 125 kHz tag for NDEF/phone). An undocumented protocol is `SDK_REQUIRED`, never "permanently unsupported".
