#!/usr/bin/env bash
# Persistent Hetzner integration preview on 127.0.0.1:3000.
# Serves from NEXT_DIST_DIR (.next-preview) so `next build` writing .next cannot
# overwrite files being served. Does not touch production :3001.
# Does not disable memory/swap gates or force swapoff.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
# shellcheck source=scripts/lib-exclusive-lock.sh
source "$ROOT/scripts/lib-exclusive-lock.sh"

BUILD_LOCK="${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}"
PREVIEW_LOCK="${CELEVENTIC_PREVIEW_LOCK:-/tmp/celeventic-integration-preview.lock}"
DIST_DIR="${NEXT_DIST_DIR:-.next-preview}"
HOST="${CELEVENTIC_PREVIEW_HOST:-127.0.0.1}"
PORT="${CELEVENTIC_PREVIEW_PORT:-3000}"
HEAP_MB="${CELEVENTIC_PREVIEW_HEAP_MB:-2048}"
LOG_DIR="${CELEVENTIC_PREVIEW_LOG_DIR:-/home/celeadmin/logs}"
mkdir -p "$LOG_DIR" "$DIST_DIR"

# If a heavy next build is in progress, delay start (systemd Restart will retry).
# Preview uses a separate distDir, but concurrent compile + build still risks OOM.
if [[ -e "$BUILD_LOCK" ]]; then
  exec 8>"$BUILD_LOCK"
  if ! cele_try_lock_fd 8; then
    printf '[integration-preview] REFUSE: next build holds %s — systemd will retry\n' "$BUILD_LOCK" >&2
    exit 75
  fi
  cele_unlock_fd 8
  exec 8>&-
fi

exec 9>"$PREVIEW_LOCK"
if ! cele_try_lock_fd 9; then
  printf '[integration-preview] REFUSE: preview already running (%s)\n' "$PREVIEW_LOCK" >&2
  exit 75
fi

if ss -tlnH "sport = :${PORT}" 2>/dev/null | grep -q .; then
  printf '[integration-preview] REFUSE: port %s already listening\n' "$PORT" >&2
  exit 2
fi

export NEXT_DIST_DIR="$DIST_DIR"
export NODE_OPTIONS="--max-old-space-size=${HEAP_MB}${NODE_OPTIONS:+ ${NODE_OPTIONS}}"

printf '[integration-preview] root=%s dist=%s heap=%sMiB listen=%s:%s tip=%s\n' \
  "$ROOT" "$DIST_DIR" "$HEAP_MB" "$HOST" "$PORT" "$(git rev-parse --short HEAD 2>/dev/null || echo unknown)"

# Production-mode start only when tip artifact exists under the preview distDir.
if [[ "${CELEVENTIC_PREVIEW_MODE:-dev}" == "start" \
   && -f "$DIST_DIR/BUILD_ID" \
   && -f "$DIST_DIR/celeventic-build-meta.json" ]]; then
  exec npm run start -- --hostname "$HOST" --port "$PORT"
fi

exec node --max-old-space-size="$HEAP_MB" ./node_modules/next/dist/bin/next dev -H "$HOST" -p "$PORT"
