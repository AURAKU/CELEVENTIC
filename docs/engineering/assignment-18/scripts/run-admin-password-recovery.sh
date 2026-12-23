#!/usr/bin/env bash
# P0 SUPER_ADMIN password recovery. Hidden TTY input. Never echoes secrets.
# Does not restart production. Does not touch customer hashes.
# Requires: AUTHORIZE_ADMIN_PASSWORD_RECOVERY as the first argument.
# Refuses passwords whose UTF-8 byte length exceeds bcrypt's 72-byte limit.
set -euo pipefail
set +x

if [[ "${1:-}" != "AUTHORIZE_ADMIN_PASSWORD_RECOVERY" ]]; then
  printf 'status=REFUSED\nreason=AUTHORIZATION_REQUIRED\n'
  exit 2
fi

if [[ "${2:-}" == "--self-test" || "${2:-}" == "--isolated-copy" || "${2:-}" == "--apply" ]]; then
  printf 'status=REFUSED\nreason=INVALID_FLAGS\n'
  exit 2
fi

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
WORKER="$SCRIPT_DIR/p0-admin-password-recovery.mjs"
EXPECTED_WORKER_SHA256="24b071e5b1160f127aa2bce6f2d40b6ea3fff9e2e1782fbda4609d7b1f289788"
NODE_PATH="/home/celeadmin/apps/celeventic-integration/node_modules"
export NODE_PATH
unset CELEVENTIC_P0_IDENTIFIER CELEVENTIC_P0_PASSWORD CELEVENTIC_NEW_PASSWORD CELEVENTIC_P0_RECOVERY_TARGET_DB || true

if [[ ! -f "$WORKER" ]]; then
  printf 'status=REFUSED\nreason=SCRIPT_MISSING\n'
  exit 2
fi

GOT_WORKER_SHA256="$(sha256sum "$WORKER" | awk '{print $1}')"
if [[ "$GOT_WORKER_SHA256" != "$EXPECTED_WORKER_SHA256" ]]; then
  printf 'status=REFUSED\nreason=CHECKSUM_MISMATCH\n'
  exit 2
fi

if ! { true </dev/tty; } 2>/dev/null; then
  printf 'status=REFUSED\nreason=MISSING_TTY\n'
  exit 2
fi

LAB="${CELEVENTIC_P0_RECOVERY_LAB:-}"
if [[ -z "$LAB" ]]; then
  LAB="$(mktemp -d /tmp/p0-admin-recovery-XXXXXXXX)"
fi
mkdir -p "$LAB"
chmod 700 "$LAB"
export CELEVENTIC_P0_RECOVERY_LAB="$LAB"

prompt_hidden() {
  local dest="$1"
  local label="$2"
  local value=""
  printf '%s' "$label" >/dev/tty
  IFS= read -r -s value </dev/tty || true
  printf '\n' >/dev/tty
  printf -v "$dest" '%s' "$value"
}

password_bytes() {
  printf '%s' "$1" | wc -c
}

PASS=""
CONFIRM=""
ATTEMPTS=0
while (( ATTEMPTS < 2 )); do
  ATTEMPTS=$((ATTEMPTS + 1))
  prompt_hidden PASS "New administrator password (hidden): "
  prompt_hidden CONFIRM "Confirm new administrator password (hidden): "

  if [[ -z "$PASS" || "$PASS" != "$CONFIRM" ]]; then
    PASS=""
    CONFIRM=""
    printf 'status=REFUSED\nreason=PASSWORD_MISMATCH\n'
    exit 2
  fi
  CONFIRM=""

  BYTES="$(password_bytes "$PASS")"
  if (( BYTES > 72 )); then
    PASS=""
    if (( ATTEMPTS < 2 )); then
      printf 'Password exceeds the bcrypt 72-byte limit. Enter a shorter password.\n' >/dev/tty
      continue
    fi
    printf 'status=REFUSED\nreason=PASSWORD_BCRYPT_LIMIT\n'
    exit 2
  fi
  break
done

printf 'status=APPLYING\nuserId=cmrhu1d9g0000lan2wpp6n6cp\nrole=SUPER_ADMIN\n' >/dev/tty

set +e
printf '%s' "$PASS" | node "$WORKER" AUTHORIZE_ADMIN_PASSWORD_RECOVERY --apply
RC=$?
set -e
PASS=""

unset CELEVENTIC_P0_RECOVERY_LAB || true
exit "$RC"
