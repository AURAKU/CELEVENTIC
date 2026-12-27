#!/usr/bin/env bash
# Schema-compatible disposable SQLite init for isolated unit tests.
#
# Source of truth: prisma/integration-test.db (integration only).
# NEVER reads or writes production.db / celeventic-production.
#
# Usage:
#   bash scripts/refresh-isolated-test-dbs.sh              # default commercial + memorybook marks
#   bash scripts/refresh-isolated-test-dbs.sh memorybook
#   bash scripts/refresh-isolated-test-dbs.sh commercial
#   bash scripts/refresh-isolated-test-dbs.sh all
#   CELEVENTIC_ISOLATED_DB_DIR=/tmp/cele-a04-$$ bash scripts/refresh-isolated-test-dbs.sh
#
# After refresh, run tests with DATABASE_URL=file:<mark> matching each suite's DB_MARK.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SOURCE="${CELEVENTIC_SCHEMA_SOURCE_DB:-$ROOT/prisma/integration-test.db}"
DIR="${CELEVENTIC_ISOLATED_DB_DIR:-/tmp}"
SCOPE="${1:-all}"

if [[ ! -f "$SOURCE" && -z "${CELEVENTIC_SCHEMA_SOURCE_DB:-}" && -f "$ROOT/prisma/local-dev.db" ]]; then
  SOURCE="$ROOT/prisma/local-dev.db"
fi
if [[ ! -f "$SOURCE" && -z "${CELEVENTIC_SCHEMA_SOURCE_DB:-}" && -f "$ROOT/prisma/ci.db" ]]; then
  SOURCE="$ROOT/prisma/ci.db"
fi

if [[ ! -f "$SOURCE" ]]; then
  printf 'Missing schema source: %s\n' "$SOURCE" >&2
  exit 1
fi
case "$SOURCE" in
  *production.db*|*celeventic-production*)
    printf 'REFUSE: will not use production DB as schema source (%s)\n' "$SOURCE" >&2
    exit 14
    ;;
esac

mkdir -p "$DIR"

ADMISSION_MARKS=(
  invitation-guest-qr.db
  invitation-guest-duplicate.db
  invitation-guest-revoked.db
  invitation-guest-wrong-event.db
  admission-settings-save.db
  ticket-individual-admit.db
  ticket-refunded-pass.db
  ticket-revoked-pass.db
  ticket-second-gate.db
  ticket-unauthorized-scan.db
  ticket-wrong-event.db
)

COMMERCIAL_MARKS=(
  ticket-individual-admit.db
  ticket-refunded-pass.db
  ticket-revoked-pass.db
  ticket-second-gate.db
  ticket-unauthorized-scan.db
  ticket-wrong-event.db
  ticket-pay-after-failed.db
  ticket-refund-reversal.db
  ticket-sandbox-checkout.db
  ticket-sandbox-security.db
  ticket-settlement-cancelled.db
  ticket-settlement-failed.db
  ticket-settlement-reconcile.db
  ticket-transfer.db
  ticket-http.db
  ticket-journey.db
  ticket-retrieval.db
  ticket-cancel.db
  ticket-seat-hold.db
  ticket-sales-window.db
  ticket-promoter.db
  ticket-last-unit.db
  ticket-hold-expiry.db
  venue-release.db
)

MEMORYBOOK_MARKS=(
  memorybook-foundation.db
  memorybook-draft-restore.db
  memorybook-page-order.db
  memorybook-rejected-tribute.db
  memorybook-tribute-moderation.db
  memorybook-revision-list.db
  memorybook-studio-list.db
  memorybook-media-list.db
)

refresh_one() {
  local mark="$1"
  local path="$DIR/$mark"
  for suffix in "" -wal -shm; do
    rm -f "${path}${suffix}"
  done
  sqlite3 "$SOURCE" "VACUUM INTO '${path}';"
  chmod 600 "$path"
  # Schema sanity: billboard column + memory book table when present in source
  local cols
  cols="$(sqlite3 "$path" "PRAGMA table_info(events);" | grep -c publicBillboardOverride || true)"
  if [[ "$cols" -ne 1 ]]; then
    printf 'Schema check failed for %s (publicBillboardOverride)\n' "$path" >&2
    exit 1
  fi
  if sqlite3 "$SOURCE" "SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_books';" | grep -q 1; then
    sqlite3 "$path" "SELECT 1 FROM sqlite_master WHERE type='table' AND name='memory_books';" | grep -q 1 \
      || { printf 'Schema check failed for %s (memory_books missing)\n' "$path" >&2; exit 1; }
  fi
  printf 'refreshed %s\n' "$path"
}

do_commercial=0
do_memorybook=0
do_admission=0
case "$SCOPE" in
  commercial) do_commercial=1 ;;
  memorybook) do_memorybook=1 ;;
  admission) do_admission=1 ;;
  all|*) do_commercial=1; do_memorybook=1; do_admission=1 ;;
esac

if [[ "$do_admission" -eq 1 ]]; then
  for m in "${ADMISSION_MARKS[@]}"; do refresh_one "$m"; done
fi
if [[ "$do_commercial" -eq 1 ]]; then
  for m in "${COMMERCIAL_MARKS[@]}"; do refresh_one "$m"; done
fi
if [[ "$do_memorybook" -eq 1 ]]; then
  for m in "${MEMORYBOOK_MARKS[@]}"; do refresh_one "$m"; done
fi

printf 'done scope=%s dir=%s source=%s\n' "$SCOPE" "$DIR" "$SOURCE"
