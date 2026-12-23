#!/usr/bin/env bash
# Gate B / Release B coordinated web + worker cutover.
# Pins commit, BUILD_ID, and artifact SHA-256. Does not touch preview :3000.
# Does not write production .env. Does not restore databases after writes reopen.
#
# Required authorization environment (all must match the pinned triad):
#   CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1
#   CELEVENTIC_GATE_B_COMMIT=e2518b707a5d7a5acca06dbabd20c445c9ee59f4
#   CELEVENTIC_GATE_B_BUILD_ID=2zVi4Pdq32YKYfmRt_cjr
#   CELEVENTIC_GATE_B_ARTIFACT_SHA=f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8
#
# Optional:
#   CELEVENTIC_GATE_B_PREFLIGHT_ONLY=1   # checks only; no freeze, migrate, or deploy
#
# Founder must provision /home/celeadmin/backups/gate-b-runtime.env (mode 600)
# with REDIS_URL=redis://127.0.0.1:6379 and a new ENCRYPTION_KEY before this script
# is authorized to run.

set -euo pipefail
set -E
shopt -s inherit_errexit

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=gate-b-lib.sh
source "$SCRIPT_DIR/gate-b-lib.sh"

COMMIT=e2518b707a5d7a5acca06dbabd20c445c9ee59f4
BUILD=2zVi4Pdq32YKYfmRt_cjr
ART_SHA=f43ba7bef956d2f99a03371b09740dca37dd1743f6cd219a8ccb060d0257d7a8
ART_DIR=/home/celeadmin/celeventic-release-artifacts/release-b-e2518b70
ARCHIVE="$ART_DIR/integration-e2518b707a5d-2zVi4Pdq32YKYfmRt_cjr.tar.gz"
# Packaged tarball ships schema.prisma only. Frozen-commit SQL lives beside the artifact.
MIGRATIONS_DIR="$ART_DIR/prisma-migrations"
MIGRATIONS_CONTENT_SHA=a2c376622dbc47d37b6a5d4db576994c63ff394f81a6d3581cdbaee300f2ebc9
PREFIX=runtime-integration-e2518b707a5d-2zVi4Pdq32YKYfmRt_cjr
DEST_ROOT=/home/celeadmin/apps/celeventic-production-runtime-2zVi4Pdq32YKYfmRt_cjr
STAGE="$DEST_ROOT/$PREFIX"
PROD=/home/celeadmin/apps/celeventic-production
PROD_ENV="$PROD/.env"
PROD_DB="$PROD/prisma/production.db"
PROD_UPLOADS="$PROD/public/uploads"
PROD_HEARTBEAT_DIR="$PROD/var/video-worker"
GATE_A_DROPIN=/etc/systemd/system/celeventic.service.d/gate-a-release-a.conf
GATE_B_WEB_DROPIN=/etc/systemd/system/celeventic.service.d/gate-b-release-b.conf
GATE_B_WORKER_DROPIN_DIR=/etc/systemd/system/celeventic-worker.service.d
GATE_B_WORKER_DROPIN="$GATE_B_WORKER_DROPIN_DIR/gate-b-release-b.conf"
OVERLAY=/home/celeadmin/backups/gate-b-runtime.env
STATE=/home/celeadmin/backups/gate-b-cutover-state.env
LOCK=/tmp/celeventic-gate-b.lock
BACKUP_DIR=/var/backups/celeventic/database
GATE_A_COMMIT=c1c5b0f62091457156807c9d200b653ad54be973
GATE_A_BUILD=UmflPCxFWV_iMjl7_kGb_
PREVIEW_COMMIT=c1e88f98dbd7fa51e217ac1909057d66aa31877d
PREVIEW_BUILD=nJPaPoDUN1DI9keYa-RsZ
STAMP="$(date -u +%Y%m%dT%H%M%SZ)"
BASE_USERS=""
BASE_USER_SHA=""
BASE_HASH_SHA=""
BASE_WALLET_SUM=""
BASE_PAYMENT_SUM=""
BASE_PAYMENT_COUNT=""
BASE_WALLET_TX=""
PRESERVE="/home/celeadmin/backups/gate-b-systemd-$STAMP"
FREEZE_BACKUP="$BACKUP_DIR/production-gate-b-freeze-$STAMP.db"
LAB="/tmp/a18-gate-b-livewindow-$STAMP"
WRITES_FROZEN=0
MIGRATED=0
WRITES_REOPENED=0
EXTRACTED=0

write_state() {
  umask 077
  cat > "$STATE" <<EOF
STAMP=$STAMP
COMMIT=$COMMIT
BUILD=$BUILD
ART_SHA=$ART_SHA
STAGE=$STAGE
FREEZE_BACKUP=$FREEZE_BACKUP
PRESERVE=$PRESERVE
LAB=$LAB
WRITES_FROZEN=$WRITES_FROZEN
MIGRATED=$MIGRATED
WRITES_REOPENED=$WRITES_REOPENED
POST_USERS=$BASE_USERS
POST_USER_ID_SHA=$BASE_USER_SHA
POST_HASH_SHA=$BASE_HASH_SHA
POST_WALLET_SUM=$BASE_WALLET_SUM
POST_PAYMENT_SUM=$BASE_PAYMENT_SUM
POST_PAYMENT_COUNT=$BASE_PAYMENT_COUNT
POST_WALLET_TX=$BASE_WALLET_TX
GATE_A_COMMIT=$GATE_A_COMMIT
GATE_A_BUILD=$GATE_A_BUILD
EOF
  chmod 600 "$STATE"
}

restore_gate_a_before_reopen() {
  echo "RECOVERY: restoring Gate A runtime before writes reopen" >&2
  sudo systemctl stop celeventic-worker.service || true
  sudo systemctl stop celeventic.service || true
  if [[ "$MIGRATED" == "1" && "$WRITES_REOPENED" == "0" ]]; then
    echo "RECOVERY: restoring freeze backup because schema changed and writes never reopened" >&2
    sqlite3 "$PROD_DB" ".restore '$FREEZE_BACKUP'"
  fi
  sudo rm -f "$GATE_B_WEB_DROPIN"
  sudo rm -f "$GATE_B_WORKER_DROPIN"
  if [[ -f "$PRESERVE/gate-a-release-a.conf" ]]; then
    sudo cp -a "$PRESERVE/gate-a-release-a.conf" "$GATE_A_DROPIN"
  fi
  sudo systemctl daemon-reload
  sudo systemctl start celeventic.service
  sudo systemctl start celeventic-worker.service
  gate_b_poll_health http://127.0.0.1:3001/api/health
  gate_b_assert_health http://127.0.0.1:3001/api/health "$GATE_A_COMMIT" "$GATE_A_BUILD" "Gate A restored"
}

on_error() {
  local rc=$?
  echo "CUTOVER_ERROR rc=$rc writes_frozen=$WRITES_FROZEN migrated=$MIGRATED writes_reopened=$WRITES_REOPENED" >&2
  write_state || true
  if [[ "$WRITES_REOPENED" == "1" ]]; then
    echo "ROLLBACK_RULE: production writes reopened. Do NOT restore an older database automatically." >&2
    echo "Run gate-b-rollback.sh only after reading the post-reopen refusal path." >&2
    exit "$rc"
  fi
  if [[ "$WRITES_FROZEN" == "1" ]]; then
    restore_gate_a_before_reopen || echo "RECOVERY_FAILED: Gate A restore after cutover error did not complete" >&2
  fi
  exit "$rc"
}
trap on_error ERR

if [[ "${CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B:-}" != "1" ]]; then
  gate_b_die "set CELEVENTIC_FOUNDER_AUTHORIZE_GATE_B=1 after written Gate B approval of this exact triad and procedure"
fi
if [[ "${CELEVENTIC_GATE_B_COMMIT:-}" != "$COMMIT" ]]; then
  gate_b_die "CELEVENTIC_GATE_B_COMMIT must equal $COMMIT"
fi
if [[ "${CELEVENTIC_GATE_B_BUILD_ID:-}" != "$BUILD" ]]; then
  gate_b_die "CELEVENTIC_GATE_B_BUILD_ID must equal $BUILD"
fi
if [[ "${CELEVENTIC_GATE_B_ARTIFACT_SHA:-}" != "$ART_SHA" ]]; then
  gate_b_die "CELEVENTIC_GATE_B_ARTIFACT_SHA must equal $ART_SHA"
fi

exec 9>"$LOCK"
if ! flock -n 9; then
  gate_b_die "another Gate B cutover holds $LOCK"
fi

gate_b_require_cmd curl
gate_b_require_cmd python3
gate_b_require_cmd sqlite3
gate_b_require_cmd sha256sum
gate_b_require_cmd tar
gate_b_require_cmd flock
gate_b_require_cmd systemctl

echo "=== Gate B preflight $(gate_b_now) ==="

[[ -f "$ARCHIVE" ]] || gate_b_die "artifact missing: $ARCHIVE"
GOT_SHA="$(gate_b_sha256 "$ARCHIVE")"
[[ "$GOT_SHA" == "$ART_SHA" ]] || gate_b_die "artifact SHA mismatch"
echo "OK: artifact SHA $GOT_SHA"

[[ -d "$MIGRATIONS_DIR" ]] || gate_b_die "pinned prisma-migrations missing at $MIGRATIONS_DIR"
GOT_MIG_SHA="$(
  cd "$MIGRATIONS_DIR"
  find . -type f | sort | xargs sha256sum | awk '{print $1}' | sha256sum | awk '{print $1}'
)"
[[ "$GOT_MIG_SHA" == "$MIGRATIONS_CONTENT_SHA" ]] || gate_b_die "prisma-migrations content SHA mismatch"
echo "OK: frozen prisma-migrations $GOT_MIG_SHA"

gate_b_assert_health http://127.0.0.1:3001/api/health "$GATE_A_COMMIT" "$GATE_A_BUILD" "production :3001 pre-cutover"
gate_b_assert_health https://www.celeventic.com/api/health "$GATE_A_COMMIT" "$GATE_A_BUILD" "www pre-cutover"
gate_b_assert_health http://127.0.0.1:3000/api/health "$PREVIEW_COMMIT" "$PREVIEW_BUILD" "preview :3000 must remain untouched"

[[ -f "$PROD_DB" ]] || gate_b_die "production database missing"
[[ -d "$PROD_UPLOADS" ]] || gate_b_die "production uploads missing"
LIVE_MIG="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM _prisma_migrations;")"
LIVE_USERS="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM users;")"
LIVE_SHA="$(gate_b_user_id_sha "$PROD_DB")"
LIVE_INTEG="$(sqlite3 "file:${PROD_DB}?mode=ro" "PRAGMA integrity_check;")"
[[ "$LIVE_MIG" == "42" ]] || gate_b_die "live schema is $LIVE_MIG, expected 42"
[[ "$LIVE_INTEG" == "ok" ]] || gate_b_die "live integrity_check failed"
[[ "$LIVE_USERS" -ge 1 ]] || gate_b_die "live users missing"
echo "OK: live schema 42, users $LIVE_USERS, identity SHA $LIVE_SHA"

UPLOAD_COUNT="$(find "$PROD_UPLOADS" -type f | wc -l | tr -d ' ')"
[[ "$UPLOAD_COUNT" -ge 396 ]] || gate_b_die "uploads file count $UPLOAD_COUNT < 396"
echo "OK: uploads files $UPLOAD_COUNT"

gate_b_redis_ping_localhost || gate_b_die "Redis PING failed on 127.0.0.1:6379"
echo "OK: Redis PING localhost"

[[ -f "$OVERLAY" ]] || gate_b_die "missing overlay $OVERLAY — founder must provision REDIS_URL and ENCRYPTION_KEY"
[[ "$(stat -c '%a' "$OVERLAY")" == "600" ]] || gate_b_die "overlay must be mode 600"
gate_b_env_key_nonempty "$OVERLAY" REDIS_URL || gate_b_die "overlay REDIS_URL missing"
gate_b_env_key_nonempty "$OVERLAY" ENCRYPTION_KEY || gate_b_die "overlay ENCRYPTION_KEY missing"
gate_b_redis_url_is_localhost "$OVERLAY" || gate_b_die "REDIS_URL must be localhost-only"
if gate_b_env_has_key "$PROD_ENV" ENCRYPTION_KEY; then
  gate_b_die "production .env already contains ENCRYPTION_KEY; refusing overlay path that could desynchronize keys. Resolve manually without overwriting."
fi
if gate_b_env_has_key "$PROD_ENV" REDIS_URL; then
  echo "NOTE: production .env already has REDIS_URL; overlay still supplies the authoritative Gate B value"
fi
echo "OK: overlay keys present (values not printed)"

python3 - "$PROD_ENV" "$OVERLAY" <<'PY'
import sys
def flag(path, key):
    val = None
    with open(path, "r", encoding="utf-8") as fh:
        for raw in fh:
            line = raw.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            k, v = line.split("=", 1)
            if k == key:
                val = v.strip().strip('"').strip("'").lower()
    return val
prod = flag(sys.argv[1], "FORCE_RESET_ADMIN_PASSWORD")
overlay = flag(sys.argv[2], "FORCE_RESET_ADMIN_PASSWORD")
if prod in ("true", "1", "yes"):
    print("REFUSE: production FORCE_RESET_ADMIN_PASSWORD must not be true", file=sys.stderr)
    sys.exit(2)
if overlay not in (None, "", "false", "0", "no"):
    print("REFUSE: overlay FORCE_RESET_ADMIN_PASSWORD must be false", file=sys.stderr)
    sys.exit(2)
print("OK: FORCE_RESET_ADMIN_PASSWORD is not enabled")
PY
[[ $? -eq 0 ]] || gate_b_die "FORCE_RESET_ADMIN_PASSWORD guard failed"

[[ -f "$GATE_A_DROPIN" ]] || gate_b_die "Gate A drop-in missing; unexpected production unit state"
systemctl is-active --quiet celeventic.service || gate_b_die "celeventic.service is not active"
systemctl is-active --quiet celeventic-worker.service || gate_b_die "celeventic-worker.service is not active"
echo "OK: production web and worker active"

if [[ "${CELEVENTIC_GATE_B_PREFLIGHT_ONLY:-}" == "1" ]]; then
  echo "PREFLIGHT_ONLY complete. No freeze, migrate, or deploy executed."
  trap - ERR
  exit 0
fi

sudo -n true 2>/dev/null || sudo -v

echo "=== Write freeze $(gate_b_now) ==="
sudo systemctl stop celeventic-worker.service
sudo systemctl stop celeventic.service
WRITES_FROZEN=1
write_state
if systemctl is-active --quiet celeventic.service || systemctl is-active --quiet celeventic-worker.service; then
  gate_b_die "writers still active after freeze"
fi
echo "OK: web and worker stopped"

mkdir -m 700 -p "$PRESERVE" "$LAB"
sudo cp -a /etc/systemd/system/celeventic.service "$PRESERVE/"
sudo cp -a /etc/systemd/system/celeventic-worker.service "$PRESERVE/"
sudo cp -a /etc/systemd/system/celeventic.service.d "$PRESERVE/celeventic.service.d"
if [[ -d /etc/systemd/system/celeventic-worker.service.d ]]; then
  sudo cp -a /etc/systemd/system/celeventic-worker.service.d "$PRESERVE/celeventic-worker.service.d"
fi
sudo cp -a "$GATE_A_DROPIN" "$PRESERVE/gate-a-release-a.conf"

echo "=== Consistent freeze backup ==="
umask 077
sqlite3 "$PROD_DB" ".backup '$FREEZE_BACKUP'"
chmod 600 "$FREEZE_BACKUP"
FREEZE_SHA="$(gate_b_sha256 "$FREEZE_BACKUP")"
echo "$FREEZE_SHA  $(basename "$FREEZE_BACKUP")" > "$FREEZE_BACKUP.sha256"
chmod 600 "$FREEZE_BACKUP.sha256"
INTEG="$(sqlite3 "$FREEZE_BACKUP" "PRAGMA integrity_check;")"
[[ "$INTEG" == "ok" ]] || gate_b_die "freeze backup integrity_check failed"
BASE_USERS="$(gate_b_sqlite_count "$FREEZE_BACKUP" "SELECT COUNT(*) FROM users;")"
BASE_USER_SHA="$(gate_b_user_id_sha "$FREEZE_BACKUP")"
BASE_HASH_SHA="$(gate_b_password_identity_sha "$FREEZE_BACKUP")"
BASE_WALLET_SUM="$(gate_b_sqlite_count "$FREEZE_BACKUP" "SELECT COALESCE(SUM(balance),0) FROM wallets;")"
BASE_PAYMENT_SUM="$(gate_b_sqlite_count "$FREEZE_BACKUP" "SELECT COALESCE(SUM(amount),0) FROM payments;")"
BASE_PAYMENT_COUNT="$(gate_b_sqlite_count "$FREEZE_BACKUP" "SELECT COUNT(*) FROM payments;")"
BASE_WALLET_TX="$(gate_b_sqlite_count "$FREEZE_BACKUP" "SELECT COUNT(*) FROM wallet_transactions;")"
FREEZE_MIG="$(gate_b_sqlite_count "$FREEZE_BACKUP" "SELECT COUNT(*) FROM _prisma_migrations;")"
[[ "$FREEZE_MIG" == "42" ]] || gate_b_die "freeze backup schema $FREEZE_MIG != 42"
write_state
echo "OK: freeze backup $FREEZE_BACKUP sha256=$FREEZE_SHA users=$BASE_USERS"

echo "=== Isolated migrate rehearsal on freeze copy ==="
cp -a "$FREEZE_BACKUP" "$LAB/migrate.db"
cp -a "$FREEZE_BACKUP" "$LAB/rollback.db"
mkdir -p "$DEST_ROOT"
if [[ ! -d "$STAGE" ]]; then
  tar -xzf "$ARCHIVE" -C "$DEST_ROOT"
  EXTRACTED=1
fi
[[ -x "$STAGE/start-runtime.sh" ]] || gate_b_die "extracted runtime missing start-runtime.sh"
GOT_BUILD="$(tr -d '\n' < "$STAGE/.next-verify/BUILD_ID")"
[[ "$GOT_BUILD" == "$BUILD" ]] || gate_b_die "extracted BUILD_ID $GOT_BUILD != $BUILD"

rm -rf "$STAGE/prisma/migrations"
cp -a "$MIGRATIONS_DIR" "$STAGE/prisma/migrations"
echo "OK: installed frozen prisma-migrations into runtime"

(
  cd "$STAGE"
  DATABASE_URL="file:$LAB/migrate.db" ./node_modules/.bin/prisma migrate deploy --schema prisma/schema.prisma
) | tee "$LAB/migrate.log"

LAB_MIG="$(gate_b_sqlite_count "$LAB/migrate.db" "SELECT COUNT(*) FROM _prisma_migrations;")"
LAB_USERS="$(gate_b_sqlite_count "$LAB/migrate.db" "SELECT COUNT(*) FROM users;")"
LAB_SHA="$(gate_b_user_id_sha "$LAB/migrate.db")"
LAB_HASH="$(gate_b_password_identity_sha "$LAB/migrate.db")"
SRC_HASH="$(gate_b_password_identity_sha "$FREEZE_BACKUP")"
LAB_WALLET="$(gate_b_sqlite_count "$LAB/migrate.db" "SELECT COALESCE(SUM(balance),0) FROM wallets;")"
LAB_PAY="$(gate_b_sqlite_count "$LAB/migrate.db" "SELECT COALESCE(SUM(amount),0) FROM payments;")"
LAB_INTEG="$(sqlite3 "$LAB/migrate.db" "PRAGMA integrity_check;")"
[[ "$LAB_MIG" == "61" ]] || gate_b_die "lab migrate count $LAB_MIG != 61"
[[ "$LAB_USERS" == "$BASE_USERS" ]] || gate_b_die "lab users drifted"
[[ "$LAB_SHA" == "$BASE_USER_SHA" ]] || gate_b_die "lab user-id SHA drifted"
[[ "$LAB_HASH" == "$SRC_HASH" ]] || gate_b_die "lab password-hash identity drifted"
[[ "$LAB_WALLET" == "$BASE_WALLET_SUM" ]] || gate_b_die "lab wallet sum drifted"
[[ "$LAB_PAY" == "$BASE_PAYMENT_SUM" ]] || gate_b_die "lab payment sum drifted"
[[ "$LAB_INTEG" == "ok" ]] || gate_b_die "lab integrity failed"
echo "OK: isolated 42→61 invariants held"

echo "=== Live migrate 42→61 ==="
(
  cd "$STAGE"
  DATABASE_URL="file:$PROD_DB" ./node_modules/.bin/prisma migrate deploy --schema prisma/schema.prisma
) | tee "$LAB/live-migrate.log"
MIGRATED=1
write_state
LIVE_MIG="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM _prisma_migrations;")"
LIVE_USERS="$(gate_b_sqlite_count "$PROD_DB" "SELECT COUNT(*) FROM users;")"
LIVE_SHA="$(gate_b_user_id_sha "$PROD_DB")"
LIVE_WALLET="$(gate_b_sqlite_count "$PROD_DB" "SELECT COALESCE(SUM(balance),0) FROM wallets;")"
LIVE_PAY="$(gate_b_sqlite_count "$PROD_DB" "SELECT COALESCE(SUM(amount),0) FROM payments;")"
[[ "$LIVE_MIG" == "61" ]] || gate_b_die "live migrate count $LIVE_MIG != 61"
[[ "$LIVE_USERS" == "$BASE_USERS" ]] || gate_b_die "live users drifted after migrate"
[[ "$LIVE_SHA" == "$BASE_USER_SHA" ]] || gate_b_die "live user-id SHA drifted after migrate"
LIVE_HASH="$(gate_b_password_identity_sha "$PROD_DB")"
[[ "$LIVE_HASH" == "$BASE_HASH_SHA" ]] || gate_b_die "live password-hash identity drifted after migrate"
[[ "$LIVE_WALLET" == "$BASE_WALLET_SUM" ]] || gate_b_die "live wallet sum drifted after migrate"
[[ "$LIVE_PAY" == "$BASE_PAYMENT_SUM" ]] || gate_b_die "live payment sum drifted after migrate"
echo "OK: live schema 61 with identity and finance invariants"

echo "=== Map persistent uploads and worker storage ==="
mkdir -p "$PROD_HEARTBEAT_DIR"
if [[ -L "$STAGE/public/uploads" || -e "$STAGE/public/uploads" ]]; then
  rm -rf "$STAGE/public/uploads"
fi
ln -s "$PROD_UPLOADS" "$STAGE/public/uploads"
mkdir -p "$STAGE/var"
ln -sfn "$PROD_HEARTBEAT_DIR" "$STAGE/var/video-worker"
[[ "$(readlink -f "$STAGE/public/uploads")" == "$(readlink -f "$PROD_UPLOADS")" ]] || gate_b_die "uploads mapping failed"

echo "=== Install Gate B systemd drop-ins ==="
sudo tee "$GATE_B_WEB_DROPIN" >/dev/null <<EOF
[Service]
WorkingDirectory=$STAGE
EnvironmentFile=$PROD_ENV
EnvironmentFile=$OVERLAY
Environment=NODE_ENV=production
Environment=PORT=3001
Environment=HOSTNAME=127.0.0.1
Environment=HOST=127.0.0.1
Environment=NEXT_DIST_DIR=.next-verify
Environment=UPLOAD_DIR=$PROD_UPLOADS
Environment=VIDEO_WORKER_HEARTBEAT_DIR=$PROD_HEARTBEAT_DIR
ExecStart=
ExecStart=/usr/bin/bash start-runtime.sh
EOF
sudo mkdir -p "$GATE_B_WORKER_DROPIN_DIR"
sudo tee "$GATE_B_WORKER_DROPIN" >/dev/null <<EOF
[Service]
WorkingDirectory=$STAGE
EnvironmentFile=$PROD_ENV
EnvironmentFile=$OVERLAY
Environment=NODE_ENV=production
Environment=VIDEO_PROCESSOR=ffmpeg
Environment=VIDEO_PROCESSOR_CONCURRENCY=1
Environment=VIDEO_WORKER_HEARTBEAT_DIR=$PROD_HEARTBEAT_DIR
Environment=UPLOAD_DIR=$PROD_UPLOADS
ExecStart=
ExecStart=$STAGE/node_modules/.bin/tsx scripts/video-jobs-worker.ts
EOF
# Gate A drop-in remains on disk but Gate B drop-in is lexicographically later and overrides WorkingDirectory/ExecStart.
sudo systemctl daemon-reload

echo "=== Start Release B web and worker ==="
sudo systemctl start celeventic.service
sudo systemctl start celeventic-worker.service
WRITES_REOPENED=1
write_state

gate_b_poll_health http://127.0.0.1:3001/api/health || gate_b_die "Release B health did not become ready"
gate_b_assert_health http://127.0.0.1:3001/api/health "$COMMIT" "$BUILD" "production :3001 post-cutover"
gate_b_assert_health https://www.celeventic.com/api/health "$COMMIT" "$BUILD" "www post-cutover"
gate_b_assert_health http://127.0.0.1:3000/api/health "$PREVIEW_COMMIT" "$PREVIEW_BUILD" "preview :3000 unchanged"

SHOP="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 12 https://www.celeventic.com/shop)"
CAT="$(curl -sS -o /dev/null -w '%{http_code}' --max-time 12 https://www.celeventic.com/tickets/catalogue)"
[[ "$SHOP" == "200" ]] || gate_b_die "/shop returned $SHOP"
[[ "$CAT" == "200" ]] || gate_b_die "/tickets/catalogue returned $CAT"

sleep 3
[[ -f "$PROD_HEARTBEAT_DIR/heartbeat.json" ]] || gate_b_die "worker heartbeat missing"
echo "OK: worker heartbeat present"

echo "CUTOVER_COMPLETE $(gate_b_now)"
echo "www must now report $COMMIT / $BUILD"
echo "Founder must complete signed-in customer and admin login on www."
echo "Live money remains separately controlled."
trap - ERR
exit 0
