# Publish and verify release tip `e9af3102` (founder / unlocked agent)

Status: **not published from this host** — SSH BatchMode → `Permission denied (publickey)` on deploy key (passphrase retained by design).

## What must reach GitHub

| Item | Value |
|------|--------|
| Branch | `release/production-origin-security` |
| Security payload | `a1e5115191c540f8664ecda2897480accd060e43` |
| **Published payload** | `a1e5115191c540f8664ecda2897480accd060e43` (on GitHub) |
| **Required tip for CI + no-downgrade** | `52b9f8e63d9b7d95abc0f35336eefca5a4d85a14` |
| Worktree | `/home/celeadmin/apps/celeventic-security-origin` |
| Local vs origin | **ahead 3** at last check |

Commits after published `a1e51151` on that branch:

1. `15223881` — CI on `release/production-origin-security` + `release-security-ci.yml` + `workflow_dispatch`
2. `e9af3102` — typecheck-safe `app-url` tests (origin-pin)
3. `52b9f8e6` — lockfile `next@15.5.29` + `next-auth@4.24.15` (match running production; avoid downgrade)

## Founder push (passphrase allowed — not BatchMode)

```bash
cd /home/celeadmin/apps/celeventic-security-origin
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519_github_celeventic   # passphrase when prompted
git push origin release/production-origin-security
git ls-remote origin refs/heads/release/production-origin-security
```

Expected remote tip: `52b9f8e63d9b7d95abc0f35336eefca5a4d85a14`.

## Independent CI verification (not integration CI #122)

After push, GitHub must run **Release security CI** (`.github/workflows/release-security-ci.yml`) on `e9af3102`.

Manual trigger if needed: GitHub → Actions → **Release security CI** → **Run workflow** → branch `release/production-origin-security`.

Checklist:

- [ ] Workflow run head SHA = `e9af3102`
- [ ] Job `security-release` conclusion = success
- [ ] Steps include: `typecheck`, `test:auth`, `test:app-url`, `rate-limit-fail-closed`, `test:integrity`, `build`

Unauthenticated API from this server may hit rate limits; use GitHub UI or authenticated `gh` as founder.

## Local substitute when push/CI unavailable

See `artifacts/agent-execution/security-rc-smoke-20261214/SUMMARY.txt` and any `release-security-ci-local-*` summary under `/tmp/` on the Hetzner host (logs not committed).

## Integration branch artifacts (separate)

Gate docs live on `integration/post-hetzner-migration` at `561b8c6d` (may also need push after `ssh-add`).

## Still no-GO until

1. Remote tip = `e9af3102` and Release security CI green  
2. Founder approves Redis drop-in (`REDIS_SYSTEMD_DROPIN_PREPARED.md`)  
3. Founder approves systemd deploy of **this tip only** (zero migrations)