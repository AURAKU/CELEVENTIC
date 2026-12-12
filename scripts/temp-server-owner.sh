#!/usr/bin/env bash
# Record a temporary test server, and stop only that recorded pid.
#
#   bash scripts/temp-server-owner.sh record \
#     --pid PID --port PORT --cwd DIR --dist DIR --owner TOKEN
#   bash scripts/temp-server-owner.sh stop --port PORT --owner TOKEN
#   bash scripts/temp-server-owner.sh self-test
#
# Records live in ${CELEVENTIC_TEMP_SERVER_DIR:-/tmp/celeventic-temp-servers}.
# stop signals a pid only when the record owner matches, /proc/<pid>/cmdline
# still matches the recorded command, and that pid is listening on the
# recorded port. It sends SIGTERM to that pid only. It does not SIGKILL and
# it does not signal by process name.
#
# Ports 3000, 3001, 3025, and 6379 are always refused.
# Port 3107 is refused unless this helper already holds a record for the same
# owner. A new 3107 record is refused while any socket is already listening
# there, so an already-running server cannot be adopted. Record 3107 before
# the process binds, then start it. Do not point this helper at a live
# protected server.
set -euo pipefail

DIR="${CELEVENTIC_TEMP_SERVER_DIR:-/tmp/celeventic-temp-servers}"

die() {
  local code="$1"
  shift
  printf '[temp-server] %s\n' "$*" >&2
  exit "$code"
}

usage() {
  die 2 "usage: temp-server-owner.sh record|stop|self-test ..."
}

require_int() {
  local name="$1" value="$2" min="$3" max="$4"
  [[ "$value" =~ ^[0-9]+$ ]] || die 2 "$name must be an integer"
  ((value >= min && value <= max)) || die 2 "$name out of range"
}

always_refused_port() {
  case "$1" in
    3000 | 3001 | 3025 | 6379) return 0 ;;
    *) return 1 ;;
  esac
}

cmdline_mentions_port() {
  local cmd="$1" port="$2"
  printf '%s\n' "$cmd" | grep -Eq "(^|[^0-9])${port}([^0-9]|$)"
}

read_cmdline() {
  local pid="$1"
  [[ -r "/proc/$pid/cmdline" ]] || return 1
  local raw
  raw="$(tr '\0' ' ' <"/proc/$pid/cmdline")"
  raw="${raw%" "}"
  [[ -n "$raw" ]] || return 1
  printf '%s' "$raw"
}

pid_listens_on_port() {
  local pid="$1" port="$2" hex inode fd target
  hex="$(printf '%04X' "$port")"
  local inodes=()
  local line
  while IFS= read -r line; do
    [[ -n "$line" ]] && inodes+=("$line")
  done < <(
    awk -v hex="$hex" 'NR > 1 {
      split($2, addr, ":")
      if (toupper(addr[2]) == hex && $4 == "0A") print $10
    }' /proc/net/tcp /proc/net/tcp6 2>/dev/null || true
  )
  [[ ${#inodes[@]} -gt 0 ]] || return 1
  local found=1
  for fd in /proc/"$pid"/fd/*; do
    target="$(readlink "$fd" 2>/dev/null || true)"
    for inode in "${inodes[@]}"; do
      if [[ "$target" == "socket:[$inode]" ]]; then
        found=0
      fi
    done
  done
  return "$found"
}

any_listener_on_port() {
  local port="$1" hex
  hex="$(printf '%04X' "$port")"
  awk -v hex="$hex" 'NR > 1 {
    split($2, addr, ":")
    if (toupper(addr[2]) == hex && $4 == "0A") { found = 1 }
  } END { exit found ? 0 : 1 }' /proc/net/tcp /proc/net/tcp6
}

refuse_if_cmdline_names_hard_ports() {
  local cmd="$1" port
  for port in 3000 3001 3025 6379; do
    if cmdline_mentions_port "$cmd" "$port"; then
      die 3 "refusing command line that names protected port $port"
    fi
  done
}

refuse_if_pid_listens_on_hard_port() {
  local pid="$1" port
  for port in 3000 3001 3025 6379 3107; do
    if pid_listens_on_port "$pid" "$port"; then
      die 3 "refusing pid $pid because it is listening on protected port $port"
    fi
  done
}

record_file() {
  printf '%s/port-%s.env' "$DIR" "$1"
}

load_record() {
  local file="$1" line key val
  rec_port=""
  rec_pid=""
  rec_owner=""
  rec_cwd=""
  rec_dist=""
  rec_cmdline_b64=""
  while IFS= read -r line || [[ -n "$line" ]]; do
    key="${line%%=*}"
    val="${line#*=}"
    case "$key" in
      port) rec_port="$val" ;;
      pid) rec_pid="$val" ;;
      owner) rec_owner="$val" ;;
      cwd) rec_cwd="$val" ;;
      dist) rec_dist="$val" ;;
      cmdline_b64) rec_cmdline_b64="$val" ;;
      started_at) ;;
      *) die 3 "unexpected record field" ;;
    esac
  done <"$file"
  [[ -n "$rec_port" && -n "$rec_pid" && -n "$rec_owner" && -n "$rec_cmdline_b64" ]] ||
    die 3 "incomplete record $file"
}

cmd_record() {
  local pid="" port="" cwd="" dist="" owner=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --pid) pid="${2:-}" ; shift 2 ;;
      --port) port="${2:-}" ; shift 2 ;;
      --cwd) cwd="${2:-}" ; shift 2 ;;
      --dist) dist="${2:-}" ; shift 2 ;;
      --owner) owner="${2:-}" ; shift 2 ;;
      *) die 2 "unknown argument $1" ;;
    esac
  done
  [[ -n "$pid" && -n "$port" && -n "$cwd" && -n "$dist" && -n "$owner" ]] ||
    die 2 "record requires --pid --port --cwd --dist --owner"
  require_int pid "$pid" 2 99999999
  require_int port "$port" 1 65535
  [[ "$owner" =~ ^[A-Za-z0-9_.:@-]+$ ]] || die 2 "owner token has illegal characters"
  [[ "$cwd" == /* && "$cwd" != *$'\n'* ]] || die 2 "cwd must be an absolute path"
  [[ "$dist" == /* && "$dist" != *$'\n'* ]] || die 2 "dist must be an absolute path"
  if always_refused_port "$port"; then
    die 3 "refusing protected port $port"
  fi

  local file
  file="$(record_file "$port")"
  if [[ "$port" == "3107" ]]; then
    if [[ -f "$file" ]]; then
      load_record "$file"
      [[ "$rec_owner" == "$owner" ]] ||
        die 3 "refusing 3107: recorded by another owner"
    elif any_listener_on_port 3107; then
      die 3 "refusing 3107: already listening and this helper has no record"
    fi
  fi

  [[ -d "/proc/$pid" ]] || die 1 "pid $pid is not running"
  local cmd b64
  cmd="$(read_cmdline "$pid")" || die 1 "pid $pid has no command line"
  refuse_if_cmdline_names_hard_ports "$cmd"
  if [[ "$port" != "3107" ]] && cmdline_mentions_port "$cmd" 3107; then
    die 3 "refusing command line that names port 3107"
  fi
  if [[ "$port" != "3107" ]]; then
    refuse_if_pid_listens_on_hard_port "$pid"
  fi
  b64="$(printf '%s' "$cmd" | base64 -w0)"

  mkdir -p "$DIR"
  local tmp
  tmp="$(mktemp "$DIR/.record.XXXXXX")"
  {
    printf 'port=%s\n' "$port"
    printf 'pid=%s\n' "$pid"
    printf 'owner=%s\n' "$owner"
    printf 'cwd=%s\n' "$cwd"
    printf 'dist=%s\n' "$dist"
    printf 'cmdline_b64=%s\n' "$b64"
    printf 'started_at=%s\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  } >"$tmp"
  mv "$tmp" "$file"
  printf '[temp-server] recorded pid=%s port=%s dist=%s\n' "$pid" "$port" "$dist"
}

cmd_stop() {
  local port="" owner=""
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --port) port="${2:-}" ; shift 2 ;;
      --owner) owner="${2:-}" ; shift 2 ;;
      *) die 2 "unknown argument $1" ;;
    esac
  done
  [[ -n "$port" && -n "$owner" ]] || die 2 "stop requires --port --owner"
  require_int port "$port" 1 65535
  [[ "$owner" =~ ^[A-Za-z0-9_.:@-]+$ ]] || die 2 "owner token has illegal characters"
  if always_refused_port "$port"; then
    die 3 "refusing protected port $port"
  fi

  local file
  file="$(record_file "$port")"
  if [[ "$port" == "3107" && ! -f "$file" ]]; then
    die 3 "refusing 3107: this helper has no record for it"
  fi
  [[ -f "$file" ]] || die 3 "no record for port $port"
  load_record "$file"
  [[ "$rec_port" == "$port" ]] || die 3 "record port does not match"
  if [[ "$rec_owner" != "$owner" ]]; then
    if [[ "$port" == "3107" ]]; then
      die 3 "refusing 3107: recorded by another owner"
    fi
    die 3 "owner mismatch for port $port"
  fi

  require_int pid "$rec_pid" 2 99999999
  if [[ ! -d "/proc/$rec_pid" ]]; then
    die 1 "recorded pid $rec_pid is gone; not signaling"
  fi
  local live stored
  live="$(read_cmdline "$rec_pid")" || die 1 "recorded pid $rec_pid has no command line; not signaling"
  stored="$(printf '%s' "$rec_cmdline_b64" | base64 -d)"
  [[ "$live" == "$stored" ]] || die 3 "command line changed; not signaling pid $rec_pid"
  refuse_if_cmdline_names_hard_ports "$live"
  if [[ "$port" != "3107" ]] && cmdline_mentions_port "$live" 3107; then
    die 3 "refusing command line that names port 3107"
  fi
  if [[ "$port" != "3107" ]]; then
    refuse_if_pid_listens_on_hard_port "$rec_pid"
  fi
  if ! pid_listens_on_port "$rec_pid" "$port"; then
    die 1 "pid $rec_pid is not listening on port $port; not signaling"
  fi

  kill -TERM "$rec_pid"
  local i
  for i in $(seq 1 10); do
    if ! kill -0 "$rec_pid" 2>/dev/null; then
      rm -f "$file"
      printf '[temp-server] stopped pid=%s port=%s\n' "$rec_pid" "$port"
      return 0
    fi
    sleep 0.5
  done
  printf '[temp-server] pid %s still running after SIGTERM; left it alone\n' "$rec_pid" >&2
  exit 1
}

cleanup_self_test() {
  local pid
  for pid in "${SELF_TEST_PIDS[@]:-}"; do
    [[ -n "$pid" ]] || continue
    kill "$pid" 2>/dev/null || true
    wait "$pid" 2>/dev/null || true
  done
  if [[ -n "${SELF_TEST_WORK:-}" ]]; then
    rm -rf "$SELF_TEST_WORK"
  fi
}

self_test() {
  local py_port file port i
  SELF_TEST_WORK="$(mktemp -d)"
  export CELEVENTIC_TEMP_SERVER_DIR="$SELF_TEST_WORK/records"
  mkdir -p "$CELEVENTIC_TEMP_SERVER_DIR"
  SELF_TEST_PIDS=()
  trap cleanup_self_test EXIT
  sleep 60 &
  SELF_TEST_PIDS+=("$!")
  local sleep_pid="${SELF_TEST_PIDS[0]}"
  python3 -c 'import sys, time; time.sleep(60)' --port 3025 &
  SELF_TEST_PIDS+=("$!")
  local bad_pid="${SELF_TEST_PIDS[1]}"
  local portfile="$SELF_TEST_WORK/port"
  python3 -c 'import socket,sys,time
path=sys.argv[1]
s=socket.socket()
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
s.bind(("127.0.0.1", 0))
s.listen(1)
open(path,"w").write(str(s.getsockname()[1]))
time.sleep(60)
' "$portfile" &
  SELF_TEST_PIDS+=("$!")
  local py_pid="${SELF_TEST_PIDS[2]}"

  for i in $(seq 1 50); do
    [[ -s "$portfile" ]] && break
    sleep 0.05
  done
  [[ -s "$portfile" ]] || die 1 "self-test listener did not bind"
  py_port="$(cat "$portfile")"
  require_int port "$py_port" 1 65535

  expect() {
    local want="$1"
    shift
    local code
    set +e
    bash "$0" "$@"
    code=$?
    set -e
    [[ "$code" -eq "$want" ]] || die 1 "$* exited $code, expected $want"
  }

  for port in 3000 3001 3025 6379; do
    expect 3 record --pid "$sleep_pid" --port "$port" --cwd /tmp --dist /tmp/dist --owner selftest
    expect 3 stop --port "$port" --owner selftest
  done
  kill -0 "$sleep_pid" || die 1 "protected-port checks signaled the sleep pid"

  expect 3 record --pid "$bad_pid" --port "$py_port" --cwd /tmp --dist /tmp/dist --owner selftest
  kill -0 "$bad_pid" || die 1 "protected command line was signaled"

  expect 3 stop --port 3107 --owner selftest
  expect 3 record --pid "$sleep_pid" --port 3107 --cwd /tmp --dist /tmp/dist --owner selftest
  kill -0 "$sleep_pid" || die 1 "3107 record attempt signaled the sleep pid"

  file="$CELEVENTIC_TEMP_SERVER_DIR/port-3107.env"
  cat >"$file" <<EOF
port=3107
pid=$sleep_pid
owner=other-owner
cwd=/tmp
dist=/tmp/dist
cmdline_b64=$(printf '%s' "sleep 60" | base64 -w0)
started_at=1970-01-01T00:00:00Z
EOF
  expect 3 stop --port 3107 --owner selftest
  kill -0 "$sleep_pid" || die 1 "other-owner 3107 stop signaled the sleep pid"
  rm -f "$file"

  bash "$0" record --pid "$sleep_pid" --port "$py_port" --cwd /tmp --dist /tmp/not-the-listener --owner selftest
  expect 3 stop --port "$py_port" --owner other
  expect 1 stop --port "$py_port" --owner selftest
  kill -0 "$sleep_pid" || die 1 "mismatched stop signaled the sleep pid"
  rm -f "$CELEVENTIC_TEMP_SERVER_DIR/port-$py_port.env"

  bash "$0" record --pid "$py_pid" --port "$py_port" --cwd /tmp --dist /tmp/temp-dist --owner selftest
  expect 3 stop --port "$py_port" --owner stranger
  kill -0 "$py_pid" || die 1 "stranger stop signaled the listener"
  bash "$0" stop --port "$py_port" --owner selftest
  if kill -0 "$py_pid" 2>/dev/null; then
    die 1 "listener still running after matching stop"
  fi
  if any_listener_on_port "$py_port"; then
    die 1 "port $py_port still listening"
  fi
  [[ ! -f "$CELEVENTIC_TEMP_SERVER_DIR/port-$py_port.env" ]] || die 1 "record was left behind"

  printf '[temp-server] self-test ok\n'
}

main() {
  local cmd="${1:-}"
  shift || true
  case "$cmd" in
    record) cmd_record "$@" ;;
    stop) cmd_stop "$@" ;;
    self-test) self_test ;;
    *) usage ;;
  esac
}

main "$@"
