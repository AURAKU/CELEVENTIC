# Publish and verify release tip `5cf86ba1` (founder / unlocked agent)

Status: **`52b9f8e6` is on GitHub** (Release security CI **success**).  
**`5cf86ba1` is local only** — one BatchMode push attempt failed (`Permission denied (publickey)`); do not spam retries.

## What must reach GitHub

| Item | Value |
|------|--------|
| Branch | `release/production-origin-security` |
| Security payload | `a1e5115191c540f8664ecda2897480accd060e43` |
| Lockfile + Release security CI tip | `52b9f8e63d9b7d95abc0f35336eefca5a4d85a14` (**on GitHub**, CI green) |
| **Required tip for general CI accept-sqlite** | **`5cf86ba1bb7de129980a2fcba04342fe91e172b3`** |
| Worktree | `/home/celeadmin/apps/celeventic-security-origin` |
| Local vs origin | **ahead 1** (`5cf86ba1`) |

Commits after `52b9f8e6`:

1. `5cf86ba1` — `isolated-sqlite` helper + CI `file:ci.db` provision + `CELEVENTIC_SQLITE_SCHEMA=fresh` for accept-sqlite

## Founder push (passphrase allowed — not BatchMode)

```bash
cd /home/celeadmin/apps/celeventic-security-origin
eval "$(ssh-agent -s)"
ssh-add ~/.ssh/id_ed25519_github_celeventic   # passphrase when prompted
git push origin release/production-origin-security
git ls-remote origin refs/heads/release/production-origin-security
```

Expected remote tip: `5cf86ba1bb7de129980a2fcba04342fe91e172b3`.

## Independent CI verification

### Already green on `52b9f8e6`

- [x] **Release security CI** run [49293333083](https://github.com/AURAKU/CELEVENTIC/actions/runs/49293333083) — success (typecheck, auth, rate-limit, integrity, **build**)

### After push of `5cf86ba1`

- [ ] General **CI** head SHA = `5cf86ba1`
- [ ] `Provision disposable prisma/ci.db` step runs
- [ ] `test:accept-sqlite` with `CELEVENTIC_SQLITE_SCHEMA=fresh` → **12/12**
- [ ] `build` step success

## Local substitute already recorded

- `CELEVENTIC_SQLITE_SCHEMA=fresh npm run test:accept-sqlite` → **12/12 PASS** on security worktree  
- Live HTTP `/`, `/auth/login`, `/auth/forgot-password` → 200  
- Prod DB RO: `celeYouPrimaryCardId` present; live file untouched

## Still no-GO until

1. Remote tip = `5cf86ba1` and general CI green  
2. Founder approves Redis drop-in (`REDIS_SYSTEMD_DROPIN_PREPARED.md`)  
3. Founder approves systemd deploy of **this tip only** (zero migrations)
