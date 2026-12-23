# CELEVENTIC — Build Blocker Resolution (18 Dec 2026)

**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**HEAD at capture:** `9000d8dfb0d06dfe23916b9adc5a94faaf3122f4`  
**Compilation:** not executed. Memory gate left unchanged. Production `:3001` left running.  
**Evidence:** `artifacts/weekly-acceptance/a04-closure/build-blocker/`

This continues Assignment 04. It does not restart A01–A03 assessments.

---

## 1. Actual memory pressure

Captured `2026-12-18T15:45Z`.

| Metric | Value |
|--------|-------|
| MemAvailable | **13420964 kB ≈ 13106 MiB** (`/proc/meminfo`; `free` available ~12–13 GiB) |
| Swap | `/swapfile` 8G, **used 2.4G** (~2502 MiB) |
| SwapCached | **585484 kB** |
| PSI memory | some/full **avg10=0.00 avg60=0.00 avg300=0.00** |
| vmstat 12s | **so = 0** on every sample; `si` idle except one 2924 spike (pages returning to RAM) |
| Gate | `check-memory-pressure.sh` **REFUSE** (swap 2502 > 2048) |

### Per-process (safe fields)

| Process | RSS | VmSwap | Role |
|---------|-----|--------|------|
| integration `next-server` `:3000` | ~945 MiB | **0** | existing preview |
| production `next-server` `:3001` | ~488 MiB | **~1.07 GiB** | live production |
| production cgroup | current ~496 MiB | swap.current **~1.45 GiB** | peak RSS ~1.59 GiB |
| user.slice | current ~2.7 GiB | swap.current ~0.81 GiB | **oom_kill=17** (historical counter) |

Cgroup limits: `memory.max=max`, `memory.high=max` (no hard cap). Kernel journal OOM lines since 12 Dec: **none readable** this window (`journal_k` empty); cgroup counters remain the OOM evidence.

Prior promote attempts (not re-run): `next build` **Killed / 137** with heaps 8192 and 6144 while MemAvailable was still high. user.slice `memory.peak` **15.77 GiB** — compile peak can consume the host.

### Verdict

**~2.4–2.5 GiB swap occupancy is historical / cold allocation, not current memory exhaustion.** MemAvailable is high, PSI is zero, and swap-out is not ongoing. Production still holds ~1.1–1.45 GiB of cold pages in swap. Occupied swap is **not** equivalent to active memory pressure.

That does **not** mean a Next compile is safe. Historical `oom_kill=17` and 137 exits show the **build peak**, not idle swap, is the real risk.

---

## 2. Proposed resource policy (not applied)

The fixed **swap used > 2048 MiB** rule is a useful *conservative* standalone refuse. On this host it currently fires on **idle historical swap** while PSI and MemAvailable are healthy. It is **not** an accurate standalone measure of *active* pressure.

**Founder approval required before any threshold change. Current gate stays in force.**

### Proposed combined refuse (any one fails)

1. **MemAvailable < 8192 MiB** (unchanged).  
2. **Active reclaim:** PSI memory `full avg10 > 0` **or** `some avg10 ≥ 1.0`.  
3. **Sustained swap churn:** mean `si+so` over 10×1s vmstat samples **> 200** (pages/s), **or** any sample with `so > 50`.  
4. **Recent OOM:** user.slice `oom_kill` increased in the last 30 minutes (delta, not the lifetime 17).  
5. **Build envelope:** `MemAvailable < 10240 MiB` **while production is up** (reserve ≥2 GiB for production peak ~1.6 GiB plus OS).  
6. **Cgroup headroom:** if `memory.max` is numeric and `(max - current) < 4096 MiB`.

**Advisory only (do not refuse alone):** swap used > 2048 MiB when (1)–(6) are clear **and** the largest swap holder is production cold pages.

### Failure conditions this policy still catches

- Compile starting with <8 GiB available.  
- Thrashing (`so` / PSI) even if swap occupancy is under 2048.  
- Repeat OOM in the current window.  
- Production + compile together on a 15 GiB host without envelope.

This is **not** a silent weakening to force compilation. Even under the combined policy, prior 137 kills mean option A may still fail; CI is the scalable path.

---

## 3. Alternative build environments

| Option | Feasibility | Resources | Compatibility | DB / secrets | Artifacts | Security | Deploy | Cost |
|--------|-------------|-----------|---------------|--------------|-----------|----------|--------|------|
| **A. This integration host** | Possible only after gate + founder window | 15 GiB shared with production; prior OOM | Native | Integration DB; no prod migrate | Native `NEXT_DIST_DIR` | Do not copy prod secrets | Do not deploy to `:3001` | None |
| **B. GitHub Actions** | **Workflow exists** (`.github/workflows/ci.yml`: typecheck, lint, sqlite tests, `npm run build` → `.next-verify`). **Blocked until push.** | `ubuntu-latest`; `NODE_OPTIONS=6144` | Node 24.23.0 matches | `file:ci.db`; `NEXTAUTH_SECRET` placeholder — **no production secrets** | CI dist is verification, not a promote artifact | Do not inject live keys | Do not deploy CI output without integrity check | Included GH minutes; no new purchase |
| **C. Existing sibling trees** | `celeventic-dev` is **other branch** (`feature/celepalm-rnd` @ `a69a71b3`) — not this HEAD. Ticket-acceptance tree has no git. | Same physical host — **no extra RAM** | Branch/schema drift | Must not point at production DB | Incompatible without checkout of this SHA | Same secret surface | Do not run a second Next on 3000/3001 | None |
| **D. Dedicated runner** | Future proposal only | Separate RAM | Pin Node/OS to CI | Isolated secrets store | Signed/checksummed artifacts | No prod secrets on runner | Promote only after verify | **Do not purchase** this window |

**Recommendation:** keep A gated. Unblock **B** via founder GitHub SSH (below). Treat C as incompatible for this checkpoint. D is documentation only.

---

## 4. GitHub synchronization

| Item | Result |
|------|--------|
| Remote | `git@github.com:AURAKU/CELEVENTIC.git` |
| Key | `~/.ssh/id_ed25519_github_celeventic` fingerprint `SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE` (`celeventic-hetzner-dev`) |
| Key encrypted | **no** |
| ssh-agent | **unset** |
| `git ls-remote` | **Permission denied (publickey)** after GitHub *accepted* the offered key — mapping/authorization, not missing local key |
| Outgoing commits | **18** ahead of cached origin (fetch still blocked) |
| Content scan | 3 hits are **MemoryBook test fixtures** `password: "quiet-room"` — false positives. **No live keys.** |
| Push | **not attempted** |

### Founder-assisted procedure (run in a founder terminal; do not paste private keys)

```bash
# 1) Confirm this host identity (public fingerprint only)
ssh-keygen -lf ~/.ssh/id_ed25519_github_celeventic.pub
# expect: SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE celeventic-hetzner-dev

# 2) Test GitHub (shows which account/key GitHub maps)
ssh -T git@github.com
# success example: Hi <github-user>! You've successfully authenticated...

# 3) If still Permission denied:
#    GitHub → AURAKU/CELEVENTIC → Settings → Deploy keys
#    Add the PUBLIC key from:
#      cat ~/.ssh/id_ed25519_github_celeventic.pub
#    Enable write access if this host must push.
#    If the key is a user key, confirm that user can write the repo and authorize SSO if the org requires it.

# 4) After auth works:
cd /home/celeadmin/apps/celeventic-integration
git fetch origin
git status -sb
git log --oneline origin/integration/post-hetzner-migration..HEAD
# Re-run content secret scan on outgoing range before any push.
# git push origin integration/post-hetzner-migration
# NEVER force-push.
```

---

## 5. Independent engineering progress

Verification split:

- **HEAD source (`9000d8df`):** `tsc`, unit/integration tests, Prisma client.  
- **Existing preview (`:3000`, BUILD_ID `je9djNHTy7CCdxEHKfR0Q`):** HTTP/browser. This artifact is **not** a compile of current HEAD.

| Requirement | Status | Corrective work | Evidence | Remaining | Founder? |
|-------------|--------|-----------------|----------|-----------|----------|
| MemoryBook Prisma drift | **VERIFIED** | Client regenerated 14:39Z; `tsc` 0 | `build-blocker/tsc-full.log` | Re-generate after future schema edits | No |
| Full-tree TypeScript | **VERIFIED** | `npx tsc --noEmit` exit 0, 0 errors | same | None for typecheck | No |
| Universal Scanner | **VERIFIED** | 2+2 tests pass | `reg-universal-search-and-scanner.log`, `reg-device-utils-and-scanner-retry.log` | Browser camera **BLOCKED** | Physical device |
| Billboard visibility | **VERIFIED** | 8/8 pass; schema column present on integration | `reg-billboard-visibility.log`; integration `publicBillboardOverride=True` | Production schema lacks column | No prod migrate |
| Event Dashboard | **PARTIAL** | Unauth `/dashboard/events` **307** → login (existing preview) | `10-existing-build-http.txt`, browser `events_auth` login redirect | Authenticated organizer path | Lab credentials |
| Working-tree classification | **VERIFIED** | 156 paths preserved; no `git add .` | `13-working-tree-classify.txt` | B2 WIP stays uncommitted | Optional later |
| Acceptance documentation | **IMPLEMENTED** | This report + prior A04 closure | this file | Closure HEAD stamp after any later commit | No |
| Test DB isolation | **VERIFIED** | `refresh-isolated-test-dbs.sh all` from integration-test.db | refresh logs | Call before DB suites | No |
| Invitation namespace map | **VERIFIED** (prior) | Map retained; `/invitations` 200 on existing preview | `a04-corrective/INVITATION-NAMESPACE-MAP.md` | No route deletion | No |
| Commercial regression | **VERIFIED** | sandbox 6/6, security 3/3, journey 2/2, gates | `regression-summary.txt` **22/22** files | Hosted Paystack/Stripe | Test keys |
| Admission regression | **VERIFIED** | 6 admit controls + offline 12+2 | same | Physical camera | Device |
| DB migration readiness | **PARTIAL** | Read-only counts: integration 311 tables / prod 264; MemoryBook tables 9 vs 1; prod missing billboard column | `12-db-table-counts.txt` | Isolated restore rehearsal | Yes before any promote talk |
| Browser vs existing build | **PARTIAL** | 4/4 Playwright steps on existing `:3000` | `browser-existing.json` | Full invitation/ticketing organizer journeys | Lab creds + camera |
| Controlled HEAD compile | **BLOCKED** | Not run | gate refuse | Policy approval **or** swap drain without swapoff **or** CI after push | Yes |
| GitHub push | **BLOCKED** | Scan CLEAN (fixtures only) | `07-outgoing-secret-scan.txt` | Deploy key / SSO | Yes |

Changed files this resolution write-up: this document; evidence under `build-blocker/`. No production files. No threshold change.

---

## 6. Corrected compile command

Still **not authorized to run** while `check-memory-pressure.sh` exits nonzero. No skip flags.

```bash
cd /home/celeadmin/apps/celeventic-integration
bash scripts/check-memory-pressure.sh || { echo "ABORT: memory pressure refused"; exit 2; }
export NODE_OPTIONS='--max-old-space-size=6144'
export NEXT_BUILD_CPUS=1
unset CELEVENTIC_SKIP_MEMORY_CHECK
bash scripts/celeventic-controlled-integration-build.sh
```

The script rechecks pressure **after** the exclusive lock.

---

## 7. Founder decisions

1. GitHub: add/authorize deploy key `celeventic-hetzner-dev` (write if push needed), then fetch/scan/push — **required for CI alternative**.  
2. Resource policy: keep 2048 swap cap **or** approve the combined policy in §2 (not applied).  
3. Optional scheduled compile window on this host **without** skip, after gate passes; accept residual OOM risk.  
4. Lab login + physical QR + sandbox payment **names** (unchanged).  
5. Do **not** migrate production schema in this assignment.
