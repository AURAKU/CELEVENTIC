# Systemd release directory layout (Hetzner) — NOT APPLIED

Prepared: 2026-12-14  
Live unit: `celeventic.service` · `WorkingDirectory=/home/celeadmin/apps/celeventic-production` · `ExecStart=npm run start -- --hostname 127.0.0.1 --port 3001`  
Secrets live in `/home/celeadmin/apps/celeventic-production/.env` (not in the unit Environment= list). **`DATABASE_URL` is an absolute `file:/…/prisma/production.db` path.**

## Proposed blue/green prepare path (after founder approval only)

```text
/home/celeadmin/apps/celeventic-production          ← live (998b8415) — do not mutate until cutover
/home/celeadmin/apps/celeventic-release-a1e51151    ← prepare tree for approved tip
/home/celeadmin/apps/celeventic-rollback-998b8415   ← optional frozen copy of current build for rollback
```

### Preserve on prepare (required)

| Asset | How |
|-------|-----|
| Absolute production DB | Do **not** copy into the release tree as the live file. Keep using **`file:/home/celeadmin/apps/celeventic-production/prisma/production.db`** in `.env` for the live cutover. Never point a rehearsal process at this path for write tests. |
| Persistent uploads | Bind or symlink: `public/uploads` → `/home/celeadmin/apps/celeventic-production/public/uploads` (mode `0700` parent preserved). |
| Environment | Copy `.env` from production into the prepare tree; **do not print**. Confirm `DATABASE_URL` remains the absolute production path before cutover. Add `REDIS_URL=redis://127.0.0.1:6379` only after Redis drop-in approval (or set the same key in `.env` / unit drop-in). |
| Rollback build | Before cutover: `cp -a` current production tree (or at least `.next`, `node_modules`, `package-lock.json`, `.celeventic-build-meta.json`) to `celeventic-rollback-998b8415`. Record `git rev-parse HEAD` = `998b8415…`. |

### Prepare commands (approved deploy only — no migrate)

```bash
# 1) Rollback snapshot
cp -a /home/celeadmin/apps/celeventic-production /home/celeadmin/apps/celeventic-rollback-998b8415

# 2) Fresh prepare from approved git tip (example: 52b9f8e6 or a1e51151 — use founder-approved SHA)
git clone --branch release/production-origin-security \
  /home/celeadmin/apps/celeventic-security-origin \
  /home/celeadmin/apps/celeventic-release-prep
# Or: checkout approved SHA in an existing sibling clone
cd /home/celeadmin/apps/celeventic-release-prep
git checkout <APPROVED_SHA>
npm ci
npx prisma generate
# NO prisma migrate deploy for this security slice

# 3) Env + uploads
cp -a /home/celeadmin/apps/celeventic-production/.env ./
# Verify DATABASE_URL absolute path still targets production.db (do not echo value)
rm -rf public/uploads
ln -s /home/celeadmin/apps/celeventic-production/public/uploads public/uploads

# 4) Build
npm run build

# 5) Cutover (only with explicit restart approval)
# Point WorkingDirectory at prepare tree OR rsync prepare → production after stopping briefly
# systemctl restart celeventic.service
```

### Isolated acceptance (never live DB)

Use a disposable SQLite `.backup` of `production.db` and a throwaway `.env` with:

- `DATABASE_URL=file:/tmp/…/production-copy.db` (absolute path to the **copy**)
- `PORT` / `NEXTAUTH_URL` on a free loopback port (e.g. `3025`)
- `REDIS_URL=redis://127.0.0.1:6379` for limiter checks

Do not install Redis drop-in or restart `celeventic.service` for isolation.

### Rollback

1. Restore `WorkingDirectory` to `/home/celeadmin/apps/celeventic-production` or swap back `celeventic-rollback-998b8415`.  
2. Restart only with approval.  
3. Leave live `production.db` alone unless a separate DB restore is approved.  
4. If limiter binary remains without Redis, password sign-in fail-closes — keep Redis or roll back the binary.

## Explicit non-actions this pass

- No clone/rsync into production  
- No `systemctl` restart / `daemon-reload`  
- No live `migrate deploy`  
