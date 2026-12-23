# Release A — loopback staging evidence (`:3020`)

**Captured:** 2026-12-22T14:05Z  
**Production `:3001`:** not restarted, not redeployed.  
**Authorization:** read-only artifact reuse + isolated bind `:3020` only.

## Candidate identity

| Item | Value |
|------|--------|
| SHA | `c1c5b0f62091457156807c9d200b653ad54be973` |
| BUILD_ID | `SRlTceXfHE_Ii4LDSXcmE` |
| CI run | [`51050977483`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050977483) |
| Artifact | `release-a-build-c1c5b0f62091457156807c9d200b653ad54be973` |
| Runtime tree | `/home/celeadmin/apps/celeventic-release-a-998b841/ci-artifacts/runtime-release-a-c1c5b0f62091-SRlTceXfHE_Ii4LDSXcmE` |
| Inner tarball SHA256 (local `SHA256SUMS`) | `b0d226e6bd3d313ee2831823d4fc8945f8982669026c9630c351e0dedf47c1b6` |

## Staging bind (not production)

- **Port:** `127.0.0.1:3020` (reserved; not `:3000` / `:3001`).
- **Env:** production `.env` keys merged with overrides:
  - `NEXTAUTH_URL=https://www.celeventic.com`
  - `NEXT_PUBLIC_APP_URL=https://www.celeventic.com`
  - `DATABASE_URL=file:/tmp/a15-backup-integrity-20261222-1200/production-copy.db` (backup copy, not live `production.db`)
  - `REDIS_URL=redis://127.0.0.1:6379` (local listener; not in the 9-key production `.env` file)
- **Log:** `/home/celeadmin/logs/release-a-staging-3020.log`
- **Health:** `http://127.0.0.1:3020/api/health` → commit `c1c5b0f62091`, BUILD `SRlTceXfHE_Ii4LDSXcmE`

## Unauth redirect comparison (nginx-style forwarded headers)

Probe command pattern:

```bash
curl -sS -o /dev/null -w '%{http_code} %{redirect_url}\n' --max-redirs 0 \
  -H 'Host: www.celeventic.com' -H 'X-Forwarded-Proto: https' -H 'X-Forwarded-Host: www.celeventic.com' \
  "http://127.0.0.1:<port>/dashboard"
```

| Surface | `/dashboard` redirect | `/admin` redirect | localhost leak |
|---------|----------------------|-------------------|----------------|
| **Current production** `:3001` | `https://localhost:3001/api/auth/signin?...` | same pattern | **yes** |
| **Release A staging** `:3020` | `https://www.celeventic.com/auth/login?...` | `https://www.celeventic.com/auth/login?...` | **no** (with forwarded headers) |

Without forwarded headers, Release A staging still emits loopback URLs on `:3020` (expected for raw loopback probes).

## Status labels

| Tier | Status |
|------|--------|
| Artifact identity + boot on `:3020` | **VERIFIED** |
| Auth origin with www forwarded headers on staging | **VERIFIED** |
| Production deploy on `:3001` | **NOT PERFORMED** |
| **PRODUCTION VERIFIED** | **NOT** — live www still localhost |

## Gate A reminder

Staging success does **not** authorize production cutover. Founder Gate A + maintenance window + rollback tree retention still required per [`DEPLOYMENT_RUNBOOK.md`](./DEPLOYMENT_RUNBOOK.md).