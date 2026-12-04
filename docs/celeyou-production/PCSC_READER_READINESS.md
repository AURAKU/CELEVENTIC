# PC/SC Reader Readiness — ACS ACR1252U / ACR1552U / ACR122U

**None of these readers has been physically tested.** They remain `UNTESTED` in the registry and must not be described as verified
until `HARDWARE_ACCEPTANCE_CHECKLIST.md` is completed with a real unit. This document describes what the software is ready for,
and what must be proven on hardware.

## 1. Why PC/SC

NDEF writing needs a command channel to the chip (ISO 14443 / NFC Forum Type 2 & 4). Standard CCID contactless readers expose this via
the operating system's smart-card stack, so CeleYou can use a **documented** API (`pcsclite` → macOS `PCSC.framework`, Windows `WinSCard`,
Linux `pcscd`) with standard APDUs — no vendor SDK and no guessing. The currently attached `0416:8020` has no CCID interface (0 PC/SC
readers), which is why it is `SDK_REQUIRED`.

## 2. Software readiness (implemented, unit/integration tested, not hardware-verified)

| Capability | Where | State |
|---|---|---|
| Reader enumeration + card present/removed events | `agent/src/adapters/pcsc-adapter.ts` | Implemented; no PC/SC reader to test against |
| UID read (`FF CA 00 00 00`) | same | Implemented |
| Type 2 NDEF read/write (`FF B0` / `FF D6`) with CC check + capacity | same | Implemented |
| Independent read-back verify (`verifyNdef`) | same | Implemented; advertised `SUPPORTED` only when the transport is up |
| Format | same | Implemented, **gated**; not exercised |
| Permanent lock | same | Capability `UNKNOWN` — never advertised as supported; blocked by gate |
| Backend default-deny gate, signed commands, replay protection | `device-gate.ts`, agent client | Implemented + tested |
| Native module load (Node 24 isolated; Electron 43.9.1 ABI 148 in-repo) | `@pokusew/pcsclite@0.6.0` | Verified to load; **no reader attached** |
| Packaged unsigned macOS arm64 app with unpacked `pcsclite.node` | `electron-builder.yml` | Built; not launched |

## 3. Platform notes

**macOS (Apple Silicon):** CCID readers work with the built-in driver — no installer. `pcscd` is provided by the OS (`PCSC.framework`).
`pcsclite.node` must be built for arm64 against the Electron ABI (done by `electron-builder` when packaging from a **space-free path**).
First plug-in may show no permission prompt for CCID; if the OS has claimed the device exclusively another app may block it — record that if seen.

**Windows 10/11:** The built-in Microsoft CCID driver handles most readers; ACS recommends the vendor CCID driver. The **Smart Card service
(`SCardSvr`)** must be running. Build requires MSVC build tools for `pcsclite` (or a prebuilt binary for the Electron ABI). Test x64 and arm64 separately.
**Not tested.** Code signing (Authenticode) is a separate, un-executed step (`RELEASE_ENGINEERING.md`).

**Linux:** `pcscd` + `libacsccid1` must be installed and the service running; udev rules may be needed for non-root access. Not a target for the first acceptance.

## 4. Electron / native dependency concerns

- `pcsclite` is a node-gyp addon: it is tied to the **Electron** ABI (148 for Electron 43.9.1; the earlier 35.7.5 / ABI 133 line is retired). Upgrading Electron requires rebuilding and re-running acceptance.
- Heartbeat reports agent version, Electron version and ABI so a mismatch is visible in the Hub.
- A repository path **with spaces** breaks `node-gyp`; package from a space-free checkout.
- Do not ship dev `node_modules` symlinks (`file:../agent`); `install-links=true` copies the agent for packaging.

## 5. Chips

Priority: NTAG213 / NTAG215 / NTAG216 (Type 2, NDEF). The encoder computes the NDEF length against the **detected** capacity and refuses an
oversized payload. NTAG213 (≈144 usable bytes) fits `https://www.celeventic.com/n/{token}` (≈47 bytes NDEF in the Hub preview).
MIFARE Classic is **not** assumed phone-compatible. 125 kHz tags are rejected.

## 6. Procedure when a reader arrives

1. Plug in; confirm macOS/Windows sees a CCID reader (`pcsc_scan` / Smart Card service) **before** starting Connect.
2. Start Connect (dev/staging server only); confirm the reader appears and is classified from its live report.
3. Run sections A–C of the checklist (no writes). Stop and report.
4. Obtain administrator approval for a write; run section D with a **spare** NTAG213. No lock.
5. Record the acceptance; only then update the registry to `VERIFIED` for that exact reader × OS × chip.

Purchase guidance (from the engineering decision): ACR1252U first choice, ACR1552U alternative, ACR122U acceptable low-cost option; keep `0416:8020`
for future vendor-SDK work; Android NFC smartphone as manual fallback.
