#!/usr/bin/env bash
# Portable build-lock acceptance: Darwin python-fcntl and Linux flock.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
HELPER="$ROOT/scripts/with-next-build-lock.sh"
WORKDIR="$(mktemp -d)"
LOCK="$WORKDIR/celeventic-next-build.lock"
HOLDER_PID=""

cleanup() {
  if [[ -n "$HOLDER_PID" ]] && kill -0 "$HOLDER_PID" 2>/dev/null; then
    kill "$HOLDER_PID" 2>/dev/null || true
    wait "$HOLDER_PID" 2>/dev/null || true
  fi
  rm -rf "$WORKDIR"
}
trap cleanup EXIT

fail() {
  printf '[next-build-lock-test] FAIL: %s\n' "$1" >&2
  exit 1
}

export CELEVENTIC_BUILD_LOCK="$LOCK"
export CELEVENTIC_SKIP_MEMORY_CHECK=1
export CELEVENTIC_BUILD_LOCK_WAIT_SEC=0

bash "$HELPER" --dry-check >/dev/null || fail "dry-check"

# A leftover lock file with no holder must not block a new acquire.
: >"$LOCK"
bash "$HELPER" -- true || fail "stale lock file blocked acquire"
[[ ! -f "${LOCK}.owner" ]] || fail "owner metadata remained after successful command"

# Live holder must refuse a second acquire and report the owner.
CELEVENTIC_BUILD_LOCK_WAIT_SEC=0 bash "$HELPER" -- bash -c 'echo $$ > "'"$WORKDIR"'/holder.pid"; sleep 20' &
HOLDER_PID=$!
for _ in $(seq 1 50); do
  [[ -s "$WORKDIR/holder.pid" ]] && break
  sleep 0.05
done
[[ -s "$WORKDIR/holder.pid" ]] || fail "holder did not start"
set +e
CELEVENTIC_BUILD_LOCK_WAIT_SEC=0 bash "$HELPER" -- true >"$WORKDIR/refuse.out" 2>"$WORKDIR/refuse.err"
refuse_status=$?
set -e
[[ "$refuse_status" -eq 75 ]] || fail "second acquire exited $refuse_status, expected 75"
grep -q 'REFUSE: another build holds' "$WORKDIR/refuse.err" || fail "missing refuse diagnostic"
grep -q 'owner.pid=' "$WORKDIR/refuse.err" || fail "missing owner pid diagnostic"
kill "$HOLDER_PID"
wait "$HOLDER_PID" 2>/dev/null || true
HOLDER_PID=""

# Interrupted holder must release the advisory lock.
CELEVENTIC_BUILD_LOCK_WAIT_SEC=0 bash "$HELPER" -- bash -c 'echo $$ > "'"$WORKDIR"'/interrupt.pid"; sleep 20' &
HOLDER_PID=$!
for _ in $(seq 1 50); do
  [[ -s "$WORKDIR/interrupt.pid" ]] && break
  sleep 0.05
done
[[ -s "$WORKDIR/interrupt.pid" ]] || fail "interrupt holder did not start"
kill -TERM "$HOLDER_PID"
wait "$HOLDER_PID" 2>/dev/null || true
HOLDER_PID=""
CELEVENTIC_BUILD_LOCK_WAIT_SEC=0 bash "$HELPER" -- true || fail "lock remained held after SIGTERM"

# Bounded wait must succeed once the holder exits.
CELEVENTIC_BUILD_LOCK_WAIT_SEC=0 bash "$HELPER" -- bash -c 'sleep 1' &
HOLDER_PID=$!
sleep 0.1
CELEVENTIC_BUILD_LOCK_WAIT_SEC=5 bash "$HELPER" -- true || fail "bounded wait did not acquire after holder exit"
wait "$HOLDER_PID" 2>/dev/null || true
HOLDER_PID=""

printf '[next-build-lock-test] ok backend=%s\n' "$(
  # shellcheck source=scripts/lib-exclusive-lock.sh
  source "$ROOT/scripts/lib-exclusive-lock.sh"
  cele_lock_backend
)"
