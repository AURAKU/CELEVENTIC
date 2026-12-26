# P0 authentication incident closeout — 2026-12-26

**Status:** CLOSED (founder-confirmed existing admin and regular user login)  
**Production baseline:** `c8a751845cf9494b75f96b143a36c1a367ed4d62` / `ynOItd0kNsKGxdIM3g4j6`  
**Database:** `/home/celeadmin/apps/celeventic-production/prisma/production.db`  
**Migrations:** 63  
**Full production acceptance:** still subject to remaining assignments; **authentication P0 is closed**

Admin password recovery was **not** reopened. Passwords were **not** reset. Secrets were **not** rotated.

## Root cause

Release `c8a751845cf9` changed high-risk rate limiting from the process `REDIS_URL` client to `getRedisClient()`, which honors **Admin → Integrations Redis**.

Live `api_settings.REDIS` was `isEnabled=0` with no stored secret. Admin disable **ignores** environment `REDIS_URL`. `getRedisClient()` returned `null`. In `NODE_ENV=production`, `rateLimitHighRisk` **fail-closes** before `verifyCredentials`.

Previous working release `26e166bbc5d2` used `import { redis } from "@/lib/redis"` (env URL at process start). The same disabled Admin row did **not** block login.

## Execution path

1. Login form: `signIn("credentials", { identifier, password, redirect: false })`
2. NextAuth `authorize` → `enforceCredentialsLoginLimit` → `rateLimitHighRisk` → `getRedisClient()`
3. Fail-closed threw *Sign-in is temporarily unavailable. Please try again shortly.*
4. `verifyCredentials` (lookup, bcrypt, status) never ran
5. Dummy POST returned 401 with that limiter string, not `CredentialsSignin`
6. Forgot-password returned 503 on the same limiter

## Correction applied (authorized, no restart)

Transactional update, exactly one row (`cmrhu824s02d8latk1qd9ffyb`):

```sql
UPDATE api_settings
SET isEnabled = 1,
    updatedAt = <integer milliseconds>
WHERE provider = 'REDIS' AND isEnabled = 0 AND id = 'cmrhu824s02d8latk1qd9ffyb';
```

Enabled + empty stored secret → environment `REDIS_URL` fills. Cache TTL 5s. No systemd restart.

Rollback snapshot (no secrets): `/home/celeadmin/backups/p0-redis-enable-20261226T013800Z/REDIS_ROLLBACK.json`  
Rollback: set `isEnabled=0` on that row only.

## Evidence

| Check | After correction |
|-------|------------------|
| Dummy credentials | 401 `CredentialsSignin` (not unavailable) |
| Forgot-password (nonexistent `@celeventic.invalid`) | 200 generic message |
| Redis | `PONG`; limiter `INCR` |
| Web / worker | active; health 200; `startedAt` 2026-12-26T00:56:35.002Z unchanged |
| Users vs cutover backup | 22=22 IDs; hashes/roles/status unchanged |
| Financial counts | users 22, wallets 10, payments 40, wallet_tx 20, migrations 63 |
| Founder | eight authentication acceptance checks passed on existing credentials |

## Security posture (locked by tests)

- High-risk auth **must not** silently fall back to in-process memory when Redis is **disabled** or **unreachable**.
- Admin disable remains authoritative. Operational restore is **enable Redis**, not weaken the limiter.
- Env `REDIS_URL` fills **only while Redis is enabled**.

## Regression tests

`src/lib/__tests__/p0-auth-redis-regression.test.ts` plus existing `rate-limit-fail-closed.test.ts`, `redis-runtime.test.ts`, `runtime-precedence.test.ts`, `credentials-login-limit.test.ts`, `auth.test.ts`.
