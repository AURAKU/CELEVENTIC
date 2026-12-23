# Release A status — isolated production authentication hotfix

**Captured at:** 2026-12-18T20:41Z  
**Authorization this pass:** remasure, compile if safe, accept, prepare rollback. **Production deployment was not authorized and was not performed.**

## Candidate identity

| Item | Value |
|---|---|
| Worktree | `/home/celeadmin/apps/celeventic-release-a-998b841` |
| Base commit | `998b84157e110792693b12e3f72f402127d695ec` |
| Candidate git commit | none (hotfix left uncommitted on detached HEAD) |
| Source | exact production checkpoint, not dirty integration HEAD `549ab1fb` |
| Files changed vs checkpoint | `src/middleware.ts`, `src/lib/auth/local-callback-origin.ts` |
| Middleware sha256 | `ddc4522e0144269a748c9b4239793ef9e986b2da4095fde207c2e3e996ec2089` |
| Helper sha256 | `868eb44e20ff5bd2510fcb11457e88a21483a20b3ec25bba9e0d5e24e061e485` |
| Candidate BUILD | **does not exist** |
| Candidate BUILD_ID | none |

The two candidate files still match the prepared Assignment 08 hotfix artifacts byte-for-byte. Integration HEAD middleware was not used. CeleMe, CelePay, CelePalm, landing, icon, avatar, ticketing, and Assignment 09/10 work were not included.

Canonical login path on this checkpoint is already `/auth/login` in NextAuth `pages.signIn`. Live unsigned traffic currently lands on `/api/auth/signin` because production middleware `authorized()` returns false and NextAuth builds that Location from the loopback origin. The hotfix sends unsigned protected routes to `/auth/login` and builds Location through `localRedirectBase`.

## Memory gate and compile

Compile-decision gate `bash scripts/check-memory-pressure.sh` **REFUSE**: available **12279 MiB** (min 8192), swap used **2201 MiB** (max 2048). Exit 1.

A later remasure still refused: available 12214 MiB, swap used 2200 MiB.

Local Next compile was **not** started. The gate was not bypassed. Builds were not retried.

GitHub Actions: existing workflows can compile with placeholder secrets and `NEXT_DIST_DIR=.next-verify`. They cannot be used this pass:

- `ssh -T git@github.com` → `Permission denied (publickey)`
- `gh` is not installed
- Candidate was not pushed
- Commit/push were forbidden this pass
- Production checkpoint CI only triggers on `main`/`master`/PR; integration workflow also covers `integration/post-hetzner-migration`
- Production credentials were not exposed to CI

## Acceptance actually run

| Check | Result | Evidence |
|---|---|---|
| Candidate unit: `localRedirectBase` nginx→www, no localhost login URL | **VERIFIED** 6/6 | `unit-local-redirect-base-this-pass.txt` |
| Checkpoint `safe-next-path` | **VERIFIED** 5/5 | `unit-safe-next-path-this-pass.txt` |
| Checkpoint auth/RBAC/session invalidation unit tests | **VERIFIED** 9/9 | `unit-auth-this-pass.txt` |
| Source review: `/auth/login`, invalid-session gate, admin refusal, invitation/CeleYou first-run paths preserved | **VERIFIED** | candidate `src/middleware.ts` matcher and first-run list |
| Candidate browser: unsigned `/dashboard*` → `https://www.celeventic.com/auth/login` | **BLOCKED** — no candidate BUILD | — |
| Candidate signed-in customer access | **BLOCKED** — no candidate BUILD | — |
| Candidate invalid session / unauthorized browser | **BLOCKED** — no candidate BUILD | — |
| Candidate invitation, ticketing, CeleYou journeys | **BLOCKED** — no candidate BUILD. Source matcher is `/dashboard/:path*`, `/admin/:path*`, `/auth/:path*`, `/vendor/onboarding`. First-run invitation and business-card paths remain allowed. | candidate `src/middleware.ts` |
| Live production unsigned `/dashboard` | still **307** → `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard` | `live-public-probes.txt` |
| Live `/auth/login` | 200 | `live-public-probes.txt` |
| Live `/tickets/guest` | 404 on production BUILD (pre-existing) | `live-public-probes.txt` |

## Production and preview

- Production `:3001` left running. BUILD `GeUDPVA1srqOZmr7GsAjB`, commit `998b841`, PID `3532293`, health 200.
- Preview `:3000` left running. BUILD `je9djNHTy7CCdxEHKfR0Q`, PID `1180151`.
- Production tree was not mutated, stopped, redeployed, or restarted.
- Production working tree still has pre-existing uncommitted `package.json` / `package-lock.json` Prisma pin drift. The candidate was created from the **commit**, not that dirty working tree.
- Production `DATABASE_URL` class is sqlite file. Production is not pointed at sandbox Postgres 55432.

## Rollback readiness

**Procedure documented. Live rollback was not executed.**

- Live BUILD dir: `/home/celeadmin/apps/celeventic-production/.next`
- Verified copy: `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB/.next` (4067 files, BUILD_ID and middleware hashes match)
- Process: `celeventic.service` (`npm run start -- --hostname 127.0.0.1 --port 3001`)
- Hourly DB backup present: `/var/backups/celeventic/database/production-20261218-200008.db`
- Restore steps: `rollback-procedure.md` still match live BUILD_ID `GeUDPVA1srqOZmr7GsAjB`

## Remaining gates before final founder confirmation

1. Memory gate must pass (swap ≤ 2048 MiB) **or** GitHub SSH must be authorized and a candidate compile path approved, without production secrets.
2. Compile this exact candidate into an isolated dist. Record BUILD_ID and checksum.
3. Run candidate-only browser acceptance: unsigned redirects, callback safety, signed-in access, invalid sessions, unauthorized refusal, invitation/ticketing/CeleYou journeys.
4. Present the exact compiled candidate for founder confirmation.
5. Production deploy remains unauthorized until those gates pass **and** the founder confirms that exact candidate.
