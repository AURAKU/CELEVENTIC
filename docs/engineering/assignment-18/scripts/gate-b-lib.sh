#!/usr/bin/env bash
# Shared Gate B helpers. Never print secret values.

gate_b_die() {
  echo "REFUSE: $*" >&2
  exit 2
}

gate_b_fail() {
  echo "FAIL: $*" >&2
  return 1
}

gate_b_now() {
  date -u +%Y-%m-%dT%H:%M:%SZ
}

gate_b_health_json() {
  local url="$1"
  curl --connect-timeout 3 --max-time 12 -fsS "$url"
}

gate_b_health_field() {
  local url="$1"
  local field="$2"
  python3 - "$url" "$field" <<'PY'
import json, sys, urllib.request
url, field = sys.argv[1], sys.argv[2]
with urllib.request.urlopen(url, timeout=12) as r:
    data = json.load(r)
build = data.get("build") or {}
print(build.get(field) or "")
PY
}

gate_b_assert_health() {
  local url="$1"
  local commit="$2"
  local build="$3"
  local label="$4"
  local got_commit got_build
  got_commit="$(gate_b_health_field "$url" commit)"
  got_build="$(gate_b_health_field "$url" buildId)"
  if [[ "$got_commit" != "$commit" || "$got_build" != "$build" ]]; then
    echo "FAIL: $label identity mismatch commit=$got_commit build=$got_build" >&2
    return 1
  fi
  echo "OK: $label $got_commit / $got_build"
}

gate_b_poll_health() {
  local url="$1"
  local i
  for i in $(seq 1 40); do
    if curl --connect-timeout 2 --max-time 6 -fsS "$url" >/dev/null 2>&1; then
      return 0
    fi
    sleep 1
  done
  return 1
}

gate_b_sha256() {
  sha256sum "$1" | awk '{print $1}'
}

gate_b_redis_ping_localhost() {
  python3 - <<'PY'
import socket, sys
s = socket.create_connection(("127.0.0.1", 6379), 2)
s.sendall(b"PING\r\n")
resp = s.recv(16)
s.close()
sys.exit(0 if resp.startswith(b"+PONG") else 1)
PY
}

gate_b_env_has_key() {
  local file="$1"
  local key="$2"
  [[ -f "$file" ]] || return 1
  grep -E "^${key}=" "$file" >/dev/null 2>&1
}

gate_b_env_key_nonempty() {
  local file="$1"
  local key="$2"
  python3 - "$file" "$key" <<'PY'
import sys
path, key = sys.argv[1], sys.argv[2]
found = False
with open(path, "r", encoding="utf-8") as fh:
    for raw in fh:
        line = raw.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        if k == key:
            found = True
            val = v.strip().strip('"').strip("'")
            sys.exit(0 if val else 1)
sys.exit(1 if not found else 1)
PY
}

gate_b_redis_url_is_localhost() {
  local file="$1"
  python3 - "$file" <<'PY'
import sys
from urllib.parse import urlparse
path = sys.argv[1]
url = None
with open(path, "r", encoding="utf-8") as fh:
    for raw in fh:
        line = raw.strip()
        if line.startswith("REDIS_URL="):
            url = line.split("=", 1)[1].strip().strip('"').strip("'")
            break
if not url:
    sys.exit(1)
parsed = urlparse(url)
host = (parsed.hostname or "").lower()
if parsed.scheme not in ("redis", "rediss"):
    sys.exit(1)
if host not in ("127.0.0.1", "localhost", "::1"):
    sys.exit(1)
sys.exit(0)
PY
}

gate_b_sqlite_count() {
  local db="$1"
  local sql="$2"
  sqlite3 "file:${db}?mode=ro" "$sql"
}

gate_b_user_id_sha() {
  local db="$1"
  python3 - "$db" <<'PY'
import hashlib, sqlite3, sys
con = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
ids = [r[0] for r in con.execute("SELECT id FROM users")]
print(hashlib.sha256("\n".join(ids).encode()).hexdigest())
PY
}

gate_b_password_identity_sha() {
  local db="$1"
  python3 - "$db" <<'PY'
import hashlib, sqlite3, sys
con = sqlite3.connect(f"file:{sys.argv[1]}?mode=ro", uri=True)
rows = [f"{r[0]}:{r[1]}" for r in con.execute("SELECT id, passwordHash FROM users ORDER BY id")]
print(hashlib.sha256("\n".join(rows).encode()).hexdigest())
PY
}

gate_b_require_cmd() {
  command -v "$1" >/dev/null 2>&1 || gate_b_die "missing command $1"
}
