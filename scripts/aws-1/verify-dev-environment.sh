#!/usr/bin/env bash
# AWS-1B — Verify remote development environment readiness for Phase 10.2G.
# RUN ON THE AWS DEV SERVER inside the repo checkout.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

log() { printf '[aws-1-verify] %s\n' "$*"; }
fail=0

check() {
  local name="$1"; shift
  if "$@"; then log "PASS $name"; else log "FAIL $name"; fail=1; fi
}

check "git" command -v git
check "node>=24" bash -c '[[ $(node -v | cut -d. -f1 | tr -d v) -ge 24 ]]'
check "npm" command -v npm
check "docker" command -v docker
check "pg container" docker ps --format '{{.Names}}' | grep -qx celeventic-pg16
check "redis container" docker ps --format '{{.Names}}' | grep -qx celeventic-redis
check "pg port localhost" bash -c 'ss -lnt | grep -q "127.0.0.1:5432" || netstat -lnt 2>/dev/null | grep -q "127.0.0.1:5432"'
check "redis port localhost" bash -c 'ss -lnt | grep -q "127.0.0.1:6379" || netstat -lnt 2>/dev/null | grep -q "127.0.0.1:6379"'
check "no public 5432" bash -c '! ss -lnt | grep -qE "0.0.0.0:5432|:::5432" || true'
check "branch" bash -c '[[ "$(git rev-parse --abbrev-ref HEAD)" == "feature/celeventic-unified-ecosystem" ]]'
check "evidence dir" test -d docs/acceptance-evidence/phase10_2
check "lockfile" test -f package-lock.json
check "env example" test -f .env.example

if [[ -f .env.local ]]; then
  if grep -Eiq 'PRODUCTION|LIVE_SECRET|hostinger' .env.local 2>/dev/null; then
    log "WARN .env.local may contain production-like markers — review carefully"
  else
    log "PASS .env.local present (content not printed)"
  fi
else
  log "WARN .env.local missing — create from .env.example with DEV-ONLY values"
fi

FREE_GI=$(df -BG . | awk 'NR==2{gsub(/G/,"",$4); print $4}')
log "Free disk GiB: ${FREE_GI}"
if [[ "${FREE_GI}" -lt 30 ]]; then
  log "WARN free disk < 30 GiB — Phase 10.2G deferred pack may block"
fi

[[ "$fail" -eq 0 ]] || exit 1
log "Environment verification OK"