#!/usr/bin/env bash
# Read-only public and health probes. Does not sign in, pay, or read private data.
set -euo pipefail
BASE="${1:-https://www.celeventic.com}"
OUT="${2:-}"

probe() {
  local path="$1"
  local url="${BASE}${path}"
  local headers
  headers="$(mktemp)"
  local code
  code="$(curl -sS -D "$headers" -o /dev/null -w '%{http_code}' --max-redirs 0 "$url" || true)"
  local location
  location="$(awk 'BEGIN{IGNORECASE=1} /^location:/ {sub(/\r/,""); print substr($0,11); exit}' "$headers")"
  rm -f "$headers"
  printf '%s %s %s\n' "$code" "$path" "${location:-}"
}

{
  echo "base=$BASE"
  echo "captured_at=$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  probe /api/health
  probe /
  probe /auth/login
  probe /discover
  probe /dashboard
  probe /dashboard/messages
  probe /dashboard/celepay
  probe /dashboard/celeid/celepalm
  probe /admin
  probe /invite/assignment-08-missing-token
  probe /tickets/guest
  probe /card/ama-serwaa
  probe /c/demo-ama-serwaa
} | tee ${OUT:+"$OUT"}
