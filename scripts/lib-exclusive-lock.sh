#!/usr/bin/env bash
# Portable exclusive advisory lock for Celeventic engineering scripts.
# Linux: util-linux flock. macOS ARM64: Python fcntl.flock on an inherited fd.
# The holder process must keep the fd open for the lock to remain held.
# Do not delete the lock file to "release" it; the kernel releases the lock
# when the holder exits, including after SIGINT, SIGTERM, or SIGKILL.

cele_lock_backend() {
  if command -v flock >/dev/null 2>&1; then
    printf 'flock\n'
  else
    printf 'python-fcntl\n'
  fi
}

cele_try_lock_fd() {
  local fd="${1:?fd required}"
  if command -v flock >/dev/null 2>&1; then
    flock -n "$fd"
    return
  fi
  python3 -c 'import fcntl, sys
fd = int(sys.argv[1])
try:
    fcntl.flock(fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
except BlockingIOError:
    sys.exit(1)
' "$fd"
}

cele_unlock_fd() {
  local fd="${1:?fd required}"
  if command -v flock >/dev/null 2>&1; then
    flock -u "$fd" || true
    return
  fi
  python3 -c 'import fcntl, sys
fd = int(sys.argv[1])
try:
    fcntl.flock(fd, fcntl.LOCK_UN)
except OSError:
    pass
' "$fd" || true
}
