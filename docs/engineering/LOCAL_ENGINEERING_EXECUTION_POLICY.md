# Local engineering execution policy

This policy covers local and CI engineering jobs that share mutable build, test, or lock resources. It extends the existing lock, memory, and isolated-database helpers. It does not replace them.

## Build concurrency

- One heavy Next.js build at a time on a host.
- Acquire `scripts/with-next-build-lock.sh` before `next build`.
- Lock file: `${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}`.
- Owner metadata: `${LOCK}.owner` records pid, start time, cwd, backend, and command.
- Linux uses `flock(1)`. macOS ARM64 uses Python `fcntl.flock` because `flock(1)` is absent.
- A leftover lock *file* is not a held lock. Inspect with `bash scripts/with-next-build-lock.sh --status`.
- Wait up to `CELEVENTIC_BUILD_LOCK_WAIT_SEC` (default 30). If the holder is still live, exit 75 with owner diagnostics.
- Do not delete a lock file, kill an unrelated process, or disable locking to force a build through.
- Memory and swap gates in `scripts/check-memory-pressure.sh` remain in force. Do not skip them without founder authorization.

## Isolated test data

- Local acceptance uses a gitignored SQLite file and loopback Redis.
- CI uses disposable `prisma/ci.db`, GitHub-hosted Postgres, and Redis.
- Do not point tests at production databases, live payment credentials, or shared customer data.
- Suites that open Prisma or Redis must disconnect those clients in `after` hooks.
- Isolated admission suites refuse a shared `DATABASE_URL`. `npm run test:admission-passes` refreshes `/tmp` marks from a non-production schema source and runs each isolated file against its own database.
- PostgreSQL payment-binding and CeleWallet ledger tests require a disposable Postgres instance. Record those results separately from SQLite acceptance.

## Bounded execution and cancellation

- Long suites use `--test-timeout` so a hung assertion fails instead of occupying the host indefinitely.
- Do not use `--test-force-exit` to hide open handles. Fix teardown instead.
- `SIGINT` / `SIGTERM` on the build-lock helper release the advisory lock and remove owner metadata owned by that process.
- After an interrupted job, run `--status` before starting another build. If the recorded owner PID is dead and no process holds the lock, a new acquire is safe. Do not delete the lock file as a first response.

## Overlap

- Do not run a production candidate build while another build holds the lock.
- Preview servers may keep a separate `NEXT_DIST_DIR`. They must not share the dist directory a live build is writing.
- Do not start a third Next.js server on this Mac while `:3000` and `:3010` are already serving acceptance.

## Job status

- Record the candidate commit, command, start and completion times, exit code, and pass/fail/skip counts.
- A green compile is not completion. Interrupted suites remain `NOT VERIFIED` until a fresh bounded rerun finishes.
