# Assignment 18 — Source reconciliation

**Captured:** 2026-12-23T11:45Z  
**Fetch method:** `git ls-remote https://github.com/AURAKU/CELEVENTIC.git` (SSH fetch **not** used — permission denied on `git@github.com`)  
**Live workspace:** not reset, not cleaned. Dirty tree preserved. Addendum A repairs published as `6a2b091c`.

## GitHub refs (HTTPS verify)

| Ref | Commit | Verified 11:45Z |
|---|---|---|
| `refs/heads/main` | `8e44c9ea07f18fa236ec69c40aa187c9412c764d` | Yes |
| `refs/heads/integration/post-hetzner-migration` | `6a2b091cb28156f4965eb99eaafd28bfebc60990` | Yes — includes Addendum A repairs `5cbb9bc3` |
| `refs/heads/release/a17-unified-candidate` | `a191961ff336b866b53213e96382913cc230d561` | Yes — **does not** include Addendum A repairs |
| `refs/heads/release/a-auth-hotfix` | `c1c5b0f62091457156807c9d200b653ad54be973` | Yes |
| Any ref containing M4 `a018c2d1` | — | **No** (404 via API per Workstream C) |

## Runtime identities (host verify)

| Surface | Commit | BUILD_ID | Schema / DB | Notes |
|---|---|---|---|---|
| www `/api/health` 11:30Z | `c1c5b0f62091` | `UmflPCxFWV_iMjl7_kGb_` | **42** live | Gate A Release A |
| preview `:3000` health 11:30Z | `c1e88f98dbd7` | `nJPaPoDUN1DI9keYa-RsZ` | `integration-test.db` | Not production |
| RC worktree `/tmp/a17-rc-worktree` | `a191961f` | `YYEdFxSit4ujyiLVVq87-` (isolated boots) | **61** on rehearsed copies | Not on `:3001` |
| Integration workspace HEAD | `6a2b091c` | — | local dirty preserved | Addendum A repairs published; preview still `c1e88f98` |
| Published origin integration | `6a2b091c` | — | — | CI for this tip was **in progress** at 11:45Z. Preview does **not** run this HEAD |

## Ancestry and divergence

```
merge-base(integration@11acf31a, candidate@a191961f) = 11acf31a
merge-base(candidate@a191961f, Gate A@c1c5b0f6)     = 998b84157e110792693b12e3f72f402127d695ec
```

| Comparison | Left (only on A) | Right (only on B) | Interpretation |
|---|---|---|---|
| `11acf31a` … `a191961f` | — | **15** commits | Release B corrective chain on `release/a17-unified-candidate` |
| `a191961f` … `cca0dd83` | **15** commits on candidate | **1** commit (`cca0dd83` A17 doc refresh) | Workspace is **not** the published RC; local doc commit is **not** on candidate branch |
| `cca0dd83` vs `c1e88f98` | — | `c1e88f98` ancestor of workspace | Preview is older than integration HEAD tip |
| `c1c5b0f6` vs `a191961f` | Diverged at `998b841` | Gate A hotfix branch vs 15-commit platform RC | Different release lines |

**Important:** `a191961f` is **not** an ancestor of workspace `cca0dd83`. The authoritative Release B **source** for deploy is the **published candidate branch**, not integration dirty tree HEAD.

## Workspace dirty census (2026-12-23T11:31Z)

| Metric | Count | Notes |
|---|---|---|
| Porcelain total | **487** | `326` `M` + `161` `??` |
| Tracked files modified vs `cca0dd83` | **326** | Up from **319** at A17 capture because local commit `cca0dd83` touched Assignment 17 docs |
| Of those, byte-identical to `/tmp/a17-rc-worktree` @ `a191961f` | **302** | Same ratio class as A17 **302/319** |
| Remaining tracked diffs vs candidate | **24** | See table below |
| Untracked `??` | **161** | Includes `docs/engineering/assignment-17/`, `assignment-18/`, 12B inventories, cursor rules, etc. |

### Remaining 24 tracked diffs vs `a191961f` (disposition)

Aligned with [`RELEASE_B_RECONCILIATION_LEDGER.md`](../assignment-17/RELEASE_B_RECONCILIATION_LEDGER.md); **seven** Assignment 17 markdown files differ because workspace `cca0dd83` updated Gate B evidence **after** candidate tip was frozen.

| Path | Classification | Disposition |
|---|---|---|
| `design/icons/celeme-bubble.svg` | Founder-review icon | **Excluded** from RC |
| `docs/ECOSYSTEM_*`, `CELEVENTIC_GLOBAL_SUPER_APP_DIRECTIVE.md` | Doc drift | **Excluded** |
| `docs/engineering/assignment-15/*` (8 files) | Gate A / A15 sibling | **Excluded** |
| `docs/engineering/assignment-17/*` (7 files) | A17 docs newer on workspace than candidate | **Excluded** from product RC; **optional** cherry-pick to docs-only commit if founder wants parity |
| `src/components/admission/offline-gate-pack.tsx` | Live regression vs candidate | **Excluded** — keep candidate |
| `src/components/seating/zone-manager.tsx` | Live regression vs candidate | **Excluded** |
| `src/services/invitations/guest-wish.service.ts` | Live lint regression | **Excluded** |
| `src/quality/route-inventory.json` | Candidate-regenerated census | **Excluded** — candidate is authoritative |
| `tsconfig.json` | Local Next promote dirs | **Excluded** |

**No** approved product functionality from the **302** matching tracked files remains unpublished on `a191961f`; live dirty tree is largely **already represented** on the candidate branch.

## Missing approved updates (ledger cross-check)

Per the reconciliation ledger, items **included** on `a191961f` (not missing):

- Assignment 12B CI + `test:assignment-12b`, standards §14, cursor rules, refreshed inventories, Hall i18n fix, corrective security/reliability commits (**15** commits since `11acf31a`).

Items **deliberately excluded** (must not be blindly merged onto RC):

- Founder-review icons, live regressions, incomplete live i18n copies, Gate A / assignment-15 docs, ecosystem doc drift, generated `tsconfig.json`.

Items **not** on GitHub at all:

- M4-only `a018c2d1` (see below).

## M4 Celeventic `a018c2d1` disposition

**Status:** **OUTSTANDING — preserve only.**

| Fact | Evidence |
|---|---|
| M4 clean checkout at `a018c2d1` | Workstream C `M4_LOCAL_VERIFICATION_20261223T1112Z.md` |
| GitHub has no ref containing SHA | `WORKSTREAM_C_RECONCILIATION.md` |
| Hetzner must not force-sync M4 | Founder directive; Assignment 18 **PAUSED** Workstream C polling |

**Recommendation:**

1. M4 operator: tag `founder-m4-a018c2d1-preserve` (playbook in Workstream C) — **no push** until founder classifies content.
2. Release B deploy authority remains **`a191961f`** on Hetzner; do **not** block Gate B on M4 publish unless founder ties `a018c2d1` to an approved product fix.
3. When founder authorizes publish: create a named branch from `a018c2d1` or cherry-pick onto `release/a17-unified-candidate` **only** after diff review — never force-push integration porcelain.

## Reconciled candidate recommendation

**Authoritative Release B reconciled candidate:** keep **`a191961ff336b866b53213e96382913cc230d561`** (`release/a17-unified-candidate`).

| Criterion | `a191961f` | `cca0dd83` + 487 dirty | `11acf31a` only |
|---|---|---|---|
| CI green on publish | Yes [`51291344289`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51291344289) | No — not a single SHA | No |
| Immutable artifact + SHA on host | Yes `a22f466b…` | No | No |
| Isolated migrate 42→61 rehearsed | Yes — reuse labs | N/A | No |
| Matches 302/326 product files in workspace | Yes | Includes 24 exclusions / regressions if used raw | Missing 15 RC commits |

**Targeted commits only if justified later:**

- Optional: docs-only commit cherry-picking `cca0dd83` Assignment 17/18 packages onto a **new** candidate tip — requires **new** CI run and artifact rebuild; **not** required for product parity.
- **Do not** merge live regressions (`offline-gate-pack`, `zone-manager`, `guest-wish`) onto RC.

**Do not** create a new unified candidate from integration dirty tree without a fresh ledger pass equivalent to Assignment 17.

## Publication plan (non-production)

1. **Optional push:** `cca0dd83` (docs only) to `origin/integration/post-hetzner-migration` via HTTPS/gh when credentials available — **does not** change www.
2. **Assignment 18 docs:** may live untracked under `docs/engineering/assignment-18/` until founder requests commit; never force-push.
3. **Gate B:** deploy **artifact built from `a191961f`**, not `next build` from dirty integration tree.

## Safety

- No `git reset`, `git clean`, `git pull --force`, or porcelain discard in this pass.
- No changes to `production.db`, `:3001`, or Gate A unit.
- SSH git remote unchanged; HTTPS used read-only for reconciliation.