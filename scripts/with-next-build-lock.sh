#!/usr/bin/env bash
# Hold an exclusive flock so only one heavy Next.js build runs on this machine.
#
# Usage, from this repo (npm puts node_modules/.bin on PATH):
#   bash scripts/with-next-build-lock.sh -- next build
#   bash scripts/with-next-build-lock.sh --dry-check
#
# package.json "build" and "build:clean" call this before next build.
# Deploy and acceptance scripts that call `npm run build` take the same lock.
# npm still runs the prebuild hook before this script; that hook only writes
# build metadata. The lock and the memory check both run before next build.
#
# Lock file: ${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}
# A second acquire fails immediately (flock -n). The shell holds the lock
# until the build command exits.
#
# scripts/check-memory-pressure.sh must pass before the command starts.
# That check is skipped when GITHUB_ACTIONS=true, because
# .github/workflows/ci.yml already runs `npm run build` on a GitHub-hosted
# runner and the thresholds are for this 15 GiB host. Set
# CELEVENTIC_SKIP_MEMORY_CHECK=1 to skip on purpose.
#
# --dry-check acquires a private lock and asserts a second flock fails fast.
# It does not run next build and does not read host memory.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCK="${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}"

acquire_exclusive_lock() {
  if command -v flock >/dev/null 2>&1; then
    flock -n 9
    return
  fi
  python3 -c 'import fcntl, sys
try:
    fcntl.flock(9, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit(1)
'
}

dry_check() {
  local dir lock holder
  dir="$(mktemp -d)"
  lock="$dir/lock"
  : >"$lock"
  if command -v flock >/dev/null 2>&1; then
    flock -n "$lock" bash -c 'echo $$ > "'"$dir"'/holder"; sleep 30' &
  else
    python3 -c 'import fcntl, os, sys, time
fd = os.open(sys.argv[1], os.O_RDWR)
fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
open(sys.argv[2], "w").write(str(os.getpid()))
time.sleep(30)
' "$lock" "$dir/holder" &
  fi
  holder=$!
  local i
  for i in $(seq 1 50); do
    [[ -s "$dir/holder" ]] && break
    sleep 0.02
  done
  if [[ ! -s "$dir/holder" ]]; then
    printf '[next-build-lock] FAIL: holder did not acquire the lock\n' >&2
    kill "$holder" 2>/dev/null || true
    wait "$holder" 2>/dev/null || true
    rm -rf "$dir"
    exit 1
  fi
  if command -v flock >/dev/null 2>&1; then
    if flock -n "$lock" -c 'true'; then
      printf '[next-build-lock] FAIL: second acquire succeeded\n' >&2
      kill "$holder" 2>/dev/null || true
      wait "$holder" 2>/dev/null || true
      rm -rf "$dir"
      exit 1
    fi
  elif python3 -c 'import fcntl, os, sys
fd = os.open(sys.argv[1], os.O_RDWR)
try:
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit(1)
' "$lock"; then
    printf '[next-build-lock] FAIL: second acquire succeeded\n' >&2
    kill "$holder" 2>/dev/null || true
    wait "$holder" 2>/dev/null || true
    rm -rf "$dir"
    exit 1
  fi
  printf '[next-build-lock] dry-check ok: second acquire failed fast\n'
  kill "$holder" 2>/dev/null || true
  wait "$holder" 2>/dev/null || true
  rm -rf "$dir"
}

if [[ "${1:-}" == "--dry-check" ]]; then
  dry_check
  exit 0
fi

if [[ "${1:-}" == "--" ]]; then
  shift
fi

if [[ $# -lt 1 ]]; then
  printf '[next-build-lock] ERROR: command required\n' >&2
  exit 2
fi

mkdir -p "$(dirname "$LOCK")"
exec 9>"$LOCK"
if ! acquire_exclusive_lock; then
  printf '[next-build-lock] REFUSE: another build holds %s\n' "$LOCK" >&2
  exit 75
fi

if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then
  printf '[next-build-lock] memory check skipped (GITHUB_ACTIONS)\n'
elif [[ "${CELEVENTIC_SKIP_MEMORY_CHECK:-}" == "1" ]]; then
  printf '[next-build-lock] memory check skipped (CELEVENTIC_SKIP_MEMORY_CHECK=1)\n'
else
  bash "$ROOT/scripts/check-memory-pressure.sh"
fi

"$@"
