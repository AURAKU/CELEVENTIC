# 13–16. Downtime, risks, sequence, GO / NO-GO

## 13. Estimated downtime and risks

The table below is the original capture. Rows for red integration CI and unpublished Release A were superseded at 12:12Z; see the follow-up at the end of this file. Live localhost auth redirects remain Critical.

| Risk | Severity | Evidence |
|---|---|---|
| Customers hitting login from `/dashboard` are sent to `https://localhost:3001` | **Critical** | Live 307 on www |
| GitHub `main` (`2077808a`) is not what production runs (`998b841`) | High | health vs `ls-remote` |
| Integration CI typecheck fails; missing committed modules | High | Actions `50786785018`; local tsc |
| Uncommitted WIP (~460 paths) can be mistaken for the release | High | `git status` |
| Production schema still lacks MemoryBook/passkey/palm tables | High | live DB unchanged; parity migration rehearsed only on a copy |
| Swap gate blocks compile | High | swap 2750–3114 > 2048 |
| Media backups not restore-tested | High | directory unreadable without sudo |
| Release A unpublished | High | `ls-remote` has no `release/a-auth-hotfix` |
| Duplicate workers if a second production stack starts | High | video worker already on production tree |
| Live money / calling / palm accidentally enabled | High | keep flags off |
| Zero-downtime assumption | Medium | unproven |

Downtime for a future authorized switch: **not estimated with evidence**. Plan a maintenance window.

## 14. External dependencies and blockers

- Founder Gate A publish of Release A to GitHub.
- GitHub Actions success and downloadable artifact.
- Host swap reclaim (founder-operated; gate must not be bypassed).
- Readable media backup restore.
- Reviewed additive migrations for tables that exist only via lab `db push`.
- Physical device lab.
- Payment provider live credentials remain unused until separately approved.
- Production signed-in acceptance accounts / founder session (not used this pass).

## 15. Recommended release sequence

1. **Do not deploy Release B.**
2. Repair integration CI: commit or stop importing untracked `ix3-rsvp-i18n` and `guest-guide-search` (founder-scoped; preserve WIP).
3. Reclaim swap without touching `:3001`; rebuild **preview only**; finish Assignment 14 BUILD verification.
4. Founder publishes Release A `c1c5b0f6` (or a successor) through the authorized workflow; verify production auth origin on a non-public bind first.
5. Gate A: production auth hotfix deploy only with explicit approval.
6. Review local migration `20261221123000_release_b_schema_parity`; re-rehearse on a fresh production copy if the SQL changes; boot a candidate BUILD against that copy. Do not apply to production without Gate B.
7. Media backup restore drill with root access.
8. Gate C RC acceptance on preview + device matrix.
9. Gate D production switch using the runbooks.
10. Gate E post-deploy link, auth, and data checks.

Release A before Release B is the safer order because production login recovery is currently broken.

## 16. GO / NO-GO

**NO-GO** for Release A production deploy.  
**NO-GO** for Release B.  
**NO-GO** for production schema migrate.  
**NO-GO** for traffic switch.

Evidence: live localhost auth redirects; no RC BUILD_ID; CI red; A14 open; schema gap; media restore unverified; no device matrix; no founder gate approvals.

Read-only audit, isolated DB restore, isolated migration rehearsal, and runbook preparation **did proceed**. Production customer data and the live process were preserved.

## 2026-12-22 refresh

Still **NO-GO**. Live `www` `/dashboard` and `/admin` still **307** to `https://localhost:3001/api/auth/signin`. Production health remains `998b841` / `GeUDPVA1srqOZmr7GsAjB`. Preview remains `374a01a7`. GitHub integration tip `d0052156` CI is still red. Swap gate still **REFUSE** (3170 MiB). `release/a-auth-hotfix` is still absent from GitHub. Latest hourly DB backup name `production-20261222-110008.db` (19 693 568 bytes). Media restore still **NOT VERIFIED**. No production deploy, migrate, or restart was performed.

## 2026-12-22T12:12Z follow-up

The 11:39–11:40Z refresh above is historical. Later same-day work restored integration CI and published Release A. **NO-GO remains** for production deploy, migrate, and traffic switch.

| Item | 2026-12-22T12:12Z |
|---|---|
| Integration origin tip | `52e048a34d64c2972708c5b336ca70d95ddbb15e` |
| Integration CI | [`51050846598`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050846598) **Success**; artifact `integration-build-52e048a34d64c2972708c5b336ca70d95ddbb15e` |
| Release A origin | `c1c5b0f62091457156807c9d200b653ad54be973` on `release/a-auth-hotfix` |
| Release A CI | [`51050977483`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050977483) **Success**; artifact `release-a-build-c1c5b0f62091457156807c9d200b653ad54be973` |
| Production `:3001` | healthy `998b841` / `GeUDPVA1srqOZmr7GsAjB` |
| Preview `:3000` | healthy `374a01a7` / `qAwRHu0suSgRofd1KSHXb` — **not** rebuilt from the CI artifact |
| Live www unauth `/dashboard` `/admin` | still **307** `https://localhost:3001/api/auth/signin?...` |
| Swap gate | `available=10716 MiB`, `swap_used=3175 MiB` → **REFUSE** |
| Latest hourly DB backup | `production-20261222-120009.db` size **19 697 664**; sidecar SHA-256 matched; copy `PRAGMA integrity_check` **ok** |
| Media restore | still **BLOCKED** |
| Dirty paths | **461** after the CI restore commit |

CI green and GitHub artifacts do **not** authorize a production switch. Preview promotion still needs an authenticated artifact download, digest check, isolated deploy, and Assignment 14 STRICT + browser acceptance. Release A production deploy still needs Gate A.

## 2026-12-22T12:18Z follow-up (artifact promote attempt)

| Item | Evidence |
|---|---|
| `gh` CLI | **INSTALLED** — `~/.local/bin/gh` **2.63.2** (user-space; no `sudo`) |
| `gh auth` / token | **BLOCKED** — not logged in; no `GH_TOKEN`/`GITHUB_TOKEN` in integration `.env`; git HTTPS credential store empty |
| `gh run download 51050846598` | **BLOCKED** — requires authenticated GitHub API (private repo Actions artifacts) |
| Git SSH | **VERIFIED** — `git ls-remote origin` works via agent `id_ed25519_github_celeventic` |
| Integration HEAD / origin | `52e048a34d64c2972708c5b336ca70d95ddbb15e` matches `origin/integration/post-hetzner-migration` |
| Release A origin | `c1c5b0f6` on `origin/release/a-auth-hotfix` |
| Preview / production | unchanged — `374a01a7` / `qAwRHu0suSgRofd1KSHXb` on `:3000`; `998b841` / `GeUDPVA1srqOZmr7GsAjB` on `:3001` |
| Swap gate | `swap_used≈3194 MiB` → **REFUSE** (host compile still blocked; artifact path avoids compile) |
| A14 STRICT on current preview | **FAIL** (expected) — commit mismatch vs `52e048a3`; open A14 defects on serving BUILD |
| Hourly DB backup | `production-20261222-120009.db` **19 697 664** bytes; sidecar SHA-256 **match**; `PRAGMA integrity_check` **ok** on copy |
| Production touch | **none** — no deploy, migrate, or restart |

## 2026-12-22T13:20Z follow-up (preview promote complete)

| Item | Evidence |
|---|---|
| `gh auth` | **VERIFIED** — founder session logged in as **AURAKU** |
| Integration CI (Guide `locale`) | [`51062548341`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51062548341) **Success** on `b9deb0d7` |
| Integration origin (local) | `b9deb0d7` on origin; local also **`5bcefb00`** (A14 promote/docs only) **ahead 1**, not pushed |
| Preview `:3000` | `b9deb0d7` / `UEhbesGLAmVUhR8N_cR18` — promoted from CI artifact; rollback runtimes retained |
| `CELEVENTIC_A14_STRICT=1` on preview | **PASS** (tailnet HTTPS; Guide zh API) |
| Production `:3001` | unchanged `998b841` / `GeUDPVA1srqOZmr7GsAjB` |
| Live www `/dashboard` | still **307** → `https://localhost:3001/api/auth/signin?...` |
| Release A prod deploy | **NOT PERFORMED** — CI artifact on `c1c5b0f6` exists only |
| Media restore / off-host DR | still **BLOCKED** / **NOT IMPLEMENTED** |
| Dirty paths | **~460** (WIP preserved) |

**Recommendation:** still **NO-GO** for production deploy, schema migrate, or traffic switch. Preview integration path is **BUILD VERIFIED** for Assignment 14 synthetic checks only; Gate A + founder approvals still required for Release A on `:3001`.

## 2026-12-22T13:55Z follow-up (origin synced + preview on c1e88f98)

| Item | Evidence |
|---|---|
| Integration origin tip | `f04a05d9` — promote-script `json.loads` fix only vs serving preview |
| Integration CI | [`51068608824`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51068608824) **Success** on `c1e88f98`; [`51072641818`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51072641818) **Success** on `f04a05d9` |
| Preview `:3000` | `c1e88f98dbd7` / `nJPaPoDUN1DI9keYa-RsZ` (CI artifact from run `51068608824`) |
| `CELEVENTIC_A14_STRICT=1` | **PASS** — use **`/api/health` commit** `c1e88f98…`, not `git HEAD`, when HEAD is script-only |
| Production `:3001` | unchanged `998b841` / `GeUDPVA1srqOZmr7GsAjB` |
| Live www `/dashboard` | still **307** → `https://localhost:3001/api/auth/signin?...` |
| Release A | artifact from `c1c5b0f6` / CI `51050977483` only — **no** `:3001` deploy |
| Git push from host | **HTTPS + `gh`** works; **`git@github.com` SSH** needs `ssh-agent` + key |

**Recommendation:** unchanged **NO-GO** for production. Integration preview lane is current through **`c1e88f98` BUILD**. Next founder gate: Release A production promote (isolated artifact, rollback preserved), not integration preview merge.

## 2026-12-22T14:05Z follow-up (Release A staging on `:3020`)

| Item | Evidence |
|---|---|
| Release A staging | BUILD `SRlTceXfHE_Ii4LDSXcmE` on `127.0.0.1:3020`; see [`RELEASE_A_STAGING_EVIDENCE.md`](./RELEASE_A_STAGING_EVIDENCE.md) |
| Auth origin (forwarded `Host: www.celeventic.com`) | Staging **307** → `https://www.celeventic.com/auth/login` — **no localhost** |
| Same probe on live `:3001` | Still **307** → `https://localhost:3001/api/auth/signin` |
| Production cutover | **NOT PERFORMED** |

Gate A **partial:** loopback staging verifies the hotfix behavior; founder Gate A production switch still required.
