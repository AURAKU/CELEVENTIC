#!/usr/bin/env bash
# Hold an exclusive lock so only one heavy Next.js build runs on this machine.
#
# Usage, from this repo (npm puts node_modules/.bin on PATH):
#   bash scripts/with-next-build-lock.sh -- next build
#   bash scripts/with-next-build-lock.sh --dry-check
#   bash scripts/with-next-build-lock.sh --status
#
# package.json "build" and "build:clean" call this before next build.
# Deploy and acceptance scripts that call `npm run build` take the same lock.
# npm still runs the prebuild hook before this script; that hook only writes
# build metadata. The lock and the memory check both run before next build.
#
# Lock file: ${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}
# Owner metadata: ${LOCK}.owner
# Linux uses flock(1). macOS ARM64 has no flock(1); this script uses Python
# fcntl.flock on the inherited descriptor. A leftover lock *file* is not a
# held lock. The kernel releases the advisory lock when the holder exits.
#
# CELEVENTIC_BUILD_LOCK_WAIT_SEC  default 30
#   Bounded wait for a live holder. Set 0 to fail immediately.
# A second acquire that still cannot take the lock exits 75 and prints the
# recorded owner, whether that PID is alive, and any process with the file open.
#
# scripts/check-memory-pressure.sh must pass before the command starts.
# That check is skipped when GITHUB_ACTIONS=true, because
# .github/workflows/ci.yml already runs `npm run build` on a GitHub-hosted
# runner and the thresholds are for this 15 GiB host. Set
# CELEVENTIC_SKIP_MEMORY_CHECK=1 to skip on purpose.
#
# --dry-check acquires a private lock and asserts a second acquire fails fast.
# It does not run next build and does not read host memory.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
# shellcheck source=scripts/lib-exclusive-lock.sh
source "$ROOT/scripts/lib-exclusive-lock.sh"

LOCK="${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}"
OWNER="${LOCK}.owner"
WAIT_SEC="${CELEVENTIC_BUILD_LOCK_WAIT_SEC:-30}"
HELD_LOCK=0

owner_pid() {
  if [[ -f "$OWNER" ]]; then
    awk -F= '/^pid=/{print $2; exit}' "$OWNER"
  fi
}

pid_alive() {
  local pid="${1:-}"
  [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

print_status() {
  local pid alive holders
  printf '[next-build-lock] lock=%s backend=%s\n' "$LOCK" "$(cele_lock_backend)"
  if [[ -f "$LOCK" ]]; then
    printf '[next-build-lock] lock_file=present\n'
  else
    printf '[next-build-lock] lock_file=absent\n'
  fi
  if [[ -f "$OWNER" ]]; then
    printf '[next-build-lock] owner_file=%s\n' "$OWNER"
    sed 's/^/[next-build-lock] owner./' "$OWNER"
    pid="$(owner_pid)"
    if pid_alive "$pid"; then
      alive=yes
    else
      alive=no
    fi
    printf '[next-build-lock] owner_pid_alive=%s\n' "$alive"
  else
    printf '[next-build-lock] owner_file=absent\n'
  fi
  holders="$(lsof -t "$LOCK" 2>/dev/null | tr '\n' ' ' | sed 's/[[:space:]]*$//' || true)"
  if [[ -n "$holders" ]]; then
    printf '[next-build-lock] processes_with_lock_file_open=%s\n' "$holders"
  else
    printf '[next-build-lock] processes_with_lock_file_open=none\n'
  fi
}

write_owner() {
  local cmd
  cmd="$(printf '%q ' "$@")"
  umask 022
  cat >"$OWNER" <<EOF
pid=$$
ppid=$PPID
started_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)
cwd=$(pwd)
backend=$(cele_lock_backend)
cmd=${cmd}
EOF
}

clear_owner_if_ours() {
  local pid
  pid="$(owner_pid || true)"
  if [[ "$pid" == "$$" ]]; then
    rm -f "$OWNER"
  fi
}

release_lock() {
  if [[ "$HELD_LOCK" -eq 1 ]]; then
    clear_owner_if_ours
    cele_unlock_fd 9
    HELD_LOCK=0
  fi
}

acquire_exclusive_lock() {
  if ! cele_try_lock_fd 9; then
    return 1
  fi
  HELD_LOCK=1
  return 0
}

wait_for_lock() {
  local deadline now
  if acquire_exclusive_lock; then
    return 0
  fi
  if [[ "$WAIT_SEC" -le 0 ]]; then
    return 1
  fi
  printf '[next-build-lock] WAIT: %s is held; waiting up to %ss\n' "$LOCK" "$WAIT_SEC" >&2
  print_status >&2
  deadline=$((SECONDS + WAIT_SEC))
  while true; do
    now=$SECONDS
    if (( now >= deadline )); then
      return 1
    fi
    sleep 0.5
    if acquire_exclusive_lock; then
      printf '[next-build-lock] acquired after wait\n' >&2
      return 0
    fi
  done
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

if [[ "${1:-}" == "--status" ]]; then
  print_status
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
trap 'release_lock' EXIT
trap 'release_lock; exit 130' INT
trap 'release_lock; exit 143' TERM

if ! wait_for_lock; then
  printf '[next-build-lock] REFUSE: another build holds %s\n' "$LOCK" >&2
  print_status >&2
  exit 75
fi

write_owner "$@"
printf '[next-build-lock] acquired pid=%s backend=%s lock=%s\n' "$$" "$(cele_lock_backend)" "$LOCK"

if [[ "${GITHUB_ACTIONS:-}" == "true" ]]; then
  printf '[next-build-lock] memory check skipped (GITHUB_ACTIONS)\n'
elif [[ "${CELEVENTIC_SKIP_MEMORY_CHECK:-}" == "1" ]]; then
  printf '[next-build-lock] memory check skipped (CELEVENTIC_SKIP_MEMORY_CHECK=1)\n'
else
  bash "$ROOT/scripts/check-memory-pressure.sh"
fi

set +e
"$@"
cmd_status=$?
set -e
exit "$cmd_status"
