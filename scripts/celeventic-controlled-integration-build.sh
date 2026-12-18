#!/usr/bin/env bash
# Controlled integration Next.js build for the 15 GiB Hetzner host.
#
# Goals:
# - Never run concurrent heavy builds (uses scripts/with-next-build-lock.sh).
# - Refuse when RAM/swap pressure is high (scripts/check-memory-pressure.sh).
# - Pause integration :3000 only (never production :3001).
# - Build into an isolated dist dir (default .next-integration-promote).
# - Keep lint/typecheck as SEPARATE steps — skipping lint is not verification.
#
# Usage:
#   bash scripts/celeventic-controlled-integration-build.sh
#   NEXT_DIST_DIR=.next-creative-promote bash scripts/celeventic-controlled-integration-build.sh
#
# Env:
#   NEXT_DIST_DIR                 default .next-integration-promote
#   NODE_OPTIONS                  default --max-old-space-size=8192
#   NEXT_BUILD_CPUS               default 1
#   CELEVENTIC_PAUSE_3000         default 1 (stop integration preview during build)
#   CELEVENTIC_SKIP_MEMORY_CHECK  only when founder-authorized under pressure
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

DIST="${NEXT_DIST_DIR:-.next-integration-promote}"
export NEXT_DIST_DIR="$DIST"
export NEXT_BUILD_CPUS="${NEXT_BUILD_CPUS:-1}"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=8192}"

printf '[controlled-build] dist=%s cpus=%s node_options=%s\n' "$DIST" "$NEXT_BUILD_CPUS" "$NODE_OPTIONS"

if [[ "${CELEVENTIC_PAUSE_3000:-1}" == "1" ]]; then
  pid="$(ss -ltnp 2>/dev/null | awk '/:3000/{match($0,/pid=([0-9]+)/,a); print a[1]; exit}')"
  if [[ -n "${pid:-}" ]]; then
    # Only kill if cwd is integration
    cwd="$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)"
    if [[ "$cwd" == "$ROOT" ]]; then
      printf '[controlled-build] pausing integration next-server pid=%s\n' "$pid"
      kill "$pid" || true
      sleep 2
    else
      printf '[controlled-build] REFUSE: :3000 pid=%s cwd=%s is not integration\n' "$pid" "$cwd" >&2
      exit 3
    fi
  fi
fi

# Never touch production listener
if ss -ltnp 2>/dev/null | grep -q ':3001'; then
  printf '[controlled-build] production :3001 remains up (untouched)\n'
fi

# Do NOT wrap `npm run build` in with-next-build-lock.sh here.
# package.json "build" already acquires that exclusive flock; nesting
# flock -n on the same lock file fails immediately (non-reentrant).
bash "$ROOT/scripts/check-memory-pressure.sh"
npm run build

printf '[controlled-build] BUILD_ID='
cat "$DIST/BUILD_ID" 2>/dev/null || printf 'missing\n'
printf '\n[controlled-build] next steps: restore :3000 with NEXT_DIST_DIR=%s npm run start -- --hostname 127.0.0.1 --port 3000\n' "$DIST"
printf '[controlled-build] then run SEPARATE: tsc / next lint / unit tests (do not treat skipped lint as verification)\n'
