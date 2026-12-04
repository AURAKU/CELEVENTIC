# CeleYou Connect — Setup, Operations and Troubleshooting

Audience: engineers and production administrators setting up a CeleYou Production Hub workstation.
Scope: everything needed to build, pair, operate, troubleshoot and accept a workstation.

> **Hardware status (read first).** As of this document **no reader model has been physically verified**
> for NFC writing (0 registry entries are `VERIFIED`). The only reader physically attached during Phase 9 is
> `0416:8020`, classified **SDK_REQUIRED — NFC capabilities unverified**. Nothing in this repository claims that any
> reader, chip type or smartphone combination works until `HARDWARE_ACCEPTANCE_CHECKLIST.md` has been run and signed off.
> Physical NFC encoding has **not** been authorized or performed.

---

## 1. Hardware registry

Two separate sources of truth (details in `HARDWARE_REGISTRY_AUDIT.md`):

| Source | Purpose | Authority |
|---|---|---|
| `production_hardware_compatibility` (registry) | Curated catalogue: what we believe about a model | Administrator-edited; seeded defaults |
| `production_hardware_devices` (live) | What a workstation reported on its last heartbeat | Agent-reported, per workstation |

Enforcement never trusts display text. The backend gate (`src/lib/celeyou-production/device-gate.ts`) is **default-deny**:
a card operation proceeds only when the workstation is `ACTIVE` with a heartbeat ≤ 90 s old, the reader belongs to that
workstation and is connected, its status is not `SDK_REQUIRED` / `DRIVER_REQUIRED` / `UNSUPPORTED` / `INCOMPATIBLE`
(plus `READ_ONLY` for write/format/lock), **and** the exact capability is the string `"SUPPORTED"`. `UNKNOWN`,
`UNAVAILABLE`, missing or unparsable capability data all mean *no*.

### Enforcement layers (every one independently refuses)

| Layer | Where | Behaviour |
|---|---|---|
| Hub UI | `workstation-client.tsx`, `devices-client.tsx` | Controls disabled; label from `reader-classification.ts` (convenience only) |
| API authorization | `workstations/commands/route.ts` | RBAC permission per operation, then the gate, **before** an encoding operation is created |
| Command service | `createSignedWorkstationCommand` | Re-runs the gate; any future caller cannot skip it |
| Dispatch | `pollNextWorkstationCommand` | Re-validates against the reader's *current* state; a queued command for a reader that was since unplugged/reclassified is marked `FAILED` (audited) and never handed to the agent |
| Agent | `capability-gate.ts` + `executeAuthorizedCommand` | Re-checks the **live** descriptor; strict transport binding (no fallback to "the first reader") |
| Adapter | `usb-hid`, `native-usb`, `manufacturer-sdk` adapters | Write/format/lock throw or return `DEVICE_READ_ONLY` / `SDK_REQUIRED` |

Automated evidence: `device-gate.test.ts` (10), `phase9-capability-enforcement.integration.test.ts` (13),
agent `capability-enforcement.test.ts` (13). Live direct-HTTP attempts against the dev server are recorded in
`PHASE9_ACCEPTANCE_REPORT.md`.

## 2. Supported-reader requirements

For a reader to be promoted to `VERIFIED` it must provide, and we must have *demonstrated*:

1. A transport CeleYou Connect can drive: **PC/SC (CCID)** is the supported path. HID/serial/SDK adapters are only
   promoted when a documented protocol exists.
2. 13.56 MHz ISO/IEC 14443 Type A with NFC Forum Type 2 (NTAG213/215/216) read **and** write.
3. A successful **write → independent read-back → URL match** on a spare card, recorded per the acceptance checklist.
4. Phone verification on the supported OS/phone matrix.

Recommended candidates (all **unverified** until accepted): ACS ACR1252U (`072f:223b`), ACS ACR122U (`072f:2200`),
ACS ACR1552U. 125 kHz (EM4100/TK4100) readers cannot produce smartphone-tappable cards.

## 3. The current proprietary reader (`0416:8020`)

Classification: **SDK_REQUIRED — NFC capabilities unverified.** This is a statement about what is *unknown*, not a
permanent verdict.

The evidence ladder (each rung is established separately; USB descriptors establish only rungs 1–2):

| # | Rung | Status for `0416:8020` |
|---|---|---|
| 1 | OS detection | **Established** — enumerated by macOS (`ioreg`), hot-plug observed |
| 2 | Transport availability | **Established** — HID interface present; **no** PC/SC CCID interface observed |
| 3 | Documented protocol / SDK | **Not available** to CeleYou |
| 4 | NFC technology / chips | **Unverified** (no chip list is inferred from descriptors) |
| 5 | Read | **Unverified** |
| 6 | Write | **Unverified** |
| 7 | Physical read-back | **Unverified** |

Rules followed: no output/feature reports or undocumented commands were sent; unknown bytes are never interpreted as
card identifiers or NDEF; no write commands are reverse-engineered by experiment. A passive Interrupt-IN observation
(no commands sent) with a spare card is an optional, administrator-supervised step (`agent/tools/passive-hid-observe.cjs`);
raw captures stay outside the repository.

To change the classification: obtain a vendor protocol specification or SDK, implement a `ManufacturerSdkAdapter`
plugin, then run the full physical checklist. Until then use the manual fallback (§8) or a verified PC/SC writer.

## 4. Developer setup

Both packages need **Node 22–24** (`engines`), npm ≥ 10, and a C++ toolchain for the one node-gyp module
(`@pokusew/pcsclite`). **Build from a checkout whose absolute path has no spaces** — `node-gyp` cannot compile in a
path containing spaces (the original repository location does). Use a clone/copy such as `~/build/celeventic`.

### macOS (verified: Apple silicon, Node 24.21.0)

```bash
xcode-select --install            # compiler toolchain
# PC/SC is provided by the OS (no driver install for CCID readers)
system_profiler SPUSBDataType | less   # confirm the reader enumerates
```

### Windows (**not yet tested** by this project)

- Node 22–24 x64, Python 3, **Visual Studio Build Tools** with "Desktop development with C++".
- The Windows **Smart Card** service (`SCardSvr`) must be running for PC/SC readers.
- Some readers need the vendor driver; the agent reports `DRIVER_REQUIRED` when it detects that.
- Treat Windows support as *unverified* until the checklist has been run on a Windows 11 workstation.

### Linux (**not tested**): `pcscd` + `libpcsclite-dev` + `build-essential`.

## 5. Native dependency build and ABI strategy

`@pokusew/pcsclite` is compiled against a specific runtime ABI; `node-hid`, `serialport` and `usb` use N-API prebuilds and
are ABI-stable. The two runtimes get **separate dependency trees**, so one build can never invalidate the other:

| Runtime | Tree | ABI (this repo) | How it is built |
|---|---|---|---|
| Standalone agent (Node) | `agent/node_modules` | Node 24 → 137 | `cd agent && npm ci` (install scripts compile for the running Node) |
| Desktop app (Electron 43.9.1) | `desktop/node_modules` (its own copy of the agent) | Electron → 148 | `cd desktop && npm ci && npm run rebuild:native` |
| Packaged installer | inside the `.app`/installer | 133, **per CPU architecture** | `electron-builder` (`npmRebuild: true`, `asarUnpack: **/*.node`) |

```bash
# agent
cd apps/celeyou-connect/agent   && npm ci && npm run build && npm test
# desktop (development)
cd ../desktop                   && npm ci && npm run rebuild:native && npm run verify:native && npm run build
npx electron dist/main.js
# after editing agent source in a working copy
npm run sync-agent              # reinstalls the agent copy (install-links), then rebuild:native if needed
```

`npm run verify:native` loads every native module headlessly under Electron's own runtime and exits non-zero if a
required one fails; `npm run verify:native -- --packaged "<path to app>"` does the same for a packaged build
(checking the CPU architecture of each binary). It refuses a symlinked agent, because a symlink hides the real tree.

`desktop/.npmrc` sets `install-links=true`: `file:../agent` is **copied**, never symlinked (a symlink cannot be packaged).

### Load-failure diagnostics

If a native module cannot load, the adapter reports `[CATEGORY] summary + remediation` (visible in Connect and in the redacted
diagnostics export). Categories: `ABI_MISMATCH`, `ARCH_MISMATCH`, `MODULE_MISSING`, `BINARY_MISSING`, `OS_LIBRARY_MISSING`
(Windows: start `SCardSvr`; Linux: start `pcscd`), `UNKNOWN`. In an **installed** build the remediation is to reinstall via the
official installer — administrators are never asked to use Terminal. Only a development build mentions `npm run rebuild:native`.

### Updating dependencies

1. Change versions deliberately (exact pins in both `package.json` files; never `^` for Electron, electron-builder or native modules).
2. `npm install` in the affected package; commit the **lockfile in the same commit**.
3. Re-run, from a clean space-free copy: `npm ci`, agent build + tests, `rebuild:native`, `verify:native`, a packaging run, `verify:native -- --packaged`.
4. Any **Electron major** change is its own task and requires a fresh physical acceptance (see `RELEASE_ENGINEERING.md` §3).

Lockfiles are tracked. They must never be ignored in `.gitignore` nor hidden in `.git/info/exclude`. `agent/dist` is a build
product (generated by `prepare`/`npm run build`) and is not tracked.

## 6. Workstation pairing

1. Hub → **Production Hub → Workstations** → create a workstation, or **Rotate pairing** → copy the single-use code (valid 15 minutes).
2. Open CeleYou Connect. The server field is pre-filled: installed builds default to the production **HTTPS** site;
   development builds default to `http://localhost:3000`. Plain HTTP is accepted **only** for loopback in development builds.
3. Enter the workstation code and pairing code → **Pair & Connect**. Credentials are stored with the operating-system keychain
   (`safeStorage`) in the app's own data directory (`CeleYou Connect`), never in plain text.
4. The Hub shows **online** within a few seconds (the agent heartbeats and polls roughly every 2 s, backing off to 30 s on errors; "online" means a heartbeat in the last 90 s).
5. Pairing a **development** machine to the **live** server is prohibited. Use a staging server for acceptance.

A new app identity (name/data directory) means a build from before the rename must be paired once more.

## 7. Hardware troubleshooting

| Symptom | Likely cause | Action |
|---|---|---|
| Hub shows workstation offline | Connect not running, network, or revoked | Start Connect; check the status badge; re-pair if revoked |
| Reader missing in Hub but in Connect | Heartbeat older than 90 s | Wait one heartbeat; check network |
| Reader shows `SDK_REQUIRED` | Proprietary protocol, no CCID | Use a PC/SC CCID writer or the manual fallback; do not retry |
| `DRIVER_REQUIRED` | Vendor driver / OS service missing | Install driver; start `SCardSvr` (Windows) / `pcscd` (Linux); rescan |
| `[ABI_MISMATCH]` on `pcsclite` | Binding built for another runtime | Installed app: reinstall. Dev: `npm run rebuild:native` |
| `[ARCH_MISMATCH]` | Wrong CPU architecture build | Install the build for this CPU |
| Write blocked in Hub | Default-deny gate | Read the error code; it names the missing capability |
| Command "refused at dispatch" in audit | Reader state changed after queueing | Re-select the reader and re-issue |

Export **Export Redacted Diagnostics** from Connect (secrets, tokens and pairing codes are removed) when asking for help.

## 8. Manual encoding workflow (fallback)

Use when no verified automatic writer is available. No physical encoding is performed by CeleYou in this mode.

1. Assign a physical card to the order/job (Workstation page).
2. Press the manual fallback action: the page shows the **approved NFC destination** (`https://…/n/{token}`) — copy it (Alt+C).
3. Encode it as an NDEF URI record with an external tool (NXP TagWriter, NFC Tools, manufacturer utility).
4. Tap the card with a phone; paste the URL that was read back; optionally scan the printed QR; tick the attestation.
5. The server compares the pasted URL to the approved destination and refuses a mismatch. A match is stored as **OPERATOR_ATTESTED**.

Verification states are always distinct:

| State | Meaning |
|---|---|
| `AUTO_VERIFIED` | A reader wrote the card and read it back; the URL matched. **Only** an agent-reported hardware result can produce this. |
| `OPERATOR_ATTESTED` | A person attests they tapped the card. Not machine-verified. Reconciliation forms and manual attestation always record this, even if a client asserts otherwise. |
| `VERIFICATION_PENDING` | Nothing recorded yet (stored internally as `UNVERIFIED`). |
| `VERIFICATION_FAILED` | An attempt did not match. Do not ship; re-encode or quarantine. |

## 9. Physical NFC acceptance procedure

Run `HARDWARE_ACCEPTANCE_CHECKLIST.md` once per (reader × OS × chip). Preconditions:

- **Written administrator authorization** for physical encoding (not granted at the Phase 9 checkpoint).
- Spare/blank cards only; never lock a chip; dev/staging server only; simulator disabled.
- Record results without raw UIDs/NDEF payloads in anything committed.

Hot-plug acceptance for any reader: initial state → unplug → removal detected → heartbeat continues → Hub shows disconnected and
encoding disabled → replug → rediscovery with no duplicate device row → no stale "ready to write".

## 10. Signing, notarization and production deployment prerequisites

**Not done.** Detailed procedures: `RELEASE_ENGINEERING.md` §5. Blocking items before any distribution:

| Prerequisite | Status |
|---|---|
| Apple Developer ID certificate + notarization credentials | Missing |
| Windows Authenticode certificate (EV recommended) | Missing |
| **Electron upgrade** (35.7.5 → 43.9.1) | **Done in Phase 9.1** — 0 Electron advisories; natives verified (dev and packaged `.app`, ABI 148) |
| At least one reader physically verified (PC/SC CCID writer) | None verified |
| Windows and Linux builds exercised | Not tested |
| Staging pairing of a packaged build | Not done |
| Production SQLite migration | **Prepared, not executed** (`PRODUCTION_SQLITE_MIGRATION_PREPARATION.md`) |
| Production HTTPS server URL baked in as the installed default | In place (`https://www.celeventic.com`) — still unused |

Secrets (signing certificates, notarization keys, pairing codes, vault files, diagnostics dumps) are never committed.
