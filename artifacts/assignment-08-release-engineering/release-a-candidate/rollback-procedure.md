# Release A rollback procedure

**Do not execute this procedure unless a later authorized production deploy has occurred and rollback is explicitly authorized.**

This pass copied the current production BUILD and verified hashes. It did not stop, restart, or replace production.

## Current production identity (restore target)

| Item | Value |
|---|---|
| Host path | `/home/celeadmin/apps/celeventic-production` |
| BUILD dir | `/home/celeadmin/apps/celeventic-production/.next` |
| BUILD_ID | `GeUDPVA1srqOZmr7GsAjB` |
| Commit | `998b84157e110792693b12e3f72f402127d695ec` |
| Bind | `127.0.0.1:3001` |
| Unit | `celeventic.service` |
| ExecStart | `/usr/bin/npm run start -- --hostname 127.0.0.1 --port 3001` |
| Worker unit | `celeventic-worker.service` |
| Preview | port 3000 — not part of Release A rollback |

Verified BUILD backup:

`/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB/.next`

Key hashes at capture (source = backup):

- `BUILD_ID` `5e798e367f5664b31ef1bd8943ce34db39928dc82098ee556e75ae70dd6b7aa6`
- `celeventic-build-meta.json` `83410943b3714c3737d15f20ab9030530090ef989a0d4bdf176ca1efdfc4cb76`
- `server/src/middleware.js` `36b21ddb9184fc351c1220c0c6cfb41265d5820bf2601524bce22dd466b348b1`

Hourly database backup (separate from BUILD restore):

`/var/backups/celeventic/database/production-20261218-200008.db`  
sha256 `5fb2cc401f5b456c39cb160a2311d59e72e266b2fed28f7f419aaeb792c6b417`

Release A is an application redirect hotfix. Do **not** restore the database unless a later incident independently requires it. Never point production at the sandbox wallet database.

## Restore steps (authorized rollback only)

1. Confirm the backup still reports BUILD_ID `GeUDPVA1srqOZmr7GsAjB` and the hashes above.
2. Stop production only with authorization: `sudo systemctl stop celeventic.service`. Leave preview `:3000` alone.
3. Move the failed candidate dist aside; do not delete it until health is restored.
4. Restore the verified BUILD: `rsync -a --delete /home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB/.next/ /home/celeadmin/apps/celeventic-production/.next/`
5. Confirm `/home/celeadmin/apps/celeventic-production/.next/BUILD_ID` is `GeUDPVA1srqOZmr7GsAjB`.
6. Start production: `sudo systemctl start celeventic.service`. Restart `celeventic-worker.service` only if it was stopped.
7. Verify `curl -sS http://127.0.0.1:3001/api/health` reports buildId `GeUDPVA1srqOZmr7GsAjB`.
8. Re-run `scripts/assignment-08-public-probes.sh`. After restore, unsigned `/dashboard` is expected to return to the pre-hotfix localhost Location until a corrected candidate is deployed.

## What this pass verified without executing rollback

- Production BUILD_ID, meta, and compiled middleware hashes were unchanged after the backup copy.
- Production PID on `:3001` remained `3532293`.
- Health continued to report BUILD `GeUDPVA1srqOZmr7GsAjB`.
- Preview `:3000` remained on BUILD `je9djNHTy7CCdxEHKfR0Q`.
