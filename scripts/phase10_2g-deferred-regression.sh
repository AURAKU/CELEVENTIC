#!/usr/bin/env bash
# Phase 10.2G — targeted regression pack for execution once ≥30 GiB free.
# Do NOT run on critically low disk / 8 GB RAM machines without operator approval.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

FREE_GI=$(df -g . | awk 'NR==2{print $4}')
echo "Available GiB (df -g): ${FREE_GI}"
if [[ "${FORCE_LOW_DISK:-}" != "1" ]]; then
  if [[ "${FREE_GI}" -lt 30 ]]; then
    echo "BLOCKED: need ≥30 GiB free (or FORCE_LOW_DISK=1). Aborting resource-intensive pack."
    exit 78
  fi
fi

export CELEWALLET_DATABASE_URL="${CELEWALLET_DATABASE_URL:-postgresql://celewallet_dev@127.0.0.1:55432/celewallet_sandbox?connection_limit=20}"

echo "== Typecheck =="
npm run typecheck

echo "== ESLint =="
npm run lint

echo "== Redis fail-closed =="
npx tsx --test src/lib/__tests__/rate-limit-fail-closed.test.ts

echo "== Ecosystem foundations =="
npx tsx --test src/lib/ecosystem/__tests__/phase1-foundations.test.ts

echo "== CeleWallet PG16 enterprise (30) =="
npx tsx --test src/services/celewallet/__tests__/postgres16-enterprise-acceptance.integration.test.ts

echo "== GHS 100 sandbox demo =="
npx tsx scripts/celewallet-ghs100-e2e-demo.ts

echo "== Profile audit (requires healthy web server; set PLAYWRIGHT_BASE_URL) =="
PLAYWRIGHT_SKIP_WEBSERVER=1 \
  PLAYWRIGHT_BASE_URL="${PLAYWRIGHT_BASE_URL:-http://127.0.0.1:3000}" \
  npx playwright test e2e/celeyou-profile-audit.spec.ts --reporter=line

echo "== CeleWallet browser acceptance (requires built/dev server + PG + Redis) =="
npx tsx scripts/celewallet-browser-acceptance.ts

echo "Deferred regression pack completed."
