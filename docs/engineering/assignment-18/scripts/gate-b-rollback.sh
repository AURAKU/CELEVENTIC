#!/usr/bin/env bash
# Gate B rollback / recovery.
# HARD RULE: an older database must NOT be automatically restored after new
# customer or financial transactions have occurred, or after writes reopened.
#
# Authorized Release B identity if this rollback is later used after cutover:
#   commit e2518b707a5d7a5acca06dbabd20c445c9ee59f4
#   BUILD_ID 2zVi4Pdq32YKYfmRt_cjr
#   artifact SHA-256 f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8
# Gate A BUILD UmflPCxFWV_iMjl7_kGb_ is unsafe against schema 61.
#
# Required:
#   CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B_ROLLBACK=1
#
# This script never writes production .env and never touches preview :3000.

set -euo pipefail
set -E
shopt -s inherit_errexit

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=gate-b-lib.sh
source "$SCRIPT_DIR/gate-b-lib.sh"

PROD=/home/celeadmin/apps/celeventic-production
PROD_DB="$PROD/prisma/production.db"
GATE_A_DROPIN=/etc/systemd/system/celeventic.service.d/gate-a-release-a.conf
GATE_B_WEB_DROPIN=/etc/systemd/system/celeventic.service.d/gate-b-release-b.conf
GATE_B_WORKER_DROPIN=/etc/systemd/system/celeventic-worker.service.d/gate-b-release-b.conf
STATE=/home/celeadmin/backups/gate-b-cutover-state.env
GATE_A_COMMIT=c1c5b0f62091457156807c9d200b653ad54be973
GATE_A_BUILD=UmflPCxFWV_iMjl7_kGb_
PREVIEW_COMMIT=c1e88f98dbd7fa51e217ac1909057d66aa31877d
PREVIEW_BUILD=nJPaPoDUN1DI9keYa-RsZ
LOCK=/tmp/celeventic-gate-b.lock

if [[ "${CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B_ROLLBACK:-}" != "1" ]]; then
  gate_b_die "set CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B_ROLLBACK=1 after written rollback approval"
fi

exec 9>"$LOCK"
if ! flock -n 9; then
  gate_b_die "another Gate B operation holds $LOCK"
fi

gate_b_require_cmd sqlite3
gate_b_require_cmd python3
gate_b_require_cmd curl
gate_b_require_cmd systemctl

[[ -f "$STATE" ]] || gate_b_die "missing cutover state $STATE"
# shellcheck disable=SC1090
source "$STATE"

echo "=== Gate B rollback assessment $(gate_b_now) ==="
echo "writes_reopened=${WRITES_REOPENED:-unknown} migrated=${MIGRATED:-unknown}"

fingerprint_now() {
  python3 - "$PROD_DB" <<'PY'
import sqlite3, sys, hashlib, json
con = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
def c(sql):
    return con.execute(sql).fetchone()[0]
ids = [r[0] for r in con.execute("SELECT id FROM users")]
payload = {
    "migrations": c("SELECT COUNT(*) FROM _prisma_migrations"),
    "users": c("SELECT COUNT(*) FROM users"),
    "user_id_sha": hashlib.sha256("\n".join(ids).encode()).hexdigest(),
    "payments": c("SELECT COUNT(*) FROM payments"),
    "payment_sum": c("SELECT COALESCE(SUM(amount),0) FROM payments"),
    "wallets": c("SELECT COUNT(*) FROM wallets"),
    "wallet_sum": c("SELECT COALESCE(SUM(balance),0) FROM wallets"),
    "wallet_tx": c("SELECT COUNT(*) FROM wallet_transactions"),
    "sessions": c("SELECT COUNT(*) FROM sessions"),
    "audit": c("SELECT COUNT(*) FROM audit_logs"),
}
print(json.dumps(payload, sort_keys=True))
PY
}

NEW_WRITES=0
if [[ "${WRITES_REOPENED:-0}" == "1" ]]; then
  NEW_WRITES=1
fi

LIVE_PAY_COUNT="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM payments;")"
LIVE_PAY_SUM="$(gate_b_sqlite_count "$PROD_DB" "SELECT COALESCE(SUM(amount),0) FROM payments;")"
LIVE_WALLET_SUM="$(gate_b_sqlite_count "$PROD_DB" "SELECT COALESCE(SUM(balance),0) FROM wallets;")"
LIVE_WALLET_TX="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM wallet_transactions;")"
LIVE_USERS="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM users;")"
if [[ -n "${POST_PAYMENT_COUNT:-}" && "$LIVE_PAY_COUNT" != "$POST_PAYMENT_COUNT" ]]; then NEW_WRITES=1; fi
if [[ -n "${POST_PAYMENT_SUM:-}" && "$LIVE_PAY_SUM" != "$POST_PAYMENT_SUM" ]]; then NEW_WRITES=1; fi
if [[ -n "${POST_WALLET_SUM:-}" && "$LIVE_WALLET_SUM" != "$POST_WALLET_SUM" ]]; then NEW_WRITES=1; fi
if [[ -n "${POST_WALLET_TX:-}" && "$LIVE_WALLET_TX" != "$POST_WALLET_TX" ]]; then NEW_WRITES=1; fi
if [[ -n "${POST_USERS:-}" && "$LIVE_USERS" != "$POST_USERS" ]]; then NEW_WRITES=1; fi

echo "live fingerprint: $(fingerprint_now)"

if [[ "$NEW_WRITES" == "1" ]]; then
  cat >&2 <<'EOF'
REFUSE_AUTOMATIC_DB_RESTORE
An older database must NOT be automatically restored after new customer or
financial transactions have occurred, or after production writes reopened.

Required recovery path:
1. Keep the current production database. Do not copy freeze/hourly backups over it.
2. Keep Release B runtime if /api/health is the authorized Release B triad.
3. If Release B is unhealthy, repair or restart the Release B web and worker
   against the current schema 61 database.
4. Application rollback to Gate A BUILD UmflPCxFWV_iMjl7_kGb_ is unsafe against
   schema 61 and is not performed by this script after writes reopen.
5. Any later database recovery requires a founder-approved forensic plan that
   preserves post-cutover customer and financial writes.
EOF
  gate_b_assert_health http://127.0.0.1:3000/api/health "$PREVIEW_COMMIT" "$PREVIEW_BUILD" "preview :3000 untouched" || true
  exit 3
fi

echo "No post-reopen writes detected. Pre-reopen recovery may restore the freeze backup."
[[ -n "${FREEZE_BACKUP:-}" && -f "$FREEZE_BACKUP" ]] || gate_b_die "freeze backup missing"
[[ -f "$FREEZE_BACKUP.sha256" ]] || gate_b_die "freeze backup sidecar missing"
EXPECT_SHA="$(awk '{print $1}' "$FREEZE_BACKUP.sha256")"
GOT_SHA="$(gate_b_sha256 "$FREEZE_BACKUP")"
[[ "$GOT_SHA" == "$EXPECT_SHA" ]] || gate_b_die "freeze backup checksum mismatch"
INTEG="$(sqlite3 "$FREEZE_BACKUP" "PRAGMA integrity_check;")"
[[ "$INTEG" == "ok" ]] || gate_b_die "freeze backup integrity failed"

sudo -n true 2>/dev/null || sudo -v
sudo systemctl stop celeventic-worker.service || true
sudo systemctl stop celeventic.service || true

if [[ "${MIGRATED:-0}" == "1" ]]; then
  echo "Restoring freeze backup because writes never reopened"
  sqlite3 "$PROD_DB" ".restore '$FREEZE_BACKUP'"
fi

sudo rm -f "$GATE_B_WEB_DROPIN"
sudo rm -f "$GATE_B_WORKER_DROPIN"
if [[ -n "${PRESERVE:-}" && -f "$PRESERVE/gate-a-release-a.conf" ]]; then
  sudo cp -a "$PRESERVE/gate-a-release-a.conf" "$GATE_A_DROPIN"
fi
sudo systemctl daemon-reload
sudo systemctl start celeventic.service
sudo systemctl start celeventic-worker.service
gate_b_poll_health http://127.0.0.1:3001/api/health
gate_b_assert_health http://127.0.0.1:3001/api/health "$GATE_A_COMMIT" "$GATE_A_BUILD" "Gate A restored"
gate_b_assert_health http://127.0.0.1:3000/api/health "$PREVIEW_COMMIT" "$PREVIEW_BUILD" "preview :3000 untouched"

LIVE_MIG="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM _prisma_migrations;")"
[[ "$LIVE_MIG" == "42" ]] || gate_b_die "schema after restore is $LIVE_MIG, expected 42"
echo "ROLLBACK_COMPLETE Gate A restored, schema 42, writes had not reopened"
