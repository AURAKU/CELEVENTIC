# Assignment 14 — preview rebuild checklist (`:3000` only)

**Integration HEAD (pushed):** `b9deb0d7` — Guide search `locale` + promote/verifier docs.  
**Serving today (2026-12-22T13:14Z):** CI artifact BUILD `UEhbesGLAmVUhR8N_cR18` / commit `b9deb0d7` on `:3000`. Rollback runtimes kept (`jWJn6bP4bPovVKDtiZUq2`, `qAwRHu…`).  
**STRICT:** `post-rebuild-verify.sh` exit **0** with `CELEVENTIC_EXPECTED_COMMIT=b9deb0d7…`.  
**Production `:3001`:** do not stop, redeploy, or migrate.  
**Current preview process already has** `NEXTAUTH_URL` / `NEXT_PUBLIC_APP_URL` / `CELEVENTIC_PREVIEW_ORIGIN` = `https://celeventic-dev-01.tailb4e137.ts.net:8443`. Keep those values on the rebuilt start.

## 0. Gates

```bash
bash scripts/check-memory-pressure.sh   # swap_used must be ≤ 2048 MiB
cd /home/celeadmin/apps/celeventic-integration && git fetch && git rev-parse HEAD
```

Agent sessions may push via an existing `ssh-agent` socket; passphrase keys need `ssh-add` in an interactive shell.

### 0b. If gate REFUSE on swap (RAM available is often fine)

The Hetzner gate blocks on **swap used** > 2048 MiB, not on available RAM. With ~10 GiB free, founder can reclaim swap on the host (does not stop production `:3001`):

```bash
sync
sudo swapoff /swapfile && sudo swapon /swapfile
bash scripts/check-memory-pressure.sh
```

Optional: stop an unused dev `next-server` on `127.0.0.1:3010` (`celeventic-13a` worktree) after confirming with `ss -tlnp | grep 3010` — may not alone clear the gate.

Last resort (logged): `CELEVENTIC_FOUNDER_AUTHORIZE_SKIP_MEMORY_CHECK=1` + `CELEVENTIC_SKIP_MEMORY_CHECK_REASON=...` + `CELEVENTIC_SKIP_MEMORY_CHECK=1` on `celeventic-controlled-integration-build.sh` only with explicit founder authorization.

## 1. Build artifact (isolated dist)

Prefer the **GitHub CI artifact** when swap gate REFUSE blocks host compile (latest green: [`51062548341`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51062548341) on `b9deb0d7`; prior [`51050846598`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050846598) on `52e048a3` lacked Guide `locale` on `/api/guides/search`):

```bash
export PATH="$HOME/.local/bin:$PATH"
gh auth login   # or GH_TOKEN + gh auth login --with-token
export CELEVENTIC_FOUNDER_AUTHORIZE_PREVIEW_PROMOTE=1
export CELEVENTIC_EXPECTED_COMMIT=b9deb0d7d73d9e6d41fb970266592b4a0c2fedfa
export CELEVENTIC_CI_RUN_ID=51062548341
bash docs/engineering/assignment-14/promote-github-integration-artifact-preview.sh
```

Inner tarball SHA256 (from artifact `SHA256SUMS`): `c76a377cd97119167c78f8da6449cdfbd2df991501be0f51817666924c7607f4`.  
**Note:** stage name discovery uses Python `tarfile` (not `tar | awk`) so `set -o pipefail` does not SIGPIPE mid-promote.

Host compile (only when `scripts/check-memory-pressure.sh` exits 0):

```bash
cd /home/celeadmin/apps/celeventic-integration
export CELEVENTIC_APP_ENV=preview
export CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443
export NEXT_PUBLIC_APP_URL="$CELEVENTIC_PREVIEW_ORIGIN"
export NEXTAUTH_URL="$CELEVENTIC_PREVIEW_ORIGIN"
bash scripts/celeventic-controlled-integration-build.sh
```

Record the `NEXT_DIST_DIR` printed in the build log (unique per run).

## 2. Point systemd preview at new dist + env

Edit `~/.config/systemd/user/celeventic-integration-preview.service`:

- `Environment=NEXT_DIST_DIR=<dist from step 1>`
- `Environment=CELEVENTIC_PREVIEW_MODE=start`
- `Environment=CELEVENTIC_APP_ENV=preview`
- `Environment=CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443`
- `Environment=NEXT_PUBLIC_APP_URL=...` (same HTTPS origin)
- `Environment=NEXTAUTH_URL=...` (same HTTPS origin)

Then:

```bash
systemctl --user daemon-reload
systemctl --user restart celeventic-integration-preview.service
curl -sS http://127.0.0.1:3000/api/health | jq '.build'
```

`build.commit` must match the promoted integration commit (currently `b9deb0d7…`).

## 3. STRICT verification

```bash
CELEVENTIC_A14_STRICT=1 CELEVENTIC_EXPECTED_COMMIT="$(git rev-parse HEAD)" \
  CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443 \
  bash docs/engineering/assignment-14/post-rebuild-verify.sh
```

Exit **0** before BUILD/BROWSER sign-off in the register.

## 4. Browser / device matrix

Register §3 and [`ACCEPTANCE_STATUS.md`](./ACCEPTANCE_STATUS.md): unsigned Save, HTTPS login callback (no `localhost` in `Location`), EN/zh/fr spot checks.

## Current blocker (lab)

Memory gate **REFUSE** when swap_used > 2048 MiB — step 1 must not run until it passes.