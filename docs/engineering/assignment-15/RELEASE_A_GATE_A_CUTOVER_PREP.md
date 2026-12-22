# Release A — Gate A production cutover prep (not executed)

**Purpose:** Founder checklist to deploy auth hotfix `c1c5b0f6` to **production `:3001`** only after explicit written Gate A approval.  
**This document does not authorize deploy.** Production remained on `998b841` / `GeUDPVA1srqOZmr7GsAjB` when captured.

**Related:** [`RELEASE_A_STAGING_EVIDENCE.md`](./RELEASE_A_STAGING_EVIDENCE.md) · [`RELEASE_A_PUBLICATION.md`](./RELEASE_A_PUBLICATION.md) · [`DEPLOYMENT_RUNBOOK.md`](./DEPLOYMENT_RUNBOOK.md) · [`ROLLBACK_RUNBOOK.md`](./ROLLBACK_RUNBOOK.md)

## 0. Current lab state (2026-12-22)

| Surface | Commit / BUILD | Notes |
|---------|----------------|-------|
| Production `:3001` | `998b841` / `GeUDPVA1srqOZmr7GsAjB` | `celeventic.service`, cwd `celeventic-production` |
| Release A staging `:3020` | `c1c5b0f6` / `SRlTceXfHE_Ii4LDSXcmE` | www redirect **VERIFIED** with forwarded headers |
| Integration preview `:3000` | `c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ` | Independent; do not merge for this hotfix |

## 1. Approvals required (all before cutover)

| # | Gate | Status (2026-12-22) |
|---|------|---------------------|
| A1 | Written founder **Gate A** to touch production `:3001` | **NOT GRANTED** |
| A2 | GitHub artifact for exact SHA `c1c5b0f62091457156807c9d200b653ad54be973` verified (checksum + `build-manifest.json`) | CI [`51050977483`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050977483) **Success**; local tarball SHA in [`RELEASE_A_STAGING_EVIDENCE.md`](./RELEASE_A_STAGING_EVIDENCE.md) |
| A3 | Spare-port auth origin: `/dashboard` + `/admin` → `https://www.celeventic.com/...` with nginx-style forwarded headers | **VERIFIED** on `:3020` |
| A4 | Fresh hourly DB backup + sidecar SHA match same day | See [`BACKUP_RESTORATION.md`](./BACKUP_RESTORATION.md) |
| A5 | BUILD rollback tree for `GeUDPVA1srqOZmr7GsAjB` still present | `/home/celeadmin/backups/celeventic-release-a-GeUDPVA1srqOZmr7GsAjB` |
| A6 | Maintenance window + rollback owner named | **FOUNDER** |
| A7 | No schema migrate (Release A is app-only) | **N/A** — do not run destructive migrations |
| A8 | Preview `:3000` / Tailscale `:8443` stay on integration artifact | **Required** |

## 2. Artifact (download once per cutover attempt)

```bash
export PATH="$HOME/.local/bin:$PATH"
export CELEVENTIC_CI_RUN_ID=51050977483
export CELEVENTIC_EXPECTED_COMMIT=c1c5b0f62091457156807c9d200b653ad54be973
export ARTIFACT_NAME=release-a-build-${CELEVENTIC_EXPECTED_COMMIT}
export DOWNLOAD_DIR=/tmp/celeventic-release-a-artifact-c1c5b0f6
mkdir -p "$DOWNLOAD_DIR"
gh run download "$CELEVENTIC_CI_RUN_ID" --repo AURAKU/CELEVENTIC --name "$ARTIFACT_NAME" --dir "$DOWNLOAD_DIR"
# Verify inner tarball against DOWNLOAD_DIR/SHA256SUMS and build-manifest.json sourceCommit
```

Re-use is acceptable if the verified tree already exists at:

`/home/celeadmin/apps/celeventic-release-a-998b841/ci-artifacts/runtime-release-a-c1c5b0f62091-SRlTceXfHE_Ii4LDSXcmE`

## 3. Pre-cutover evidence (run and save output)

```bash
date -u
curl -sS http://127.0.0.1:3001/api/health | python3 -m json.tool
curl -sS -o /dev/null -w 'www_dashboard %{http_code} %{redirect_url}\n' --max-redirs 0 \
  -H 'Host: www.celeventic.com' https://www.celeventic.com/dashboard
ls -la /home/celeadmin/apps/celeventic-production/prisma/production.db
systemctl is-active celeventic.service
```

Expected pre-cutover defect: www redirect still contains `localhost:3001`.

## 4. Install candidate beside production (do not delete old tree)

Suggested layout:

| Path | Role |
|------|------|
| `/home/celeadmin/apps/celeventic-production` | **Keep** as rollback source checkout (`998b841`) |
| `/home/celeadmin/apps/celeventic-production-runtime-SRlTceXfHE_Ii4LDSXcmE` | New packaged runtime (extract artifact here) |

After extract, repair `node_modules/.bin/next` symlink (see integration [`promote-github-integration-artifact-preview.sh`](../assignment-14/promote-github-integration-artifact-preview.sh)).

**Do not** point `DATABASE_URL` at a backup copy for production. Live file:

`file:/home/celeadmin/apps/celeventic-production/prisma/production.db`

Secrets: continue using host-only `.env` at `/home/celeadmin/apps/celeventic-production/.env` plus any vars required at runtime (`REDIS_URL`, etc.). Do not commit secrets.

Optional final staging on `:3020` against backup copy:

```bash
CELEVENTIC_FOUNDER_AUTHORIZE_RELEASE_A_STAGING=1 \
  bash docs/engineering/assignment-15/stage-release-a-loopback.sh
```

## 5. Cutover (maintenance window — founder + sudo)

Production today uses **systemd** `celeventic.service`:

- `WorkingDirectory=/home/celeadmin/apps/celeventic-production`
- `ExecStart=/usr/bin/npm run start -- --hostname 127.0.0.1 --port 3001`
- Canonical URLs already set: `NEXTAUTH_URL` / `NEXT_PUBLIC_APP_URL` = `https://www.celeventic.com`

Release A ships as a **packaged runtime** (`start-runtime.sh`, bundled `node_modules`, `.next-verify`). Cutover requires a **unit change** (or a controlled symlink swap), not only `git pull` in the old tree.

**Prepared pattern (founder edits unit or drop-in):**

1. Stop web only: `sudo systemctl stop celeventic.service`  
   - Do **not** stop video worker unless a runbook explicitly requires it.  
   - Do **not** copy or restore `production.db`.
2. Point `WorkingDirectory` at the packaged runtime stage directory containing `start-runtime.sh`.
3. Set `ExecStart=/usr/bin/bash start-runtime.sh` (or absolute path).
4. Ensure environment includes: `NODE_ENV=production`, `PORT=3001`, `HOST=127.0.0.1`, `NEXT_DIST_DIR=.next-verify`, live `DATABASE_URL`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `NEXTAUTH_SECRET`, `REDIS_URL`, `AUTH_TRUST_HOST=true`.
5. `sudo systemctl daemon-reload && sudo systemctl start celeventic.service`
6. Confirm nginx still proxies to `127.0.0.1:3001`.

**Preserve** the previous unit snippet and cwd in a dated note for rollback.

## 6. Post-cutover verification (must pass)

```bash
curl -sS http://127.0.0.1:3001/api/health | python3 -m json.tool
# expect commit c1c5b0f6… and BUILD SRlTceXfHE_Ii4LDSXcmE (or successor if re-packaged)

curl -sS -o /dev/null -w 'loopback_dashboard %{http_code} %{redirect_url}\n' --max-redirs 0 \
  -H 'Host: www.celeventic.com' -H 'X-Forwarded-Proto: https' -H 'X-Forwarded-Host: www.celeventic.com' \
  http://127.0.0.1:3001/dashboard

curl -sS -o /dev/null -w 'www_dashboard %{http_code} %{redirect_url}\n' --max-redirs 0 \
  https://www.celeventic.com/dashboard
```

**Pass:** `Location` uses `https://www.celeventic.com/auth/login` (or approved canonical path) — **no** `localhost:3001`.

Signed-in smoke (organizer/admin) on www — **BROWSER VERIFIED** tier, not replaced by curl alone.

## 7. Rollback (if post-cutover fail)

See [`ROLLBACK_RUNBOOK.md`](./ROLLBACK_RUNBOOK.md):

1. `sudo systemctl stop celeventic.service`
2. Restore previous `WorkingDirectory` + `ExecStart` for `998b841` tree
3. `sudo systemctl start celeventic.service`
4. Confirm BUILD_ID `GeUDPVA1srqOZmr7GsAjB`
5. **Do not** restore an older database over live writes

## 8. Explicit non-goals for Release A

- No merge of `integration/post-hetzner-migration` into production for this hotfix.
- No integration preview promote to production.
- No credential rotation unless compromise is proven.
- No Assignment 15 Release B / schema migrate in the same window.

## 9. Status

| Tier | Label |
|------|--------|
| Cutover prep document | **IMPLEMENTED** |
| Gate A production deploy | **NOT IMPLEMENTED** — awaits founder authorization |
| Post-cutover **PRODUCTION VERIFIED** | **NOT** |