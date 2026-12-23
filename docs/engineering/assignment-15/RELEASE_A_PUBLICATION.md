# Release A — independent publication pack

**Captured:** 2026-12-22T11:52Z  
**Pass type:** read-mostly independent preparation  
**Production deploy:** **not authorized** and **not performed**  
**GitHub publication:** **performed** 2026-12-22 after founder corrective authorization to run independent Release A CI. Exact SHA `c1c5b0f62091457156807c9d200b653ad54be973` published to `origin/release/a-auth-hotfix` with a normal non-force push. Dirty packaging files were **not** included.  
**Recommendation:** Release A CI [`51050977483`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050977483) succeeded and produced artifact `release-a-build-c1c5b0f62091457156807c9d200b653ad54be973`. Production deploy remains a **separate** founder gate. Historical sections below that say the branch is unpublished describe the pre-push capture.

Statuses: `VERIFIED` · `IMPLEMENTED — VERIFICATION PENDING` · `PARTIAL` · `BLOCKED` · `NOT IMPLEMENTED` · `NOT APPLICABLE`

This document prepares GitHub publication of the isolated Release A authentication hotfix. It does not authorize a production restart, migrate, credential change, preview rebuild, merge to `main`, or force-push.

## 1. Exact candidate identity

| Item | Value | Status |
|---|---|---|
| Worktree | `/home/celeadmin/apps/celeventic-release-a-998b841` | VERIFIED |
| Local branch | `release/a-auth-hotfix` | VERIFIED |
| Candidate SHA | `c1c5b0f62091457156807c9d200b653ad54be973` | VERIFIED |
| Tree | `5a01c6ec1c7e3e6116c78211cd1b1ff4fb9ed4dc` | VERIFIED |
| Parent | `79bfab3c37787d28797981095649ac95643008fd` | VERIFIED |
| Author / committer | Aura Group Innovative `<celeventic@gmail.com>` | VERIFIED |
| Date | Sat Dec 19 01:22:55 2026 +0000 | VERIFIED |
| Subject | `ci: make Release A packaging fail closed on candidate Prisma and bundled runtime` | VERIFIED |
| Upstream tracking | none (`fatal: no upstream configured`) | VERIFIED |
| Release A BUILD_ID | none | BLOCKED — branch unpublished; CI never ran |
| Production base | `998b84157e110792693b12e3f72f402127d695ec` | VERIFIED ancestor of candidate |
| Production BUILD_ID | `GeUDPVA1srqOZmr7GsAjB` | VERIFIED live `/api/health` |
| Production bind | `127.0.0.1:3001` PID `3532293` | VERIFIED left running |
| Preview bind | `127.0.0.1:3000` PID `2691803` | VERIFIED left running |
| GitHub `main` (HTTPS `ls-remote`) | `2077808a822992b7bba4196fe30c749653223bad` | VERIFIED; **not** the running production process |
| Local stale `origin/main` | `fcef913843be1cd66aa5425a053e76e2533dcef5` | tracking drift; do not treat as live GitHub `main` |

### Commit message (HEAD)

```
ci: make Release A packaging fail closed on candidate Prisma and bundled runtime

The isolated hotfix branch now uses the candidate Prisma CLI, ships a self-contained next-start artifact, and inspects the archive before upload. This does not deploy and does not change main.

Co-authored-by: Grok Build <cursoragent@cursor.com>
```

### Commits on the candidate that are absent from production `998b841`

| SHA | Subject |
|---|---|
| `50aaad4271aba4ebf39b350172ab793809f7ae5d` | `fix(auth): isolate Release A canonical HTTPS login redirects` |
| `a6d12a46aa6d9d964559de48e58efd44769ae8ff` | `test(auth): cover Release A canonical HTTPS redirects and callback refusal` |
| `79bfab3c37787d28797981095649ac95643008fd` | `ci: add isolated Release A runtime packaging and push-triggered candidate workflow` |
| `c1c5b0f62091457156807c9d200b653ad54be973` | `ci: make Release A packaging fail closed on candidate Prisma and bundled runtime` |

Merge-base of candidate and `998b841` is `998b841`. Production checkout `/home/celeadmin/apps/celeventic-production` is `998b841` on `migration/hostinger-production`.

Hotfix source hashes match Assignment 08 artifacts:

| File | SHA-256 |
|---|---|
| `src/middleware.ts` | `ddc4522e0144269a748c9b4239793ef9e986b2da4095fde207c2e3e996ec2089` |
| `src/lib/auth/local-callback-origin.ts` | `868eb44e20ff5bd2510fcb11457e88a21483a20b3ec25bba9e0d5e24e061e485` |

## 2. Worktree cleanliness

Candidate worktree is **not clean**. Dirty files were **left in place**. They were not reverted, staged, or committed.

```
## release/a-auth-hotfix
 M scripts/ci-package-build-artifact.mjs
 M scripts/ci-verify-artifact-portability.mjs
```

| Path | Committed blob at `c1c5b0f6` | Dirty worktree blob |
|---|---|---|
| `scripts/ci-package-build-artifact.mjs` | `5688c0aff0cfd9f6153be02a99e4d4a9f39a83ba` | `56fe36cb5f2535a325d0128b5601213957f7de79` |
| `scripts/ci-verify-artifact-portability.mjs` | `da438a5181a3e681dd3baf9c35bf52657b131c11` | `2b19e4dd385613595ed1c3b29a3f0b0cc43edbef` |

Untracked files: **0**.

A normal `git push` publishes **commits only**. The dirty packaging follow-up would stay local. It restores `node_modules/.bin` relative symlinks after `cpSync` and refuses host-absolute `next` binaries. Founder/parent should decide whether that follow-up is committed as a successor SHA **before** treating the GitHub artifact as portable. This pass does not create that successor.

Candidate `docs/engineering/` is absent. Release A runbooks live in the integration workspace under `docs/engineering/assignment-15/` and Assignment 08 artifacts.

## 3. Isolation verdict vs production `998b841`

**Verdict: isolated authentication hotfix plus Release A CI packaging. No unrelated feature sprawl. No schema migration. No `src/app` or `public/` URL-path change.**

`git diff --stat 998b841..c1c5b0f6`:

```
12 files changed, 1327 insertions(+), 22 deletions(-)
```

| Path | Change | Role |
|---|---|---|
| `src/middleware.ts` | modified | Canonical redirect origin; unsigned protected routes go to `/auth/login` |
| `src/lib/auth/local-callback-origin.ts` | added | Maps loopback Next origin + `X-Forwarded-Host: www.celeventic.com` + `https` to `https://www.celeventic.com` |
| `src/lib/auth/__tests__/local-callback-origin.test.ts` | added | Canonical HTTPS, spoof refusal, loopback smoke, open-redirect checks |
| `.github/workflows/release-a-candidate.yml` | added | Push-triggered candidate compile; `contents: read`; `deploy=false` |
| `scripts/ci-package-build-artifact.mjs` | added | Runtime archive packaging |
| `scripts/ci-provision-disposable-sqlite.mjs` | added | Disposable `prisma/ci.db`; refuses production DB paths |
| `scripts/ci-relocate-runtime.mjs` | added | Relocate baked workspace paths inside the artifact |
| `scripts/ci-verify-artifact-portability.mjs` | added | Extract, start on port 3020, fail on localhost Location leak |
| `scripts/ci-verify-runtime-compat.mjs` | added | Node/Prisma/OS compatibility record |
| `scripts/ci-workspace.mjs` | added | Workspace/out-dir helpers |
| `.env.runtime.template` | added | Host-only runtime names; no live secrets |
| `.gitignore` | modified | Ignore `/ci-artifacts/` |

Absent from the committed range: Prisma schema, migration folders, invitation/CeleYou/NFC/ticket/event pages, admin product features, wallet, messaging.

Permanent customer URL files under `src/app/` and `public/` are unchanged on the candidate. Existing invitation, CeleYou, vendor, NFC, and guest QR **paths** stay as they are on production.

Intended auth Location change after a future authorized deploy:

| Live production today | Candidate source intent |
|---|---|
| `307` `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard` | `https://www.celeventic.com/auth/login?callbackUrl=...` when forwarded host is canonical HTTPS www |
| Same localhost leak on `/admin` and `/vendor/onboarding` | Same canonical `/auth/login` recovery |

That login-path change is part of the isolated hotfix. `/auth/login` already returns **200** on live www. Candidate browser proof waits for a BUILD.

## 4. GitHub branch presence and CI readiness

| Check | Result | Status |
|---|---|---|
| Workflow file on candidate commit | `.github/workflows/release-a-candidate.yml` blob `3107051a1cd47071e4f9355658fedfac8b2125d8` | VERIFIED present |
| Public API `https://api.github.com/repos/AURAKU/CELEVENTIC/branches/release/a-auth-hotfix` | First fetch this pass: **404**. Later unauthenticated calls: **403** rate limit | VERIFIED absent on first probe |
| HTTPS `git ls-remote https://github.com/AURAKU/CELEVENTIC.git refs/heads/release/a-auth-hotfix` | no ref returned | VERIFIED absent |
| `https://github.com/AURAKU/CELEVENTIC/tree/release/a-auth-hotfix` | **404** | VERIFIED absent |
| HTTPS `ls-remote` `main` | `2077808a822992b7bba4196fe30c749653223bad` | VERIFIED |
| HTTPS `ls-remote` `integration/post-hetzner-migration` | `d005215669207ce623d38ba4ea3415872da5f8ad` | VERIFIED |
| `git ls-remote origin` via SSH | `Permission denied (publickey)` | BLOCKED |
| `gh` CLI | not installed | NOT APPLICABLE |
| GitHub Actions run for Release A | none | BLOCKED — branch unpublished |
| Local `next build` on this host | skipped | BLOCKED — memory gate REFUSE |

### Workflow behaviour after a successful push

File: `.github/workflows/release-a-candidate.yml` on `c1c5b0f6`.

- Triggers: `push` to `release/a-auth-hotfix`, and `workflow_dispatch` with required `ref`.
- Permissions: `contents: read`.
- Runner: `ubuntu-24.04`, Node `24.23.0`, Redis 7.
- Placeholder secrets only (`NEXTAUTH_SECRET=ci-placeholder-not-a-real-secret`). Production secrets are unused.
- Steps: checkout exact SHA, `npm ci`, Prisma validate/generate, disposable SQLite, runtime compat, `typecheck`, `test:auth`, `test:app-url`, `npm run build` into `.next-verify`, package with bundled `node_modules`, portability verify on port **3020**, upload `release-a-build-<sha>` for 14 days.
- Final step prints `deploy=false` and `production_secrets_used=false`.

Publication of `c1c5b0f6` starts CI. CI success is **not** proven until that run finishes. The committed packaging scripts omit the uncommitted symlink repair currently sitting dirty in the worktree.

Default-branch `ci.yml` on this candidate still triggers on `main` / `master` / pull request. Pushing `release/a-auth-hotfix` is intended to start `release-a-candidate.yml`. Do not merge the branch to `main` as part of publication.

## 5. Live unauthenticated origin probe (read-only)

Probed 2026-12-22T11:51Z–11:52Z. No credentials used. Production process not restarted.

| Request | Status | Location / body | Status |
|---|---|---|---|
| `GET https://www.celeventic.com/api/health` | 200 | commit `998b84157e11…`, BUILD `GeUDPVA1srqOZmr7GsAjB` | VERIFIED healthy |
| `GET https://www.celeventic.com/dashboard` | **307** | `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard` | **FAIL** origin |
| `GET https://www.celeventic.com/admin` | **307** | `https://localhost:3001/api/auth/signin?callbackUrl=%2Fadmin` | **FAIL** origin |
| `GET https://www.celeventic.com/vendor/onboarding` | **307** | `https://localhost:3001/api/auth/signin?callbackUrl=%2Fvendor%2Fonboarding` | **FAIL** origin |
| `GET https://www.celeventic.com/auth/login` | 200 | login page | VERIFIED |
| `GET https://www.celeventic.com/login` | 307 | `/auth/login` | VERIFIED relative |
| `GET https://www.celeventic.com/api/auth/signin` | 302 | `/auth/login?callbackUrl=https%3A%2F%2Fwww.celeventic.com` | VERIFIED canonical NextAuth origin |
| `GET https://celeventic.com/dashboard` | 301 | `https://www.celeventic.com/dashboard` | VERIFIED apex → www |

The Release A defect remains live. NextAuth providers and CSRF cookies already use `https://www.celeventic.com`. Unsigned middleware Location still uses the loopback origin.

## 6. Local targeted tests (this pass)

No production secrets. No `next build`. Candidate worktree `node_modules` already present.

| Command | Result | Status |
|---|---|---|
| `tsx --test src/lib/auth/__tests__/local-callback-origin.test.ts src/lib/auth/__tests__/safe-next-path.test.ts` | 10/10 pass | VERIFIED source |
| `npm run test:auth` | 26/26 pass | VERIFIED source |
| `npm run test:app-url` | 13/13 pass | VERIFIED source |
| Memory gate `scripts/check-memory-pressure.sh` | `available=7093 MiB` (min 8192); `swap_used=3170 MiB` (max 2048); **REFUSE** | BLOCKED compile |
| Candidate browser acceptance | not run | BLOCKED — no candidate BUILD |
| GitHub CI | not run | BLOCKED — unpublished |

Source tests do not prove the live Location header. Live proof requires a compiled candidate on a spare loopback port, then founder-authorized production deploy.

## 7. Publication commands (founder / parent; this pass did not run them)

Publish the **exact committed SHA**. Do not include dirty worktree files unless a successor commit is separately approved. Use a **normal non-force** push. Do not merge to `main`. Do not push `integration/post-hetzner-migration` as Release A.

### Preflight (local, read-only)

```bash
cd /home/celeadmin/apps/celeventic-release-a-998b841
git rev-parse HEAD
# expect: c1c5b0f62091457156807c9d200b653ad54be973
git rev-parse HEAD^
# expect: 79bfab3c37787d28797981095649ac95643008fd
git log -1 --format='%H %s'
git status -sb
git diff --name-only 998b84157e110792693b12e3f72f402127d695ec..HEAD
git ls-remote https://github.com/AURAKU/CELEVENTIC.git refs/heads/release/a-auth-hotfix
# expect: empty until the first successful publication
```

Confirm dirty packaging files, if still present, are intentionally excluded from this publication.

### SSH probe

```bash
ssh -o BatchMode=yes -T git@github.com
```

This host currently returns `Permission denied (publickey)`. SSH config already uses `~/.ssh/id_ed25519_github_celeventic` with `IdentitiesOnly yes`.

### Normal non-force push (only after founder publication approval and working GitHub write auth)

```bash
cd /home/celeadmin/apps/celeventic-release-a-998b841
git push origin refs/heads/release/a-auth-hotfix:refs/heads/release/a-auth-hotfix
```

Equivalent after upstream exists:

```bash
git push -u origin release/a-auth-hotfix
```

Forbidden: `--force`, `--force-with-lease`, push to `main`, merge to `main`, tag rewrite, production deploy in the same step.

### Post-push verification (read-only)

```bash
git ls-remote https://github.com/AURAKU/CELEVENTIC.git refs/heads/release/a-auth-hotfix
# expect: c1c5b0f62091457156807c9d200b653ad54be973	refs/heads/release/a-auth-hotfix

curl -sS -H 'Accept: application/vnd.github+json' \
  https://api.github.com/repos/AURAKU/CELEVENTIC/branches/release/a-auth-hotfix
# expect: HTTP 200 and commit.sha = c1c5b0f62091457156807c9d200b653ad54be973
```

Then record the GitHub Actions run ID and wait for `release-a-candidate.yml`. A green run produces artifact `release-a-build-c1c5b0f62091457156807c9d200b653ad54be973`. That artifact is still **not** a production deploy.

If the published SHA must become a successor that includes the dirty packaging repair, stop and obtain founder approval of the new exact SHA. Do not silently push a different tip.

## 8. Founder SSH commands if push authentication fails

Current failure mode on this host:

```
git@github.com: Permission denied (publickey).
fatal: Could not read from remote repository.
```

Do **not** replace the existing key unless it is compromised. Add the existing public key to the GitHub account or deploy-key slot that is allowed to write `AURAKU/CELEVENTIC`.

```bash
# Identify the key GitHub must accept (public material only)
ssh-keygen -lf /home/celeadmin/.ssh/id_ed25519_github_celeventic.pub
# 256 SHA256:04pwmeAWJFmNEE0Zypo6+jtZOA/LvcWaihmseSxKvuE celeventic-hetzner-dev (ED25519)

cat /home/celeadmin/.ssh/id_ed25519_github_celeventic.pub
# ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIDTVXXAZwuwV0ukP73AcNxCgEessMpMJMG2i0KFL3wpN celeventic-hetzner-dev

# Confirm SSH uses that key
sed -n '1,5p' /home/celeadmin/.ssh/config
# Host github.com
#   HostName github.com
#   User git
#   IdentityFile ~/.ssh/id_ed25519_github_celeventic
#   IdentitiesOnly yes
```

Founder action in GitHub: **Settings → SSH and GPG keys → New SSH key**, or a repository deploy key **with write access** if publication must stay repo-scoped. Paste the public key above.

After GitHub accepts the key:

```bash
ssh -o BatchMode=yes -T git@github.com
# expect: Hi <account>! You've successfully authenticated...

cd /home/celeadmin/apps/celeventic-release-a-998b841
git rev-parse HEAD
# must still be c1c5b0f62091457156807c9d200b653ad54be973 unless a successor was approved
git push origin refs/heads/release/a-auth-hotfix:refs/heads/release/a-auth-hotfix
```

If write auth remains unavailable, publication stays **BLOCKED**. Do not fall back to a force-push, a `main` merge, or a production-side workaround.

## 9. Rollback notes

Release A is an application redirect hotfix. Database restore is out of scope unless a later incident independently corrupts data.

Current restore target, still live at capture:

| Item | Value |
|---|---|
| Production tree | `/home/celeadmin/apps/celeventic-production` |
| Commit | `998b84157e110792693b12e3f72f402127d695ec` |
| BUILD_ID | `GeUDPVA1srqOZmr7GsAjB` |
| BUILD backup | `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB/.next` |
| Unit | `celeventic.service` on `127.0.0.1:3001` |
| Preview | `:3000` — outside Release A rollback |

Preferred application rollback, **only after an authorized deploy and a separate rollback authorization**:

1. Stop the new production web process only.
2. Restore BUILD `GeUDPVA1srqOZmr7GsAjB` and the previous unit environment.
3. Start `celeventic.service` on `:3001`.
4. Confirm `/api/health` BUILD_ID `GeUDPVA1srqOZmr7GsAjB`.
5. Confirm nginx still serves `https://www.celeventic.com`.
6. Leave the production database as written during the window.

The previous BUILD still has the localhost auth redirect defect. Rollback restores the pre-hotfix customer experience, including that defect.

Full procedures: [`ROLLBACK_RUNBOOK.md`](./ROLLBACK_RUNBOOK.md), [`DEPLOYMENT_RUNBOOK.md`](./DEPLOYMENT_RUNBOOK.md), and `artifacts/assignment-08-release-engineering/release-a-candidate/rollback-procedure.md`.

Do not point production at `integration-test.db`. Do not rotate production auth secrets as a rollback step. Do not reboot the host as rollback. Do not restore an older `.db` over newer customer writes.

## 10. Founder approvals required before production deploy

Publication and production deploy are separate gates. None of the following were granted this pass.

| # | Approval | Why |
|---|---|---|
| 1 | Publish exact SHA `c1c5b0f62091457156807c9d200b653ad54be973` to `origin/release/a-auth-hotfix` with a normal non-force push | Branch is absent; SSH write auth currently fails |
| 2 | Accept or refuse a successor SHA if the dirty packaging repair must ship | Dirty files are local-only today |
| 3 | GitHub SSH write access for the existing public key | `Permission denied (publickey)` |
| 4 | GitHub Actions success on that exact SHA and a downloadable artifact | No Release A BUILD_ID exists |
| 5 | Candidate bind on a **spare loopback port** (not `:3000`, not `:3001`) against non-production data, with unsigned `/dashboard` and `/admin` Location host `www.celeventic.com` | Live www still leaks `https://localhost:3001` |
| 6 | Fresh production BUILD backup verification immediately before any switch | Restore target must still match `GeUDPVA1srqOZmr7GsAjB` |
| 7 | Written Gate A authorization to deploy Release A to production `:3001` | Assignment 15 remains **NO-GO** |
| 8 | Maintenance window and confirmation that preview `:3000` stays isolated | Production restart is otherwise forbidden |
| 9 | Confirmation that production credentials, live payment config, and production DB schema stay unchanged | Release A needs no migrate and no secret rotation |

Until those approvals exist: keep production `:3001` on BUILD `GeUDPVA1srqOZmr7GsAjB`, keep preview `:3000` unrebuilt, and keep `release/a-auth-hotfix` unpublished.

## 11. This-pass hard preservation

- Production PID `3532293`, BUILD `GeUDPVA1srqOZmr7GsAjB`, commit `998b841` remained healthy.
- Preview PID `2691803` remained on `:3000`. Preview was not rebuilt.
- No `next build` on this host. Memory gate was **REFUSE**.
- No GitHub push. No merge to `main`. No force-push.
- No credential, production DB, or systemd change.
- Candidate dirty packaging files were left untouched.
- This publication pack is uncommitted in the integration workspace.

## 2026-12-22T12:12Z follow-up

Sections 1–11 capture the pre-push and publication-in-progress state. After that capture:

| Item | Evidence | Status |
|---|---|---|
| `origin/release/a-auth-hotfix` | `c1c5b0f62091457156807c9d200b653ad54be973` | VERIFIED `ls-remote` |
| Integration origin | `52e048a34d64c2972708c5b336ca70d95ddbb15e` | VERIFIED |
| Release A CI | [`51050977483`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050977483) Success, 11m 37s, no skipped steps | VERIFIED |
| Artifact | `release-a-build-c1c5b0f62091457156807c9d200b653ad54be973` · 1.3 GB · `sha256:a4ba3864ca32d817b75ef69e50042339c8cf1a9fd191a0eea230f1c56bf4c04f` | VERIFIED on GitHub; **not** downloaded here |
| Running Release A BUILD_ID | `SRlTceXfHE_Ii4LDSXcmE` on loopback `:3020` only | **STAGING VERIFIED** — see [`RELEASE_A_STAGING_EVIDENCE.md`](./RELEASE_A_STAGING_EVIDENCE.md) |
| Production www unauth redirects | still `https://localhost:3001` on live `:3001` | **FAIL** until authorized deploy |
| Production deploy | not performed | **NO-GO** without Gate A — prep [`RELEASE_A_GATE_A_CUTOVER_PREP.md`](./RELEASE_A_GATE_A_CUTOVER_PREP.md) |

Keep `:3001` on BUILD `GeUDPVA1srqOZmr7GsAjB` until a separate founder deploy approval. The branch is published; staging proves the hotfix; it is not a live cutover.
