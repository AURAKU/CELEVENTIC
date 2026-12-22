#!/usr/bin/env bash
# Controlled integration Next.js build for the 15 GiB Hetzner host.
#
# Founder requirements (16):
#  1. Acquire build lock BEFORE stopping services
#  2. Resource (memory/swap) check before disruptive actions
#  3. Use verified integration systemd lifecycle (user unit), not kill arbitrary :3000
#  4. Confirm service identity + app directory before stop/start
#  5. Prevent auto-restart interference during compile
#  6. Unique candidate NEXT_DIST_DIR
#  7. Preserve last working build
#  8. Failure/interruption recovery
#  9. Restore previous candidate on failure
# 10. Require valid BUILD_ID (fail if missing)
# 11. Verify compile + startup
# 12. Integration health checks
# 13. Record production health before/after (read-only; never modify prod)
# 14. Prevent execution against production
# 15. Inspect lock + memory-pressure scripts (fail if missing/broken)
# 16. No undocumented CELEVENTIC_SKIP_MEMORY_CHECK bypass
#
# Usage:
#   bash scripts/celeventic-controlled-integration-build.sh
#   CELEVENTIC_BUILD_DRY_RECOVERY=1 bash scripts/celeventic-controlled-integration-build.sh
#
# Env:
#   NEXT_DIST_DIR                 default .next-integration-promote-<shortsha>-<utc>
#   NODE_OPTIONS                  default --max-old-space-size=8192
#   NEXT_BUILD_CPUS               default 1
#   CELEVENTIC_PAUSE_3000         default 1
#   CELEVENTIC_VERIFY_STARTUP     default 1
#   CELEVENTIC_HEALTH_URL         default http://127.0.0.1:3010/ (verify port)
#   CELEVENTIC_PROD_HEALTH_URL    default http://127.0.0.1:3001/
#   CELEVENTIC_BUILD_DRY_RECOVERY default 0 — simulate failure after lock+pause
#   CELEVENTIC_SKIP_MEMORY_CHECK  REFUSED unless CELEVENTIC_FOUNDER_AUTHORIZE_SKIP_MEMORY_CHECK=1
#                                 AND CELEVENTIC_SKIP_MEMORY_CHECK_REASON is non-empty (logged).
#
# Lock note: package.json "build" wraps next build in with-next-build-lock.sh (non-reentrant).
# This script acquires that same lock first, then invokes `next build` directly so we do not
# double-flock. Memory check runs here before pause; nested package path is intentionally avoided.
#
# NEVER touches production :3001 / celeventic.service / production WorkingDirectory.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

LOCK_HELPER="$ROOT/scripts/with-next-build-lock.sh"
MEM_HELPER="$ROOT/scripts/check-memory-pressure.sh"
PREVIEW_UNIT="${CELEVENTIC_INTEGRATION_SYSTEMD_UNIT:-celeventic-integration-preview.service}"
EXPECTED_ROOT="/home/celeadmin/apps/celeventic-integration"
PROD_ROOT_HINT="/home/celeadmin/apps/celeventic-production"
BUILD_LOCK="${CELEVENTIC_BUILD_LOCK:-/tmp/celeventic-next-build.lock}"
STATE_DIR="${CELEVENTIC_BUILD_STATE_DIR:-$ROOT/artifacts/weekly-acceptance/controlled-build-state}"
LOG_DIR="${CELEVENTIC_BUILD_LOG_DIR:-$ROOT/artifacts/weekly-acceptance/a04-corrective}"
SHORT_SHA="$(git -C "$ROOT" rev-parse --short HEAD 2>/dev/null || echo nogit)"
UTC_STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
DIST="${NEXT_DIST_DIR:-.next-integration-promote-${SHORT_SHA}-${UTC_STAMP}}"
PREV_LINK="$STATE_DIR/last-working-dist"
PREV_META="$STATE_DIR/last-working-meta.txt"
RUN_LOG="$LOG_DIR/controlled-build-${UTC_STAMP}.log"
PROD_HEALTH_BEFORE="$LOG_DIR/production-health-before-${UTC_STAMP}.txt"
PROD_HEALTH_AFTER="$LOG_DIR/production-health-after-${UTC_STAMP}.txt"
INT_HEALTH="$LOG_DIR/integration-health-${UTC_STAMP}.txt"
PAUSED_UNIT=0
HELD_RESTART=0
BUILD_OK=0

mkdir -p "$STATE_DIR" "$LOG_DIR"

log() { printf '[controlled-build] %s\n' "$*" | tee -a "$RUN_LOG"; }
die() { log "FAIL: $1"; exit "${2:-1}"; }

export NEXT_DIST_DIR="$DIST"
export NEXT_BUILD_CPUS="${NEXT_BUILD_CPUS:-1}"
export NODE_OPTIONS="${NODE_OPTIONS:---max-old-space-size=8192}"

assert_not_production() {
  if [[ "$ROOT" == "$PROD_ROOT_HINT" ]] || [[ "$ROOT" == *"/celeventic-production" ]]; then
    die "REFUSE: cwd looks like production ($ROOT)" 14
  fi
  if [[ "$ROOT" != "$EXPECTED_ROOT" ]]; then
    die "REFUSE: expected WorkingDirectory $EXPECTED_ROOT, got $ROOT" 14
  fi
  case "$DIST" in
    *celeventic-production*) die "REFUSE: NEXT_DIST_DIR points at production path ($DIST)" 14 ;;
  esac
  if systemctl is-active --quiet celeventic.service 2>/dev/null; then
    prod_cwd="$(systemctl show celeventic.service -p WorkingDirectory --value 2>/dev/null || true)"
    if [[ -n "$prod_cwd" && "$prod_cwd" == "$ROOT" ]]; then
      die "REFUSE: this tree is the production WorkingDirectory" 14
    fi
  fi
  log "identity ok: root=$ROOT (not production)"
}

assert_helpers() {
  [[ -f "$LOCK_HELPER" ]] || die "missing lock helper: $LOCK_HELPER" 15
  [[ -f "$MEM_HELPER" ]] || die "missing memory helper: $MEM_HELPER" 15
  bash "$LOCK_HELPER" --dry-check >>"$RUN_LOG" 2>&1 || die "lock helper --dry-check failed" 15
  bash "$MEM_HELPER" --self-test >>"$RUN_LOG" 2>&1 || die "memory helper --self-test failed" 15
  log "helpers ok: lock + memory-pressure"
}

run_memory_check() {
  if [[ "${CELEVENTIC_SKIP_MEMORY_CHECK:-0}" == "1" ]]; then
    if [[ "${CELEVENTIC_FOUNDER_AUTHORIZE_SKIP_MEMORY_CHECK:-0}" != "1" ]]; then
      die "CELEVENTIC_SKIP_MEMORY_CHECK=1 refused without CELEVENTIC_FOUNDER_AUTHORIZE_SKIP_MEMORY_CHECK=1" 16
    fi
    if [[ -z "${CELEVENTIC_SKIP_MEMORY_CHECK_REASON:-}" ]]; then
      die "CELEVENTIC_SKIP_MEMORY_CHECK=1 refused without CELEVENTIC_SKIP_MEMORY_CHECK_REASON" 16
    fi
    log "WARN: memory check SKIPPED by founder authorization reason=${CELEVENTIC_SKIP_MEMORY_CHECK_REASON}"
    return 0
  fi
  bash "$MEM_HELPER" >>"$RUN_LOG" 2>&1 || die "memory pressure check refused the build" 2
  log "memory pressure clear"
}

record_production_health() {
  local out="$1"
  {
    printf 'recorded_at_utc=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    printf 'note=read-only; never stop/start/modify production\n'
    ss -ltnp 2>/dev/null | grep ':3001' || printf 'listener_3001=absent\n'
    systemctl is-active celeventic.service 2>/dev/null || printf 'celeventic.service=unknown\n'
    systemctl show celeventic.service -p ActiveState,SubState,MainPID,WorkingDirectory,FragmentPath --no-pager 2>/dev/null || true
    local url="${CELEVENTIC_PROD_HEALTH_URL:-http://127.0.0.1:3001/}"
    printf 'probe_url=%s\n' "$url"
    curl -sS -o /dev/null -w 'http_code=%{http_code} time_total=%{time_total}\n' --max-time 5 "$url" 2>&1 || printf 'probe_error=1\n'
  } >"$out"
  log "production health recorded -> $out"
}

integration_unit_loaded() {
  systemctl --user show "$PREVIEW_UNIT" -p LoadState --value 2>/dev/null | grep -qx loaded
}

confirm_integration_identity() {
  local wd
  wd="$(systemctl --user show "$PREVIEW_UNIT" -p WorkingDirectory --value 2>/dev/null || true)"
  if [[ -n "$wd" && "$wd" != "$EXPECTED_ROOT" && "$wd" != "$ROOT" ]]; then
    die "REFUSE: unit $PREVIEW_UNIT WorkingDirectory=$wd (expected $EXPECTED_ROOT)" 4
  fi
  local pid cwd
  pid="$(ss -ltnp 2>/dev/null | awk '/:3000/{match($0,/pid=([0-9]+)/,a); print a[1]; exit}')"
  if [[ -n "${pid:-}" ]]; then
    cwd="$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)"
    if [[ -n "$cwd" && "$cwd" != "$ROOT" ]]; then
      die "REFUSE: :3000 pid=$pid cwd=$cwd is not integration ($ROOT)" 4
    fi
    log "identity ok: :3000 pid=$pid cwd=${cwd:-unknown}"
  else
    log "identity ok: no :3000 listener"
  fi
}

pause_integration() {
  [[ "${CELEVENTIC_PAUSE_3000:-1}" == "1" ]] || { log "pause skipped (CELEVENTIC_PAUSE_3000=0)"; return 0; }
  confirm_integration_identity
  if integration_unit_loaded; then
    systemctl --user stop "$PREVIEW_UNIT" >>"$RUN_LOG" 2>&1 || true
    PAUSED_UNIT=1
    if systemctl --user show "$PREVIEW_UNIT" -p Restart --value 2>/dev/null | grep -qiE 'on-failure|always|on-abnormal'; then
      systemctl --user mask "$PREVIEW_UNIT" >>"$RUN_LOG" 2>&1 || true
      HELD_RESTART=1
      log "masked $PREVIEW_UNIT to prevent auto-restart during compile"
    fi
    log "stopped $PREVIEW_UNIT via systemd --user"
  else
    log "NOTE: no systemd --user unit $PREVIEW_UNIT loaded; safest path = confirm cwd/identity then stop only matching :3000"
    local pid cwd
    pid="$(ss -ltnp 2>/dev/null | awk '/:3000/{match($0,/pid=([0-9]+)/,a); print a[1]; exit}')"
    if [[ -n "${pid:-}" ]]; then
      cwd="$(readlink -f "/proc/$pid/cwd" 2>/dev/null || true)"
      if [[ "$cwd" == "$ROOT" ]]; then
        log "stopping integration next-server pid=$pid (no unit; cwd confirmed)"
        kill -TERM "$pid" || true
        sleep 2
      fi
    fi
  fi
}

resume_integration() {
  if [[ "$HELD_RESTART" -eq 1 ]]; then
    systemctl --user unmask "$PREVIEW_UNIT" >>"$RUN_LOG" 2>&1 || true
    HELD_RESTART=0
    log "unmasked $PREVIEW_UNIT"
  fi
  if [[ "$PAUSED_UNIT" -eq 1 ]]; then
    log "unit was paused; not auto-starting (set NEXT_DIST_DIR then: systemctl --user start $PREVIEW_UNIT)"
    PAUSED_UNIT=0
  fi
}

preserve_last_working() {
  local current=""
  if [[ -L "$PREV_LINK" ]]; then
    current="$(readlink -f "$PREV_LINK" 2>/dev/null || true)"
  fi
  if [[ -z "$current" || ! -f "$current/BUILD_ID" ]]; then
    for cand in .next-creative-promote .next-candidate-2003682b .next-preview .next-a01-promote .next-ticket-preview-a01; do
      if [[ -f "$ROOT/$cand/BUILD_ID" ]]; then
        current="$ROOT/$cand"
        break
      fi
    done
  fi
  if [[ -n "$current" && -f "$current/BUILD_ID" ]]; then
    ln -sfn "$current" "$PREV_LINK"
    {
      printf 'path=%s\n' "$current"
      printf 'BUILD_ID=%s\n' "$(tr -d "[:space:]" <"$current/BUILD_ID")"
      printf 'recorded_at_utc=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
    } >"$PREV_META"
    log "preserved last working build -> $current BUILD_ID=$(tr -d "[:space:]" <"$current/BUILD_ID")"
  else
    log "WARN: no prior BUILD_ID candidate found to preserve"
  fi
}

restore_previous_candidate() {
  local prev=""
  if [[ -f "$PREV_META" ]]; then
    prev="$(awk -F= '/^path=/{print substr($0,6); exit}' "$PREV_META")"
  fi
  if [[ -n "${prev:-}" && -f "$prev/BUILD_ID" ]]; then
    log "restoring previous candidate NEXT_DIST_DIR=$prev BUILD_ID=$(tr -d "[:space:]" <"$prev/BUILD_ID")"
    ln -sfn "$prev" "$PREV_LINK"
  else
    log "WARN: no previous candidate to restore"
  fi
}

on_exit() {
  local code=$?
  set +e
  if [[ "$BUILD_OK" -ne 1 ]]; then
    log "recovery: build did not complete successfully (exit=$code)"
    restore_previous_candidate
  fi
  resume_integration
  record_production_health "$PROD_HEALTH_AFTER" || true
  if [[ "$BUILD_OK" -eq 1 ]]; then
    log "SUCCESS dist=$DIST BUILD_ID=$(tr -d "[:space:]" <"$DIST/BUILD_ID" 2>/dev/null || echo missing)"
  else
    log "ENDED with failure; previous candidate pointer restored if available"
  fi
  flock -u 9 2>/dev/null || true
  exit "$code"
}
trap on_exit EXIT
trap 'die "interrupted" 130' INT TERM

assert_not_production
assert_helpers
# Preflight resource gate (before lock). Must refuse before any pause/compile.
run_memory_check
record_production_health "$PROD_HEALTH_BEFORE"
preserve_last_working

log "dist=$DIST cpus=$NEXT_BUILD_CPUS node_options=$NODE_OPTIONS"

# 1 — lock BEFORE stopping services
mkdir -p "$(dirname "$BUILD_LOCK")"
exec 9>"$BUILD_LOCK"
if ! flock -n 9; then
  die "REFUSE: another build holds $BUILD_LOCK" 75
fi
log "acquired build lock $BUILD_LOCK"

# Independent recheck AFTER exclusive lock (race window vs concurrent agents).
# Still before pause/compile. No CELEVENTIC_SKIP_MEMORY_CHECK unless dual founder auth.
log "rechecking memory pressure under held lock"
run_memory_check

pause_integration

if [[ "${CELEVENTIC_BUILD_DRY_RECOVERY:-0}" == "1" ]]; then
  log "DRY RECOVERY: simulating failure after lock+pause"
  die "dry recovery simulation" 42
fi

mkdir -p "$DIST"
log "starting next build (NEXT_DIST_DIR=$DIST) under held lock"
# Invoke next build directly — package.json build would re-acquire non-reentrant flock.
# Preserve nonzero compile failures (redirect, not pipeline).
set +e
npx next build >>"$RUN_LOG" 2>&1
build_rc=$?
set -e
if [[ "$build_rc" -ne 0 ]]; then
  die "next build failed with exit=$build_rc" "$build_rc"
fi

if [[ ! -f "$DIST/BUILD_ID" ]]; then
  die "BUILD_ID missing under $DIST after compile" 10
fi
BUILD_ID_VAL="$(tr -d '[:space:]' <"$DIST/BUILD_ID")"
if [[ -z "$BUILD_ID_VAL" ]]; then
  die "BUILD_ID empty under $DIST" 10
fi
log "compile ok BUILD_ID=$BUILD_ID_VAL"

if [[ "${CELEVENTIC_VERIFY_STARTUP:-1}" == "1" ]]; then
  VERIFY_PORT="${CELEVENTIC_VERIFY_PORT:-3010}"
  log "startup verify on 127.0.0.1:$VERIFY_PORT using $DIST"
  NEXT_DIST_DIR="$DIST" NODE_OPTIONS="${NODE_OPTIONS}" \
    npx next start --hostname 127.0.0.1 --port "$VERIFY_PORT" >>"$RUN_LOG" 2>&1 &
  VERIFY_PID=$!
  ok=0
  code=""
  for _i in $(seq 1 90); do
    code="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 2 "http://127.0.0.1:${VERIFY_PORT}/" 2>/dev/null || true)"
    if [[ "$code" =~ ^(200|301|302|303|307|308)$ ]]; then
      ok=1
      break
    fi
    if ! kill -0 "$VERIFY_PID" 2>/dev/null; then
      break
    fi
    sleep 1
  done
  {
    printf 'verify_port=%s\n' "$VERIFY_PORT"
    printf 'http_code=%s\n' "${code:-none}"
    printf 'BUILD_ID=%s\n' "$BUILD_ID_VAL"
    printf 'ok=%s\n' "$ok"
  } >"$INT_HEALTH"
  kill -TERM "$VERIFY_PID" 2>/dev/null || true
  wait "$VERIFY_PID" 2>/dev/null || true
  [[ "$ok" -eq 1 ]] || die "startup/health verify failed (see $INT_HEALTH)" 12
  log "startup + health verify ok -> $INT_HEALTH"
fi

ln -sfn "$ROOT/$DIST" "$PREV_LINK"
{
  printf 'path=%s\n' "$ROOT/$DIST"
  printf 'BUILD_ID=%s\n' "$BUILD_ID_VAL"
  printf 'recorded_at_utc=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  printf 'git_head=%s\n' "$(git -C "$ROOT" rev-parse HEAD 2>/dev/null || true)"
} >"$PREV_META"

BUILD_OK=1
log "next: export NEXT_DIST_DIR=$DIST && systemctl --user start $PREVIEW_UNIT"
log "then SEPARATE: tsc / next lint / unit tests (skipped lint is not verification)"
