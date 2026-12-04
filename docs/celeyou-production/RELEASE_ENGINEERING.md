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

## 2. Native modules and the ABI strategy

| Package | Pinned (exact) | Binding style | Notes |
|---|---|---|---|
| `@pokusew/pcsclite` | 0.6.0 | node-gyp (NAN) — **compiled per runtime ABI** | PC/SC. Needs a C++ toolchain at install. |
| `node-hid` | 3.4.0 | N-API prebuilds | ABI-stable across Node/Electron. |
| `serialport` | 13.0.0 | N-API prebuilds | ABI-stable. |
| `usb` | 2.19.2 | N-API prebuilds | ABI-stable. |
| `electron` | 43.9.1 (exact) | — | Node 24.23.0, ABI 148. Supported line (upgraded from 35.7.5 in Phase 9.1 — see §3). |
| `electron-builder` | 26.18.0 (exact) | — | build-time only |

`engines`: Node `>=22 <25` for both packages. `agent/package.json` has `files: ["dist/**/*"]` and `prepare: npm run build`, so
`dist` is a generated product (untracked) that is rebuilt on install of the `file:` dependency.

**Isolation rule.** The standalone agent (Node 24, ABI 137) and the Electron app (ABI 148) have **separate `node_modules`
trees**; `desktop` installs its own *copy* of the agent (`install-links=true`). Rebuilding `pcsclite` for Electron touches only
`desktop/node_modules`, so it cannot break the agent, and `npm ci` in the agent cannot break Electron.

| Runtime | Built by | Proof |
|---|---|---|
| Agent under Node | `cd agent && npm ci` | `require()` of all four modules under Node 24 (ABI 137) |
| Electron (development) | `cd desktop && npm ci && npm run rebuild:native` | `npm run verify:native` (loads modules under Electron's runtime, ABI 148) |
| Installer | `electron-builder` (`npmRebuild: true`, `asarUnpack: **/*.node`) | `npm run verify:native -- --packaged <app>` (also checks CPU architecture) |

A fresh `npm ci` in `desktop` leaves `pcsclite` built for the *host Node* ABI; `verify:native` **correctly fails** until
`rebuild:native` has run — this is the intended tripwire (observed in the clean-room runs).

Failure handling (`agent/src/native-runtime.ts`): every adapter turns a load error into `[CATEGORY] … remediation` with
categories `ABI_MISMATCH`, `ARCH_MISMATCH`, `MODULE_MISSING`, `BINARY_MISSING`, `OS_LIBRARY_MISSING`, `UNKNOWN`. Installed builds are
told to reinstall via the official installer (no Terminal); only development builds mention `npm run rebuild:native`.
The runtime (`node`/`electron`/`abi`) and `readersDetected` are included in every heartbeat, so a mismatch is visible in the Hub.

Update process (also in `CONNECT_SETUP_AND_OPERATIONS.md` §5): change exact pins → `npm install` → commit the lockfile **with** it
→ from a clean space-free copy run `npm ci`, agent tests, `rebuild:native`, `verify:native`, package, `verify:native -- --packaged`.

## 3. Security audit and Electron support status (`npm audit`, 2026-12-04)

| Package set | Result |
|---|---|
| `agent` (all dependencies) | **0 vulnerabilities** |
| `desktop` production dependencies (`--omit=dev`) | **0 vulnerabilities** |
| `desktop` all dependencies | 9 findings (6 moderate, 3 high): `electron` (direct), `extract-zip` (via electron), `tar` (build tooling), and the `electron-builder` family (moderate) |

### Electron — historical blocker, RESOLVED in Phase 9.1 (upgraded to 43.9.1)

> **Update (Phase 9.1):** `electron` is now pinned to **43.9.1** (Node 24.23.0, ABI 148); `npm audit` shows 0 Electron advisories; natives verified in development and in an unsigned packaged `.app` (`verify:native -- --packaged`, all four modules OK, arm64). The text below is the original analysis and is kept for the record.

- Installed: **35.7.5**. The supported lines on 2026-12-04 are the newest three majors: **43.9.1, 44.12.1, 45.6.1**
  (`npm view electron versions`). 35.x receives no security fixes.
- `npm audit` lists the `electron` range `<=42.11.15` with **45 advisories** (12 high, 24 moderate, 9 low). The ones that matter for *this* app's
  configuration (a single local `file://` page, no remote content, no `<webview>`, no custom protocols, no iframes, no
  `window.open`) are few: **context-isolation bypass** (GHSA-h7rp-cf8h-j98x), **`second-instance` out-of-bounds read** on
  macOS/Linux (GHSA-3c8v-cfp5-9885; we use the single-instance lock), and permission-handler attribution issues (we deny
  every permission). Most others concern features we do not use. **Mitigation is not removal**: the only fix is upgrading.
- **Decision:** do not change the major version during this checkpoint (the acceptance evidence was gathered on 35.7.5, and an
  uncontrolled major upgrade was explicitly out of scope). **Do not distribute** a build on Electron 35.x to non-development
  workstations.
- **Feasibility measured** in a throwaway copy (`/tmp`, not committed; macOS arm64): with exact pins `electron@45.6.1` and
  `electron@43.9.1`, `npm run rebuild:native` rebuilt all four modules, `npm run verify:native` reported **NATIVE RUNTIME OK**
  (ABI 150 and 148 respectively), and the desktop TypeScript build succeeded. With 43.9.1 the `electron` and `extract-zip`
  advisories disappear from `npm audit`. So the upgrade is a version bump plus re-acceptance, not a native-module blocker.
- **Upgrade plan (separate task):** pick the newest supported major → pin exactly → regenerate the desktop lockfile →
  `rebuild:native` + `verify:native` → re-run the CDP security checks (CSP, navigation, XSS) → package → `verify:native -- --packaged` →
  repeat physical acceptance on at least one real reader → update this document.

### Build-time tooling (never ships in the app)

- `tar` (high; transitive of `node-gyp`/`electron-builder`) and the `electron-builder` family (moderate: the advisory range
  runs up to `27.0.0-alpha.15`, i.e. includes the pinned 26.18.0 — no stable fixed release exists). Risk is limited to
  processing untrusted archives during a build; builds use only registry packages and the official Electron download.
  Re-evaluate when `electron-builder` 27 is stable.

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

**Verified (clean room from the final working tree, copied to a space-free path, 2026-12-04, macOS arm64):**
`npm ci` (agent, desktop) exit 0 → agent build → agent tests 31/31 (the process now exits cleanly even when `pcsclite` loads) →
agent trees load all four modules under Node 24 (ABI 137) → desktop `verify:native` **fails on `pcsclite` before `rebuild:native`**
(the intended tripwire) and passes after (Electron 35.7.5, ABI 133) → the agent's own tree still loads under Node afterwards (isolation proven) →
unsigned package built → `verify:native -- --packaged` **NATIVE RUNTIME OK** for all four modules (`pcsclite.node` is Mach-O arm64) →
`app.asar` (803 entries) contains no `.env`/db/key/vault/diagnostics files and no token-like strings; `localhost` appears only as the
constant used when `!app.isPackaged`. The packaged app was **not launched or paired** (it would create a second workstation identity).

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

- `npm ci` (agent, desktop) from a clean checkout in a space-free path; `rebuild:native`, `verify:native`, package, `verify:native -- --packaged`
- `npm audit --omit=dev` for both packages (must stay at 0) and a documented decision for any dev-tool findings
- `npm run typecheck`, ESLint on changed files, all Hub tests, agent tests, SQLite migration validation/tests
- Packaged app launch on each target OS, pairing against a **staging** server only, heartbeat visible, reader discovery works
- Physical acceptance checklist (`HARDWARE_ACCEPTANCE_CHECKLIST.md`) on every reader model being claimed as supported
