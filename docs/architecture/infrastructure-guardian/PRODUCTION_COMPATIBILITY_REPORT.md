# Production compatibility report

**Date:** 7 December 2026  
**Production baseline:** `998b84157e110792693b12e3f72f402127d695ec`  
**Guardian branch base:** `6bd4b8aae691ef1695c142e61d4bb43d755ecf89`  
**Method:** local git ancestry and blob comparison. Hostinger was not contacted.

## Ancestry

`git merge-base` of the two commits is `998b84157e110792693b12e3f72f402127d695ec`.

`998b8415` is an ancestor of `6bd4b8aa`.

| Direction | Commit count |
|---|---|
| Commits on production that are absent from the guardian base | 0 |
| Commits on the guardian base that are absent from production | 37 |

The 37 commits are the unified-ecosystem train (CeleMe, CelePocket, commerce, ticketing venues, UX shell, and their docs). Merging `fix/infrastructure-guardian` into `main` would publish that train. This patch does not do that.

## Files that are byte-identical

These blobs match at both commits, so a patch against them can apply to production:

- `scripts/deploy-production-sqlite.sh`
- `scripts/deploy-vps.sh`
- `scripts/deploy-celeventic-live.sh`
- `ecosystem.config.js`
- `package.json`
- `package-lock.json`
- `docs/ops/SQLITE-DEPLOYMENT-SAFETY.md`
- `docs/ops/aws-1/AWS1_PRE_PROVISIONING_GATE.md`

Runtime requirement at both commits: `node >= 20.20.2`, 45 runtime dependencies, 16 devDependencies. The lockfile blob is identical.

## Schema

`prisma/schema.prisma` grows from 256,289 bytes to 277,534 bytes. Ten migration directories exist only after production, including CeleMe, CelePocket, commerce, and ticket-venue tables. Those tables are unfinished relative to Hostinger. Infrastructure Guardian does not run them and does not import them.

## Guardian code dependencies

`src/lib/infrastructure-guardian/` imports Node built-ins and its own modules. It does not import unfinished ecosystem services. The new files apply onto `998b8415` as additions.

## Files deliberately not edited

These files differ between the two commits, so editing them would make the guardian commit fail to apply on production:

- `docs/progress/ECOSYSTEM_PROGRESS_REGISTER.md`
- `docs/acceptance/ECOSYSTEM_ACCEPTANCE_MANIFEST.md`
- `docs/architecture/AWS1_TRANSITION_CHECKLIST_2026-12-05.md`

The guardian progress register and this report are the authoritative update for the infrastructure strategy. The ecosystem register remains the product register for the 37-commit train and must not be merged to production as part of this work.

## Proposed integration branch

`fix/infrastructure-guardian` stays based on `6bd4b8aa`. Do not reset it.

After this commit is reviewed, cherry-pick it onto a new branch from `998b8415`:

`fix/infrastructure-guardian-production`

That branch is not created in this change. Creating it is the next controlled step after `git apply --check` against `998b8415` succeeds and the owner accepts the proposal.

## Shared dependencies

The worktree `node_modules` entry is a symlink to the CelePalm checkout's `node_modules`. `package.json` has a `postinstall` that runs Prisma client generation into that shared tree. This phase does not run `npm install`, `npm ci`, or Prisma generate.

## Activation

The patched deploy scripts refuse `/var/www/CELEVENTIC` unless `CELEVENTIC_GUARDIAN_PRODUCTION_DEPLOY=OWNER_APPROVED_PRODUCTION_DEPLOY`. That value is not set. Automatic copying of an older SQLite file over the live database is removed in both scripts.
