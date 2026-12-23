#!/usr/bin/env bash
# Founder-only: boot Release A CI runtime on loopback :3020 for auth-origin checks.
# Does not stop or replace production :3001. Does not mutate production.db.
set -euo pipefail

STAGE="${CELEVENTIC_RELEASE_A_STAGE_DIR:-/home/celeadmin/apps/celeventic-release-a-998b841/ci-artifacts/runtime-release-a-c1c5b0f62091-SRlTceXfHE_Ii4LDSXcmE}"
PROD_ENV="${CELEVENTIC_PRODUCTION_ENV_FILE:-/home/celeadmin/apps/celeventic-production/.env}"
DB_COPY="${CELEVENTIC_STAGING_DATABASE_COPY:-/tmp/a15-backup-integrity-20261222-1200/production-copy.db}"
PORT="${CELEVENTIC_RELEASE_A_STAGING_PORT:-3020}"
LOG="${CELEVENTIC_RELEASE_A_STAGING_LOG:-/home/celeadmin/logs/release-a-staging-${PORT}.log}"

if [[ "${CELEVENTIC_FOUNDER_AUTHORIZE_RELEASE_A_STAGING:-}" != "1" ]]; then
  echo "REFUSE: set CELEVENTIC_FOUNDER_AUTHORIZE_RELEASE_A_STAGING=1" >&2
  exit 2
fi
if [[ "$PORT" == "3000" || "$PORT" == "3001" ]]; then
  echo "REFUSE: reserved port $PORT" >&2
  exit 2
fi
if [[ ! -f "$STAGE/start-runtime.sh" || ! -f "$PROD_ENV" || ! -f "$DB_COPY" ]]; then
  echo "REFUSE: missing stage, production env, or DB copy" >&2
  exit 3
fi

python3 - "$STAGE" <<'PY'
from pathlib import Path
import sys
stage = Path(sys.argv[1])
nb = stage / "node_modules" / ".bin" / "next"
target = stage / "node_modules" / "next" / "dist" / "bin" / "next"
if target.is_file():
    nb.parent.mkdir(parents=True, exist_ok=True)
    if nb.is_symlink() or nb.exists():
        nb.unlink()
    nb.symlink_to("../next/dist/bin/next")
PY

OLD_PID="$(ss -tlnp 2>/dev/null | awk -v p="127.0.0.1:${PORT}" '$0 ~ p {print}' | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1 || true)"
if [[ -n "$OLD_PID" ]]; then
  echo "stopping prior staging pid=$OLD_PID"
  kill -TERM "$OLD_PID" || true
  sleep 2
fi

python3 - "$PROD_ENV" "$STAGE" "$DB_COPY" "$LOG" "$PORT" <<'PY'
import pathlib, subprocess, sys
prod_env, stage, db_copy, log_path, port = sys.argv[1:]

def load_env(path: str) -> dict:
    env = {}
    for line in pathlib.Path(path).read_text().splitlines():
        s = line.strip()
        if not s or s.startswith("#") or "=" not in s:
            continue
        k, v = s.split("=", 1)
        env[k] = v.strip().strip('"').strip("'")
    return env

env = load_env(prod_env)
env.setdefault("REDIS_URL", "redis://127.0.0.1:6379")
env.update(
    NODE_ENV="production",
    NEXT_DIST_DIR=".next-verify",
    PORT=port,
    HOST="127.0.0.1",
    DATABASE_URL=f"file:{db_copy}",
    NEXTAUTH_URL="https://www.celeventic.com",
    NEXT_PUBLIC_APP_URL="https://www.celeventic.com",
    AUTH_TRUST_HOST="true",
)
log = open(log_path, "ab")
proc = subprocess.Popen(
    ["bash", "start-runtime.sh"],
    cwd=stage,
    env=env,
    stdout=log,
    stderr=log,
    start_new_session=True,
)
print("started_pid", proc.pid)
PY

for _ in $(seq 1 40); do
  if curl -sf -m 2 "http://127.0.0.1:${PORT}/api/health" >/dev/null; then
    break
  fi
  sleep 0.5
done

curl -sS -m 8 "http://127.0.0.1:${PORT}/api/health" | python3 -m json.tool

echo "=== redirect probe (forwarded headers) ==="
for path in /dashboard /admin; do
  curl -sS -o /dev/null -w "${path} %{http_code} %{redirect_url}\n" --max-redirs 0 \
    -H 'Host: www.celeventic.com' -H 'X-Forwarded-Proto: https' -H 'X-Forwarded-Host: www.celeventic.com' \
    "http://127.0.0.1:${PORT}${path}"
done