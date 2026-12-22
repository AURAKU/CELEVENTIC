# Assignment 14 — preview rebuild checklist (`:3000` only)

**Origin tip (pushed):** `c7cae299` (baseline + verifier artifact; includes HTTPS evidence and A14 source `57c72feb`) on `integration/post-hetzner-migration`  
**Serving today:** older BUILD (`374a01a7` / `qAwRHu0suSgRofd1KSHXb`), restarted 2026-12-21T10:11Z with HTTPS origin env. Rebuild still required for source fixes.  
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

Prefer the **GitHub CI artifact** when swap gate REFUSE blocks host compile (integration run [`51050846598`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050846598) on `52e048a3`):

```bash
export PATH="$HOME/.local/bin:$PATH"
gh auth login   # or GH_TOKEN + gh auth login --with-token
export CELEVENTIC_FOUNDER_AUTHORIZE_PREVIEW_PROMOTE=1
export CELEVENTIC_EXPECTED_COMMIT=52e048a34d64c2972708c5b336ca70d95ddbb15e
bash docs/engineering/assignment-14/promote-github-integration-artifact-preview.sh
```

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

`build.commit` must start with `57c72feb`.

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