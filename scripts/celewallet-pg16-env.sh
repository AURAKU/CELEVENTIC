#!/usr/bin/env bash
set -euo pipefail

# Isolated PostgreSQL 16 sandbox provisioning & migration manager for CeleWallet Phase 10.2.
# NEVER touches production databases or SQLite dev.db.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
EXTRACTED_ROOT="${SCRIPT_DIR}/../.data/pg16-root"
if [[ -z "${PG16_BIN:-}" ]]; then
  for candidate in \
    /usr/lib/postgresql/16/bin \
    /usr/local/pgsql/bin \
    /opt/homebrew/opt/postgresql@16/bin \
    /usr/lib/postgresql/17/bin \
    "${EXTRACTED_ROOT}/usr/lib/postgresql/16/bin"; do
    if [[ -x "${candidate}/initdb" ]]; then
      PG16_BIN="${candidate}"
      break
    fi
  done
fi
PG16_BIN="${PG16_BIN:-/opt/homebrew/opt/postgresql@16/bin}"
if [[ -d "${EXTRACTED_ROOT}/usr/lib/postgresql/16/lib" ]]; then
  export LD_LIBRARY_PATH="${EXTRACTED_ROOT}/usr/lib/postgresql/16/lib:${EXTRACTED_ROOT}/usr/lib/x86_64-linux-gnu:${LD_LIBRARY_PATH:-}"
fi
PGDATA="${CELEWALLET_PGDATA:-/tmp/celeventic-pg16-sandbox}"
PGPORT="${CELEWALLET_PGPORT:-55432}"
PGUSER="${CELEWALLET_PGUSER:-celewallet_dev}"
PGDB="${CELEWALLET_PGDB:-celewallet_sandbox}"
PGLOG="${PGDATA}/postgres.log"
MIGRATION_DIR="${SCRIPT_DIR}/../prisma/celewallet-pg/migrations"
PGSHARE="${PG16_SHARE:-}"
if [[ -z "${PGSHARE}" && -d "${EXTRACTED_ROOT}/usr/share/postgresql/16" ]]; then
  PGSHARE="${EXTRACTED_ROOT}/usr/share/postgresql/16"
fi

if [[ ! -x "${PG16_BIN}/initdb" ]]; then
  echo "ERROR: PostgreSQL 16 binaries not found at ${PG16_BIN}" >&2
  exit 1
fi

cmd="${1:-status}"

ensure_init() {
  if [[ ! -f "${PGDATA}/PG_VERSION" ]]; then
    mkdir -p "${PGDATA}"
    if [[ -n "${PGSHARE}" ]]; then
      "${PG16_BIN}/initdb" -D "${PGDATA}" -U "${PGUSER}" --auth=trust --encoding=UTF8 --no-locale -L "${PGSHARE}" >/dev/null
    else
      "${PG16_BIN}/initdb" -D "${PGDATA}" -U "${PGUSER}" --auth=trust --encoding=UTF8 --no-locale >/dev/null
    fi
    cat >> "${PGDATA}/postgresql.conf" <<EOF
listen_addresses = '127.0.0.1'
port = ${PGPORT}
unix_socket_directories = '/tmp'
max_connections = 100
shared_buffers = 64MB
log_min_messages = warning
EOF
  fi
}

case "${cmd}" in
  start)
    ensure_init
    if ! "${PG16_BIN}/pg_ctl" -D "${PGDATA}" status >/dev/null 2>&1; then
      "${PG16_BIN}/pg_ctl" -D "${PGDATA}" -l "${PGLOG}" -w start >/dev/null
    fi
    if ! "${PG16_BIN}/psql" -h 127.0.0.1 -p "${PGPORT}" -U "${PGUSER}" -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='${PGDB}'" | grep -q 1; then
      "${PG16_BIN}/createdb" -h 127.0.0.1 -p "${PGPORT}" -U "${PGUSER}" "${PGDB}"
    fi
    echo "CELEWALLET_DATABASE_URL=postgresql://${PGUSER}@127.0.0.1:${PGPORT}/${PGDB}"
    ;;
  migrate)
    for f in "${MIGRATION_DIR}"/*.sql; do
      echo "Applying $(basename "${f}")..."
      "${PG16_BIN}/psql" -h 127.0.0.1 -p "${PGPORT}" -U "${PGUSER}" -d "${PGDB}" -v ON_ERROR_STOP=1 -f "${f}" >/dev/null
    done
    echo "PostgreSQL 16 CeleWallet migrations applied cleanly."
    ;;
  stop)
    if [[ -d "${PGDATA}" ]] && "${PG16_BIN}/pg_ctl" -D "${PGDATA}" status >/dev/null 2>&1; then
      "${PG16_BIN}/pg_ctl" -D "${PGDATA}" -w stop >/dev/null
    fi
    echo "Stopped isolated PostgreSQL 16 sandbox."
    ;;
  status)
    if [[ -d "${PGDATA}" ]] && "${PG16_BIN}/pg_ctl" -D "${PGDATA}" status >/dev/null 2>&1; then
      echo "RUNNING postgresql://${PGUSER}@127.0.0.1:${PGPORT}/${PGDB}"
    else
      echo "STOPPED"
    fi
    ;;
  reset)
    if [[ -d "${PGDATA}" ]] && "${PG16_BIN}/pg_ctl" -D "${PGDATA}" status >/dev/null 2>&1; then
      "${PG16_BIN}/pg_ctl" -D "${PGDATA}" -w stop >/dev/null
    fi
    rm -rf "${PGDATA}"
    "$0" start
    "$0" migrate
    ;;
  *)
    echo "Usage: $0 {start|migrate|stop|status|reset}" >&2
    exit 1
    ;;
esac
