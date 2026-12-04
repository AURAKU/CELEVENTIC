# CeleYou Connect — Physical Hardware Acceptance Checklist (reusable)

Use this once per **(reader model × OS × chip type)** before that combination may be marked `VERIFIED`.
Copy this file's checklist into an acceptance record; do not edit the template. A step that was not physically performed is
recorded as `NOT RUN` — never inferred, never "assumed pass".

**Safety rules (always):**
- Use a **spare/blank** NFC card. Never an existing customer's or already-issued card.
- **Never lock** a chip (no `LOCK_PERMANENTLY`) during acceptance unless a separate, explicit sign-off exists for sacrificial cards.
- Pair only against a **development or staging** server. Never the live Celeventic server. Never production credentials or `production.db`.
- Do not enable the simulator in a real acceptance run.
- Record results without raw card UIDs/NDEF payloads in anything committed.

Header: Date ____ Operator ____ Reader (model/VID:PID/serial last 4) ____ Firmware ____ OS+version+arch ____
Driver/SDK version ____ CeleYou Connect (desktop/agent version, Electron/ABI) ____ Chip ____ (NTAG213/215/216/other)

## A. Environment
| # | Check | Result |
|---|---|---|
| A1 | Connect shows desktop + agent version and Electron/ABI; Hub Workstations page shows the same | |
| A2 | Server URL is dev/staging (not production) | |
| A3 | Workstation paired; Hub shows **Workstation online**, heartbeat < 30 s | |
| A4 | Simulator disabled/absent | |

## B. Detection and hot-plug
| # | Check | Result |
|---|---|---|
| B1 | Reader connected → appears in Connect and Hub **Connected Workstation Hardware** within one heartbeat (≤ ~15 s) | |
| B2 | Record VID:PID, serial, interface, classification shown (matches expectation) | |
| B3 | Unplug reader → Connect shows no reader; Hub shows it under *Previously seen*, **not** connected; write controls disabled | |
| B4 | Replug → same single device record returns (no duplicate row for same transport id) | |
| B5 | Unplug/replug 3× → still exactly one device row for the transport | |
| B6 | Unplug while a job is open → job shows blocked/stalled, no silent success, no stale "ready to write" | |
| B7 | Quit Connect for > 90 s → workstation shows offline; readers not shown as live | |
| B8 | Restart Connect → reconnects without re-pairing (vault intact) | |

## C. Read (existing/blank spare card only)
| # | Check | Result |
|---|---|---|
| C1 | Place spare card → UID read, chip type and capacity identified | |
| C2 | Read NDEF from a blank card → reported empty (not an error) | |
| C3 | Remove card mid-operation → clear error, no crash, no partial success recorded | |

## D. Write + verify (requires explicit administrator approval before running)
| # | Check | Result |
|---|---|---|
| D1 | Assign a physical card in Hub; permanent NFC URL shown; NDEF byte count fits chip capacity | |
| D2 | **Write & Verify** is enabled only because reader reports write+verify `SUPPORTED` | |
| D3 | Write URI → independent read-back matches exactly → state **AUTO_VERIFIED** | |
| D4 | Phone tap opens the destination (Android + iPhone) | |
| D5 | Power/removal during write → card recoverable, job marked failed/reconcile (never AUTO_VERIFIED) | |
| D6 | Re-write same card with same URL → idempotent, no duplicate registry record | |
| D7 | Write to wrong/foreign card is refused (existing content protection) | |
| D8 | Format / lock **not performed** (record NOT RUN) | |

## E. Failure injection
| # | Check | Result |
|---|---|---|
| E1 | Reader unplugged between Write click and execution → `DEVICE_DISCONNECTED`, nothing written | |
| E2 | Server stopped → Connect shows backoff, resumes automatically when server returns | |
| E3 | Tampered/unsigned command rejected; replayed command rejected | |
| E4 | Revoke workstation in Hub → agent loses access; further commands refused | |

## F. Evidence
Attach: Hub screenshots (Devices, Workstation console), redacted diagnostics export, timestamps from the hot-plug log. Mark overall:
`PASS` / `PARTIAL (list passed operations)` / `FAIL` / `NOT RUN`. Only `PASS` for the exact reader×OS×chip may support a `VERIFIED` registry status.

---

## Manual smartphone fallback (no automatic reader, or reader not write-capable)

Used when no reader is `SUPPORTED` for writing. The operator encodes the card with a phone (NFC Tools / Android Web NFC),
then records the result in the Hub. The Hub **never** upgrades a manual result to machine-verified.

| State | Stored as | Meaning | Who can set |
|---|---|---|---|
| `AUTO_VERIFIED` | `AUTO_VERIFIED` | Reader wrote and independently read back; URL matched | Hardware path only |
| `OPERATOR_ATTESTED` | `OPERATOR_ATTESTED` | A person attests they tapped the physical card and it opened the right URL; requires the attestation checkbox | Operator (audited) |
| `VERIFICATION_PENDING` | `UNVERIFIED` | Card assigned, no verification recorded yet | default |
| `VERIFICATION_FAILED` | `VERIFICATION_FAILED` | Verification attempted and mismatched | system / operator |

Flow: Assign New Card → copy the permanent `/n/{token}` URL → write it on the phone → tap to confirm it opens → **Manual Fallback**
→ tick attestation → *Save Attested Verification*. Browser status (Phase 9 run): the form renders, the submit button stays
disabled until the attestation is ticked, and Write/Read buttons stay disabled for an `SDK_REQUIRED` reader. **No attestation was
submitted** and no physical card was encoded in Phase 9.

Because attestation is weaker evidence than read-back, analytics and registry keep the two counts separate and the registry badge
text shows the exact label.
