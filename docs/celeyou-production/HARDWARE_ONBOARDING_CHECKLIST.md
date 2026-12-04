# CeleYou — USB Reader Onboarding Checklist

Reusable procedure for adding any new USB NFC reader to CeleYou Connect and the Production Hub. A reader is **never**
marked capable because of how it is sold, what its listing claims, or what it "looks like" to the OS. Every claim needs
manufacturer documentation or a recorded physical test.

Use one copy of this checklist per reader model. Record the evidence next to each item.

Reader model: ______________  VID:PID: ______:______  Date: ______  Tester: ______

## 0. Safety rules (apply to every step)

- [ ] Use a **sacrificial test card** that can be lost. Never use a customer card or a card that holds data you need.
- [ ] Do not send any command that is not in the manufacturer's published documentation or an official SDK.
- [ ] Do not reverse-engineer write commands. Do not send HID output or feature reports to an undocumented device.
- [ ] Do not enable password protection or lock bytes during acceptance. Permanent locking is out of scope until separately authorized.
- [ ] Do not use production credentials, the production database or the live server. Use a development workstation.
- [ ] Never enable simulated hardware to produce acceptance evidence.

## 1. Identify (passive, read-only)

- [ ] Plug the reader in directly (no hub). Record the time (UTC).
- [ ] Confirm the OS sees it: macOS `ioreg -p IOUSB -w0`, Windows Device Manager, Linux `lsusb`. Record VID:PID, product string, serial presence.
- [ ] Open CeleYou Connect and export diagnostics. Confirm the export shows `schemaVersion`, the OS, the app and adapter versions, and exactly **one** physical device (several transport interfaces are expected and are fine).
- [ ] Note the USB interface class(es): CCID (0x0B) → PC/SC path; HID (0x03) → HID path; vendor-specific (0xFF) → SDK path.

## 2. Classify from evidence, not assumption

Pick the **lowest** rung supported by evidence you actually hold:

| Rung | Evidence required | Resulting classification |
|---|---|---|
| 1 | Only the USB descriptor is known | `UNTESTED` |
| 2 | Keyboard-wedge HID (UID typed as keystrokes) observed | `READ_ONLY` |
| 3 | CCID/PC-SC device recognised by the OS, no card test yet | `UNTESTED` |
| 4 | Vendor-defined HID/USB interface, no public protocol and no SDK | `SDK_REQUIRED — NFC capabilities unverified` |
| 5 | Manufacturer SDK or protocol document obtained and reviewed | `SDK_REQUIRED` until a physical test passes |
| 6 | Physical read test passed on a sacrificial card | `PARTIALLY_SUPPORTED` (read only) |
| 7 | Physical write **and** independent read-back passed, repeatably, on the target chip | `VERIFIED` (per chip family) |

- [ ] Do **not** write frequency (125 kHz / 13.56 MHz) or chip families (NTAG, MIFARE, …) into any record, UI text or marketing copy unless the manufacturer documents it or you verified it physically. "Multi-frequency" in a product title is not documentation.
- [ ] Do **not** classify a device as permanently incapable without manufacturer documentation that says so. "No evidence yet" is `SDK_REQUIRED`/`UNTESTED`, not `INCOMPATIBLE`.
- [ ] Add the reader to the registry with unverified capabilities set to `UNKNOWN` (never `SUPPORTED`).

## 3. Hot-plug acceptance (physical; administrator present)

Record UTC timestamps for each event. Do not simulate.

- [ ] Reader connected: Connect shows it within ~2–3 s; Hub shows it **Connected**; exactly one hardware entry.
- [ ] Unplug: Connect removes it within ~2–3 s; Hub marks it disconnected; the workstation stays **online**.
- [ ] While unplugged: read, write, verify and lock are refused server-side (`DEVICE_DISCONNECTED`).
- [ ] Re-plug: automatic rediscovery with no restart or re-pair; still **one** entry; the same classification; no stale capabilities carried over from an earlier state.
- [ ] Repeat the cycle at least 5 times; Connect memory stays flat (see `RELEASE_ENGINEERING.md`, resource section).
- [ ] Capture screenshots: Connect, Hub workstation page, hardware registry — connected, disconnected, reconnected.

## 4. Capability enforcement check (server-side)

- [ ] With the reader classified `SDK_REQUIRED` / `UNTESTED` / `READ_ONLY`, attempt a WRITE through the Hub API. It must be refused with a capability error and **create no command, no encoding record and no audit "success"**.
- [ ] Confirm the UI buttons are disabled **and** the API refuses (UI is never the only control).
- [ ] Confirm manual NFC encoding (operator encodes with a phone/other tool and attests) is available and is labelled **Operator attested**, never "Auto-verified".

## 5. Only after documentation or an SDK exists

- [ ] Implement the documented protocol in a dedicated adapter; do not modify the generic HID adapter to guess.
- [ ] Unit-test the framing with documented vectors.
- [ ] Physical read acceptance on a sacrificial card → record UID, chip type as **reported by the reader**, timestamps.
- [ ] Physical write acceptance on a sacrificial **unlocked** card → independent read-back by a different method (phone or second reader) → record result.
- [ ] Only then raise the classification, one rung at a time, citing the evidence document in the registry notes.

## 6. Release gates for a new reader

- [ ] Diagnostics export reviewed: no secrets, tokens, pairing codes, signing keys or authorization headers (redaction tests pass).
- [ ] Documentation updated: `HARDWARE_COMPATIBILITY.md` matrix row and `HARDWARE_REGISTRY_AUDIT.md`.
- [ ] Registry seed defaults updated and covered by a test; the classification text matches the evidence rung.
- [ ] Administrator sign-off recorded (name, date). Physical NFC **encoding** acceptance requires separate written authorization.

## Sign-off

| Item | Evidence reference | Initials |
|---|---|---|
| Identification | | |
| Classification rung | | |
| Hot-plug acceptance | | |
| Capability enforcement | | |
| Diagnostics redaction | | |
| Documentation | | |
