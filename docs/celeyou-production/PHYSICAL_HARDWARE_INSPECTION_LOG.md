# CeleYou Physical Hardware Inspection Evidence Log (Restricted Acceptance Record)

**Classification:** Administrator-Supplied Physical Hardware Evidence  
**Scope:** Physical Product Classification, Chip Authenticity & Capability Acceptance  
**Security Rule:** UIDs and customer destination URLs recorded below are restricted acceptance evidence ONLY and MUST NEVER be hardcoded into application source code (`src/`).

---

## Inspection Record #2 — Standard Passive NFC Business Card (`CELEYOU_STANDARD`)

- **Date Recorded:** 2026-12-04
- **Inspector:** Platform Administrator (Physical Receipt & Smartphone NFC Inspection)
- **Product Category Classification:** `CELEYOU_STANDARD` (Passive NFC Business Card — distinct from previously inspected tracking-enabled `CELEYOU_FIND` variant)
- **Powered Tracking Capabilities:** **NONE** — No Bluetooth, GPS, UWB, Apple Find My, Google Find Hub, battery, audible alert, or wireless charging hardware present.

### Reported Physical Inspection Telemetry

| Property | Administrator-Reported Value |
| --- | --- |
| Reported chipset | NXP NTAG213 |
| Frequency | 13.56 MHz |
| Protocol | ISO 14443-3A |
| NFC technology | Type A |
| UID | `04:B6:1F:95:22:41:89` |
| ATQA | `0x0044` |
| SAK | `0x00` |
| Physical memory | 180 bytes |
| NDEF capacity | 137 bytes |
| Used NDEF memory | 35 bytes |
| Writable | Yes |
| Password protection | No |
| NFC counter | Inactive |
| NFC Forum tag type | NFC Forum Type 2 |
| NDEF record type | Well Known URI record |
| URI identifier prefix | `0x02` (`https://www.`) |
| Current destination | `https://www.celeventic.com/u/owuraku-afari` |
| Originality signature | `INVALID` (as reported by scanning application) |

### Independent 10-Dimension Verification Assessment

| Verification Dimension | Status | Evidence Basis |
| --- | --- | --- |
| 1. Chip identification | `UNVERIFIED` | Reported as NXP NTAG213 by scanning app; pending supplier lot verification & PC/SC verification |
| 2. Manufacturer originality signature | `INVALID_SIGNATURE` | Reported `INVALID` by scanning application — **blocks commercial release under a genuine NXP specification pending secondary inspection** |
| 3. NFC readability | `VERIFIED` | Physical smartphone NFC tap read UID, ATQA, SAK, and NDEF URI cleanly |
| 4. NDEF compatibility | `VERIFIED` | NFC Forum Type 2, Well Known URI record (`0x02` prefix), 137 B NDEF capacity |
| 5. NFC writability | `UNVERIFIED` | Reported `Writable: Yes` / unlocked; physical write test not yet executed on this customer card (must not be rewritten) |
| 6. Automatic write/readback verification | `UNVERIFIED` | Awaiting ACS ACR1252U (`072f:223b`) PC/SC desktop reader acceptance on non-customer blank stock |
| 7. QR verification | `PENDING` | Printed QR verification tracked separately per production unit |
| 8. Smartphone compatibility | `VERIFIED` | Read on physical smartphone NFC scanner |
| 9. Tracking-network certification | `UNSUPPORTED` | Passive NTAG213 hardware — no powered tracking radio |
| 10. Hardware QC approval | `PENDING` | Requires secondary inspection regarding `INVALID_SIGNATURE` before approving batch/supplier for commercial release as genuine NXP |

### Backward Compatibility & Direct-Profile URL Governance

- **Do Not Rewrite:** This physical card currently points directly to `https://www.celeventic.com/u/owuraku-afari`. It MUST NOT be automatically rewritten without explicit administrator and cardholder approval.
- **Preserved Compatibility:** Existing direct-profile URLs (`/u/{username}` and `/card/{slug}`), QR codes, NFC destinations, customer accounts, and physical-card registrations remain fully functional.
- **Architectural Limitation (Documented):** Direct-profile NFC URLs (`/u/{username}`) resolve directly to a user's public profile and **cannot provide independent physical-card revocation or physical-card recovery identification** (because the tap carries no per-device physical token). Future production cards should encode permanent per-device tokens (`/n/{token}`) so individual physical cards can be revoked, placed in Lost Mode, or replaced independently without disrupting the customer's digital profile.
