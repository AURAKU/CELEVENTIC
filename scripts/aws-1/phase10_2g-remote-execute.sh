#!/usr/bin/env bash
# Phase 10.2G remote execution entrypoint — RUN ON AWS-1 after verify-dev-environment.sh.
# Wraps scripts/phase10_2g-deferred-regression.sh with remote env defaults.
# Does NOT restart Phase 10.2A–F implementation.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"

export CELEWALLET_DATABASE_URL="${CELEWALLET_DATABASE_URL:-postgresql://celewallet_dev:celewallet_dev_local_only@127.0.0.1:5432/celewallet_sandbox?connection_limit=20}"
export REDIS_URL="${REDIS_URL:-redis://127.0.0.1:6379}"
export NODE_ENV="${NODE_ENV:-development}"
export NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET="${NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET:-true}"

echo "[aws-1-10.2g] Using localhost PG/Redis only. Hostinger production untouched."
bash scripts/aws-1/verify-dev-environment.sh
bash scripts/phase10_2g-deferred-regression.sh

echo "[aws-1-10.2g] Preserve outputs under docs/acceptance-evidence/phase10_2/ — do not delete prior evidence."