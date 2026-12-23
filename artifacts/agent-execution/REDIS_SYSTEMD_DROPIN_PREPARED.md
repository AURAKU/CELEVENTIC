# Redis systemd drop-in for celeventic.service (NOT APPLIED)

Prepared: 2026-12-14  
Status: **file prepared only — do not install or restart without founder approval**

## Isolated Redis verification (this host, no unit change)

| Check | Result |
|-------|--------|
| Reachable | `127.0.0.1:6379` — RESP `PING` → `PONG` |
| Version | Redis 7.4.12 (`executable:/data/redis-server`) |
| Host publish | `ss` shows **127.0.0.1:6379 only** (not 0.0.0.0) |
| Container listener | INFO `bind=*,-::*` with `protected-mode: no` — acceptable only while host NAT stays localhost-only |
| Persistence | `aof_enabled:1`, `rdb_last_bgsave_status:ok` |
| Memory policy | `maxmemory:0`, `maxmemory_policy:noeviction` — recommend a bounded `maxmemory` before production reliance |
| Login limiter (isolated) | `REDIS_URL=redis://127.0.0.1:6379` + `NODE_ENV=production` → `rateLimitHighRisk` backend `redis`, `enforceCredentialsLoginLimit` `{ok:true}` |
| Fail-closed without Redis | unit tests pass on RC tree |

`celeventic.service` Environment keys today (names only): `AUTH_TRUST_HOST`, `CELEVENTIC_WEB_INSTANCES`, `FORCE_RESET_ADMIN_PASSWORD`, `HOSTNAME`, `NEXTAUTH_URL`, `NEXT_PUBLIC_APP_URL`, `NODE_ENV`, `PORT`. **`REDIS_URL` is absent.**

## Proposed drop-in (do not write under /etc until approved)

Path: `/etc/systemd/system/celeventic.service.d/redis.conf`

```ini
[Service]
# Local Redis only. Do not expose Redis on a public interface.
Environment=REDIS_URL=redis://127.0.0.1:6379
```

After founder approval only:

```bash
sudo mkdir -p /etc/systemd/system/celeventic.service.d
# install redis.conf with the contents above
sudo systemctl daemon-reload
# restart celeventic.service only with explicit deploy approval
```

## Recommended Redis hardening (separate from app deploy)

1. Keep host publish on `127.0.0.1` only.  
2. Set a non-zero `maxmemory` and an explicit policy (e.g. `volatile-lru` or `allkeys-lru`) so AOF growth cannot exhaust the host.  
3. Prefer `protected-mode yes` inside the container if bind stays wide; rely on host firewall/NAT either way.  
4. Do not put Redis passwords into git or world-readable unit files.

## Explicit non-actions this pass

- No `daemon-reload`  
- No `systemctl restart celeventic.service`  
- No edit of the live unit under `/etc`  
