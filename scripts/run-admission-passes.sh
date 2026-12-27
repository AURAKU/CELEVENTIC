#!/usr/bin/env bash
# Run admission service tests with the isolated databases each suite requires.
# Shared-database suites keep the process DATABASE_URL. Isolated suites refuse
# to run unless DATABASE_URL points at their /tmp mark.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

bash "$ROOT/scripts/refresh-isolated-test-dbs.sh" admission

SHARED=(
  src/services/admission/__tests__/offline-package-bounds.test.ts
  src/services/admission/__tests__/conflict-review-list.test.ts
  src/services/admission/__tests__/vendor-access-card.integration.test.ts
  src/services/admission/__tests__/guest-pass.integration.test.ts
)

ISOLATED=(
  "src/services/admission/__tests__/admission-settings-save-guard.test.ts|/tmp/admission-settings-save.db"
  "src/services/admission/__tests__/invitation-guest-duplicate.test.ts|/tmp/invitation-guest-duplicate.db"
  "src/services/admission/__tests__/invitation-guest-revoked.test.ts|/tmp/invitation-guest-revoked.db"
  "src/services/admission/__tests__/invitation-guest-wrong-event.test.ts|/tmp/invitation-guest-wrong-event.db"
  "src/services/admission/__tests__/ticket-individual-admit.test.ts|/tmp/ticket-individual-admit.db"
  "src/services/admission/__tests__/ticket-refunded-pass.test.ts|/tmp/ticket-refunded-pass.db"
  "src/services/admission/__tests__/ticket-revoked-pass.test.ts|/tmp/ticket-revoked-pass.db"
  "src/services/admission/__tests__/ticket-second-gate.test.ts|/tmp/ticket-second-gate.db"
  "src/services/admission/__tests__/ticket-unauthorized-scan.test.ts|/tmp/ticket-unauthorized-scan.db"
  "src/services/admission/__tests__/ticket-wrong-event.test.ts|/tmp/ticket-wrong-event.db"
)

fail=0
npx tsx --test --test-concurrency=1 "${SHARED[@]}" || fail=1

for row in "${ISOLATED[@]}"; do
  file="${row%%|*}"
  db="${row##*|}"
  DATABASE_URL="file:${db}" npx tsx --test --test-concurrency=1 "$file" || fail=1
done

exit "$fail"
