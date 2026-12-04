# CeleYou Connect — Release Engineering (Phase 9)

Scope: dependency reproducibility, native module / Electron ABI policy, security audit status,
unsigned developer builds, and the (not yet executed) code-signing procedure.

> Nothing here has been signed, notarized, deployed or published. Everything below marked
> **Verified** was executed on the development workstation (macOS arm64, Node 24.21.0) on 2026-12-04.

---

## 1. Lockfile policy

| Item | Before | Now |
|---|---|---|
| `apps/celeyou-connect/agent/package-lock.json` | Untracked **and** hidden by `apps/celeyou-connect/.gitignore` (`*/package-lock.json`) **and** local `.git/info/exclude` | Tracked. Ignore rules removed. |
| `apps/celeyou-connect/desktop/package-lock.json` | Same | Tracked. |
| Agent lockfile consistency | **Out of sync** with `package.json` (`npm ci` failed: native optional deps missing from lock) | Regenerated; `npm ci` succeeds in a clean directory. |
| `desktop/.npmrc` | none | `install-links=true` (see §4) |

Rule: lockfiles required for reproducible builds must never be ignored or excluded. `.git/info/exclude`
is machine-local and invisible to reviewers; it must not be used to hide required files.

**Verified:** clean-room `npm ci` of the agent from only `package.json` + `package-lock.json`, followed by
`require()` of all four native modules under Node 24.21.0, succeeded.

## 2. Native module versions (locked)

| Package | Locked version | Binding style | Notes |
|---|---|---|---|
| `@pokusew/pcsclite` | 0.6.0 | node-gyp (NAN) — **compiled per Node/Electron ABI** | PC/SC. Needs a C++ toolchain at install. Loads under Node 24 (ABI 137) when built for it; the Electron build uses ABI 133. |
| `node-hid` | 3.4.0 | N-API prebuilds (+ source fallback) | ABI-stable across Node/Electron. |
| `serialport` | 13.0.0 | N-API prebuilds | ABI-stable. |
| `usb` | 2.19.2 | N-API prebuilds | ABI-stable. |

Runtime pairing: Electron **35.7.5** (Node 22.16.0, ABI **133**). The workstation reports
`agentVersion`, Node/Electron versions and ABI in every heartbeat (visible on the Workstations page), so an
ABI mismatch is visible server-side rather than silent.

Consequence to be aware of: the agent under plain Node 24 (outside Electron) loads only the ABI-independent
modules plus whichever `pcsclite.node` was last built; it reports `transportAvailable:false` for PC/SC rather
than pretending. Inside Electron, `electron-builder` rebuilds `pcsclite` for ABI 133 at packaging time.

## 3. Security audit (`npm audit`, 2026-12-04)

| Package set | Result |
|---|---|
| `agent` (all dependencies) | **0 vulnerabilities** |
| `desktop` production dependencies (`--omit=dev`) | **0 vulnerabilities** |
| `desktop` dev tooling | 9 findings (6 moderate, 3 high): `electron` (direct), `electron-builder` chain, `tar`, `extract-zip`, `minimatch` |

Disposition:
- `electron-builder`/`tar`/`minimatch`/`extract-zip` are **build-time** tooling and never ship in the app.
  Track upgrade to a patched `electron-builder` 26.x.
- **`electron` itself is a shipped runtime and is flagged high.** The advisory fix is a **major** Electron upgrade,
  which changes the Node ABI and requires re-verifying every native module on a physical reader.
  This was deliberately **not** changed during acceptance (it would invalidate the evidence gathered on 35.7.5).
  **Action:** schedule an Electron LTS upgrade as its own task before any distribution to non-development
  workstations, then re-run the hardware acceptance checklist.

## 4. Packaging (unsigned developer build)

Config: `apps/celeyou-connect/desktop/electron-builder.yml`.

Defects found and fixed during Phase 9:

1. **Native `.node` files were not unpacked from the asar archive.** Added `asarUnpack: ["**/*.node"]`.
2. **`file:../agent` symlink dependency could not be packaged** (`electron-builder` refuses files that resolve
   outside the app directory: *"Cannot copy file … symlinked … outside the package"*). Fixed with
   `desktop/.npmrc` → `install-links=true`, so npm installs a real copy of the agent.
3. **Repository path containing spaces breaks `node-gyp`** (`Attempting to build a module with a space in the path`;
   clang receives a split path). The repo lives under `…/Aura Group Innovative/…`. **Package from a checkout whose
   absolute path contains no spaces** (CI runners are fine; developer machines need a clone or a copy elsewhere).

Procedure (macOS arm64, unsigned):

```bash
# from a space-free path, e.g. /tmp/celeyou-pkg or ~/build/celeventic
cd apps/celeyou-connect/agent   && npm ci && npm run build
cd ../desktop                   && npm ci && npm run build
npx electron-builder --mac --dir --arm64 -c.mac.identity=null
# → release/mac-arm64/CeleYou Connect.app
```

After changing agent source in a working copy, run `npm run sync-agent` in `desktop/` (builds the agent and
re-copies it, because `install-links` installs a copy rather than a symlink).

**Verified (clean room, `/tmp/celeyou-pkg`):** the unsigned `.app` built; `app.asar.unpacked` contains
`pcsclite.node` (**Mach-O arm64**, rebuilt against Electron 35.7.5), `HID.node`, `bindings.node`,
`usb_bindings.node`. The packaged app was **not launched or paired** (it would create a second workstation
identity); launching it on a real workstation is part of the physical checklist.

Not yet verified: Windows (x64/arm64) and Linux packages, `.dmg`/`.zip`/NSIS targets, and auto-update.

## 5. Code signing and notarization — procedure (NOT executed)

Signing is intentionally disabled in config (`identity: null`) until credentials exist. Do **not** bypass OS
security (no disabling Gatekeeper/SmartScreen as a "fix").

macOS:
1. Enroll in the Apple Developer Program; create a **Developer ID Application** certificate; install in the build keychain.
2. Add hardened-runtime entitlements (`com.apple.security.cs.allow-jit` only if required; USB access needs no special
   entitlement for HID; keep `com.apple.security.device.usb` out unless sandboxed).
3. Set `mac.identity`, `hardenedRuntime: true`, `notarize` (Apple ID app-specific password or API key via CI secrets — never in the repo).
4. `electron-builder --mac`; verify with `codesign --verify --deep --strict` and `spctl -a -vv`; staple the notarization ticket.

Windows:
1. Obtain an Authenticode certificate (EV recommended to avoid SmartScreen reputation delay) or use a cloud signing service.
2. Configure `win.sign`/`certificateSubjectName` through CI secrets; timestamp every signature.
3. Verify with `signtool verify /pa`. Test the NSIS installer on a clean Windows 11 VM, including the smart-card service (`SCardSvr`).

Secrets: signing certificates, notarization credentials, workstation pairing codes and vault files must never be committed.

## 6. Checks to run before any release candidate

- `npm ci` (agent, desktop) from a clean checkout in a space-free path
- `npm audit --omit=dev` for both packages (must stay at 0) and a documented decision for any dev-tool findings
- `npm run typecheck`, ESLint on changed files, all Hub tests, agent tests, SQLite migration validation/tests
- Packaged app launch on each target OS, pairing against a **staging** server only, heartbeat visible, reader discovery works
- Physical acceptance checklist (`HARDWARE_ACCEPTANCE_CHECKLIST.md`) on every reader model being claimed as supported
