# Redis, systemd deploy, and DB rehearsal (NOT APPLIED)

Status: procedures prepared. No production change was made.

## Redis for the live process

Unit: `/etc/systemd/system/celeventic.service`  
App: `/home/celeadmin/apps/celeventic-production`  
Port: 3001

Proposed Environment line (do not apply without approval):

```
Environment=REDIS_URL=redis://127.0.0.1:6379
```

Then: `systemctl daemon-reload` and a founder-approved restart of `celeventic.service` only.

Verify after approval: Redis PING, then one successful password sign-in and one rate-limit response under test.

## systemd deployment procedure (replaces pm2 scripts)

Do not run `scripts/deploy-vps.sh` or `scripts/deploy-production-sqlite.sh`. They target `/var/www/CELEVENTIC` and pm2.

Approved shape (manual, after founder approval):

1. Backup production tree and `prisma/production.db`.
2. Check out the approved commit in a sibling directory or the production tree.
3. `npm ci`, `npx prisma generate` (no migrate unless separately approved).
4. `npm run build` with the production env files already present (do not print secrets).
5. Point the unit `WorkingDirectory` at the prepared tree if using a blue/green path.
6. `systemctl restart celeventic.service` only after approval.
7. Confirm `https://www.celeventic.com/` HTML and `/auth/login`.

Rollback: switch WorkingDirectory / restore previous build and restart the unit.

## Database compatibility rehearsal

Packet: `artifacts/agent-execution/DB_REHEARSAL_APPROVAL.md`  
Status: AWAITING_APPROVAL. NOT APPLIED.

Use a disposable copy of the production SQLite file. Never run against the live file until a second approval.

Closed audits DB-001 / DB-002 remain closed. Do not rehash checksums.
