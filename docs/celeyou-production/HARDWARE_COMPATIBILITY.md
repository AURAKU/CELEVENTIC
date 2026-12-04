# CeleYou Production Hub — Hardware Compatibility & Engineering Truth Ledger

**Important Engineering Principle:** No software can guarantee compatibility with every USB RFID/NFC device ever manufactured. Devices vary across frequencies (125 kHz vs 13.56 MHz), modes (keyboard-emulation HID vs read-only UID vs PC/SC APDU vs proprietary vendor protocols), and driver/SDK licensing. CeleYou Production Hub never fabricates hardware support or promises compatibility for untested hardware.

---

## 1. Adapter Architecture

| Adapter ID | Transport / API | Target Devices | Capability Truth Policy |
|---|---|---|---|
| `pcsc` (**Primary**) | Native OS PC/SC (`PCSC.framework` macOS, `WinSCard` Windows, `pcscd` Linux) | Standard CCID contactless smart card readers/writers (e.g., ACS ACR122U, ACR1252U, Identiv, HID OMNIKEY) | Enumerates readers, sends standard ISO/IEC 14443 / PC/SC APDUs (`FF CA` UID, `FF B0`/`FF D6` Type 2 NDEF read/write, Type 4 ISO-DEP). Marks unsupported commands honestly as `UNSUPPORTED`. |
| `usb-hid` | `hidapi` / `node-hid` | USB HID readers & writers | Explicitly separates **Keyboard-Emulation**, **Read-Only UID**, **Bidirectional HID**, and **HID Writers**. Keyboard-emulation readers cannot write NDEF and are marked `READ_ONLY`. |
| `usb-serial` | `serialport` | CDC/ACM / FTDI / CH340 serial NFC/RFID writers | Requires verified protocol driver definition; unknown serial devices are never sent undocumented write frames. |
| `native-usb` | `libusb` / `usb` | Direct bulk/interrupt USB vendor devices | Explicit VID/PID allowlist & driver notice (macOS codeless kext/entitlement, Windows WinUSB/Zadig). |
| `manufacturer-sdk` | Plugin interface (`ISdkAdapterPlugin`) | Proprietary vendor writers requiring `.dll`/`.dylib` SDKs | Versioned plugin contract; reports `SDK_REQUIRED` until vendor SDK binary + manifest are installed and verified. |
| `browser-web` | Web NFC (Android Chrome), WebUSB, WebHID, Web Serial | Mobile Chrome NDEF write; optional desktop browser experiments | Runtime feature detection only. Never treated as universal desktop solution. |
| `simulator` | In-memory deterministic virtual tag/reader | Dev & automated CI testing only | **Disabled when `NODE_ENV === "production"`**. Visibly labeled `SIMULATED`; never registers physical verified products. |

---

## 2. Compatibility Status Taxonomy
- `VERIFIED` — Tested end-to-end with physical hardware (discover, detect, read, write, readback verify, error paths) with recorded test evidence.
- `PARTIALLY_SUPPORTED` — Some operations verified (e.g., UID + Type 2 NTAG read/write work, Type 4 or locking untested).
- `READ_ONLY` — Hardware can read UID/NDEF or emulate keyboard input, cannot write NDEF.
- `DRIVER_REQUIRED` — Hardware detected via USB descriptors, OS driver/CCID/WinUSB required before adapter can communicate.
- `SDK_REQUIRED` — Proprietary manufacturer SDK required.
- `UNTESTED` — Known hardware family or candidate device present in registry, physical acceptance not yet executed.
- `UNSUPPORTED` — Incompatible frequency (e.g., 125 kHz EM4100/HID Prox) or non-NDEF hardware.
- `INCOMPATIBLE` — Known conflict or defective behavior preventing safe production use.

---

## 3. Initial Hardware Compatibility Matrix (Honest Current Status)

> **Notice (updated Phase 9, 2026-12-04):** **One** physical USB reader has been enumerated on the development workstation — a proprietary multi-frequency HID reader/copier (`0416:8020`, see the first matrix row). It is classified **`SDK_REQUIRED — NFC capabilities unverified`** and is **blocked for every card operation** at the UI, API, command service, dispatch, agent and adapter layers (see `CONNECT_SETUP_AND_OPERATIONS.md` §1). **No reader has been physically verified (`VERIFIED`) for NFC encoding yet**; every PC/SC candidate below remains `UNTESTED` until the physical acceptance checklist (`HARDWARE_ACCEPTANCE_CHECKLIST.md`) is completed and recorded. "Detected" never means "supported".

Adapters A (`pcsc`), B (`usb-hid`), C (`usb-serial`), D (`native-usb`), E (`manufacturer-sdk`), F (`browser-web`) and G (`simulator`, disabled in production) are implemented, unit/integration tested, and surfaced at `/admin/celeyou/production/devices`.

| Manufacturer | Model | Protocol / Adapter | Frequency | Status | Notes |
|---|---|---|---|---|---|
| Nuvoton / generic (reports as "RFID Reader") | `0416:8020` HID RFID reader (marketed as a multi-frequency reader/copier) | USB HID, vendor-defined reports (`usb-hid`); **no CCID / no PC/SC interface observed** | **Unverified** | **SDK_REQUIRED — NFC capabilities unverified** (physically enumerated) | The OS detects it (macOS `AppleUserUSBHostHIDDevice`; 0 PC/SC readers; no serial port). USB descriptors prove **only** OS detection and a HID transport: RF technology, supported chips, read, write and physical read-back are all **unverified**, and none is inferred from the VID:PID or marketing text. No documented protocol or SDK is available to CeleYou. This is **not** a permanent verdict. Passive observation only (no output/feature reports). Use a PC/SC reader or the manual fallback for NDEF production. |
| ACS | ACR122U | PC/SC (`pcsc`) | 13.56 MHz | **UNTESTED** (Candidate) | Standard CCID reader/writer; requires HIL verification with NTAG213/215/216 on macOS & Windows. |
| ACS | ACR1252U | PC/SC (`pcsc`) | 13.56 MHz | **UNTESTED** (Candidate) | NFC Forum certified PC/SC reader/writer; recommended first purchase. Not owned/tested. |
| ACS | ACR1552U | PC/SC (`pcsc`) | 13.56 MHz | **UNTESTED** (Candidate) | Recommended alternative; product ID to be recorded at first physical enumeration. Not owned/tested. |
| Identiv | uTrust 3700 F / 4701 F | PC/SC (`pcsc`) | 13.56 MHz | **UNTESTED** (Candidate) | Standard CCID/PC/SC contactless writer. |
| HID Global | OMNIKEY 5022 / 5427 CK | PC/SC (`pcsc`) | 13.56 MHz | **UNTESTED** (Candidate) | CCID contactless smart card reader; 5427 CK supports CCID + keyboard wedge modes. |
| Generic | USB 13.56 MHz Keyboard Wedge | USB HID (`usb-hid`) | 13.56 MHz | **READ_ONLY** | Outputs UID as keystrokes only; cannot write NDEF URLs. |
| Generic | 125 kHz EM4100 / TK4100 Reader | USB HID / Serial | **125 kHz** | **UNSUPPORTED** | Incompatible frequency; smartphones cannot read 125 kHz tags as NFC URLs. |
| Generic | Vendor-Specific Chinese USB NFC Writer | USB HID / Serial / SDK | 13.56 MHz | **SDK_REQUIRED / UNTESTED** | Requires exact USB VID:PID identification and protocol documentation before write support. |
| Android Smartphone | Chrome Web NFC (`NDEFReader`) | `browser-web` | 13.56 MHz | **UNTESTED** (HIL Pending) | Code supports Android Chrome detection; physical tag tap acceptance not yet recorded. |
| Apple iPhone | Safari / WebKit | `browser-web` | 13.56 MHz | **UNSUPPORTED** (Write via Web) | Safari does not expose Web NFC tag writing; supported only as manual companion app fallback & tap verification target. |

---

## 4. Confirmed Physical CeleYou Card Intelligence & NFC Tag Support Matrix

### 4.1 Confirmed Manufactured CeleYou Card Evidence (iPhone NFC Tools Inspection, 2026-12-04)

Real smartphone-derived physical hardware evidence was collected from a manufactured CeleYou card (non-destructive read only; card preserved unmodified):

| Parameter | Observed Physical Evidence |
|---|---|
| Manufacturer / Chip | **NXP Semiconductors — NTAG213** |
| RF Frequency & Standard | **13.56 MHz**, **ISO/IEC 14443-3A**, **NFC Type A**, **NFC Forum Type 2** |
| ATQA / SAK | `0x0044` / `0x00` |
| Physical Memory | **180 bytes** (45 pages × 4 bytes) — *never used as available NDEF capacity* |
| User Memory | **144 bytes** (pages 4–39) |
| Available NDEF Capacity | **137 bytes** (reported by NFC Tools) |
| Password Protection / NFC Counter | None / Inactive |
| Originality Signature | Reported valid by NFC Tools against NXP public key |
| Writable Status | Reported writable by NFC Tools |
| Existing NDEF Record | Active CeleYou `/u/{slug}` profile URI (29 bytes used) — preserved unmodified |

**Registry Classification for This Inspection:**
- Physical card technology: **VERIFIED** (`NTAG213` — proposed standard CeleYou physical card chip)
- Smartphone NFC reading: **VERIFIED**
- Existing NDEF URL reading: **VERIFIED**
- Writable status: **REPORTED BY NFC TOOLS**
- NXP originality signature: **REPORTED VALID**
- USB reader `0416:8020` NTAG213 compatibility: **UNVERIFIED** (`SDK_REQUIRED`)
- Automatic desktop encoding: **BLOCKED**
- Physical desktop readback: **BLOCKED**

> **Important:** Smartphone inspection is **not** CeleYou Connect automatic verification (`AUTO_VERIFIED`). Chip UIDs are never treated as secrets, authentication credentials, or definitive proof of card ownership. Existing `/u/` and `/c/` profile URLs remain supported alongside the permanent `/n/{token}` physical-card resolver.

### 4.2 NFC Tag & Chip Support Matrix

| Chip / Technology | NFC Forum Type | NDEF Support | Physical / User / Available NDEF Bytes | Support Policy |
|---|---|---|---|---|
| **NTAG213** *(Proposed CeleYou Standard)* | Type 2 (ISO 14443-3A, 13.56 MHz) | Yes | 180 B / 144 B / **137 B** | **Confirmed Standard** — fits `https://www.celeventic.com/n/{22-char-token}` (~33–44 bytes NDEF TLV) with >90 B headroom. |
| **NTAG215** | Type 2 (ISO 14443-3A, 13.56 MHz) | Yes | 540 B / 504 B / **492 B** | Extensible supported standard. |
| **NTAG216** | Type 2 (ISO 14443-3A, 13.56 MHz) | Yes | 924 B / 888 B / **868 B** | Extensible supported standard. |
| **MIFARE Ultralight / EV1** | Type 2 | Partial / Capacity-Dependent | 64 B / 48 B / **41 B** | Supported when available NDEF capacity ≥ payload size and CC bytes valid. |
| **ISO 14443-4 / DESFire / Type 4** | Type 4 | Yes (when NDEF app present) | Variable | Extensible via PC/SC ISO-DEP NDEF application (`D2760000850101`). |
| **MIFARE Classic 1K/4K** | Proprietary | Non-standard | 1024–4096 B / N/A | Treated separately; **do not assume universal iPhone/Android smartphone NDEF compatibility**. |
| **125 kHz LF Tags** | Non-NFC | **No** | N/A | Rejected as `CARD_UNSUPPORTED`. |

**Critical Capacity & Safety Rules:**
1. The encoding engine always validates actual **available NDEF capacity** (e.g. **137 B** on NTAG213), never total physical EEPROM memory (180 B).
2. Pre-write validation checks: available NDEF capacity, existing NDEF content, writable/formatted CC status, static/dynamic lock bits, `CFG0.AUTH0` password protection, destination URL length & valid NDEF URI encoding, exact physical readback, and card identity consistency across pre-write and readback.
3. Permanent locking and password protection are **never** automatically enabled.

### 4.3 Targeted SDK Verdict for USB Reader `0416:8020` Against NTAG213

- **Compatible documented public SDK for NTAG213 over `0416:8020`:** **None found.** `0416` is Nuvoton Technology Corp. (MCU vendor); this device exposes only a 64-byte vendor-defined USB HID interface (`bInterfaceClass=0x03`, `usagePage=0x01`) with no PC/SC CCID interface and no documented public NTAG213 / ISO 14443-3A / Type 2 NDEF protocol or cross-platform SDK.
- **Can `0416:8020` communicate with NTAG213?** **Unverified.** Passive HID observation is used to check for unsolicited input reports only; CeleYou Connect will not send undocumented HID output/feature reports.
- **Can a manufacturer-specific adapter be implemented?** **Only if the vendor provides documented protocol specs or a signed SDK** (plugs into existing `ManufacturerSdkAdapter` / `IManufacturerSdkPlugin`).
- **Is replacement hardware necessary for automatic desktop NTAG213 encoding?** **Yes — approved for procurement (2026-12-04).** Administrator approved **ACS ACR1252U** (`072f:223b`) as the designated replacement standard PC/SC CCID 13.56 MHz reader/writer (alternatives: **ACS ACR1552U**, **ACS ACR122U** `072f:2200`, or **Identiv uTrust 3700 F**). It works directly with the existing `PcscNfcAdapter` using documented ISO/IEC 14443-3A / PC/SC 2.01 APDUs. Physical encoding and readback acceptance remains **PENDING** hardware delivery and physical NTAG213 verification.
