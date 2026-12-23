# 11. Production deployment runbook (prepared, not executed)

**No production deployment is authorized by Assignment 15.** Gate D is a separate founder decision.

## Principles

- Keep `https://www.celeventic.com` and the existing production database.
- Build the new artifact beside the running service.
- One writable production SQLite file.
- One production web process on `:3001` after switch.
- Do not run duplicate payment consumers, webhook workers, or schedulers.
- Do not restore an older database over newer customer writes.
- Do not bypass `scripts/check-memory-pressure.sh`.

## Preconditions (all required)

1. Gate A: Release A published, CI artifact built, auth origin verified on a staging bind **or** an approved equivalent hotfix.
2. CI green on the exact Release B commit; typecheck includes all imported modules.
3. Swap ≤ 2048 MiB and available RAM ≥ 8192 MiB before any compile.
4. Immutable artifact with recorded commit, BUILD_ID, and checksums.
5. Fresh verified DB backup **and** readable media backup restore.
6. Gate B approval if schema migrate is required; migrate only after artifact compatibility is proven.
7. Calling flags remain off. Live money remains gated unless separately approved.
8. Founder Gate C then Gate D in writing.

## Suggested sequence (when authorized)

1. Record production health, BUILD_ID, DB checksum, uploads checksum.
2. Confirm hourly DB backup + restore drill the same day.
3. Place new runtime in a versioned directory. Do not overwrite `/home/celeadmin/apps/celeventic-production` in place without a retained previous tree.
4. Start the candidate on a **loopback spare port** (not `:3001`, not public nginx) against a **copy** of production data first.
5. Run link regression and auth origin checks against the candidate.
6. Maintenance window: stop production web only; keep DB file in place; start new unit on `:3001` with production env (`NEXTAUTH_URL=https://www.celeventic.com`).
7. Confirm nginx still proxies to `:3001`. Confirm `/api/health` commit.
8. Confirm unauth `/dashboard` Location host is `www.celeventic.com`.
9. Keep preview `:3000` / Tailscale `:8443` running and isolated.
10. Gate E acceptance. If fail, execute rollback runbook.

## Estimated downtime

Unknown until a candidate exists. A same-host process switch is likely **minutes**, not proven zero. Do not advertise zero downtime.

## Current capacity note

Compile is **BLOCKED** while swap used exceeds 2048 MiB. This runbook must not be used to force a build.
