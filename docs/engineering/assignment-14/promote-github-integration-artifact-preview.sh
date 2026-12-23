#!/usr/bin/env bash
# Founder-only: promote a verified GitHub Actions integration artifact to preview :3000.
# Does not compile on Hetzner. Does not touch production :3001. Does not reset databases.
set -euo pipefail

REPO="${CELEVENTIC_GITHUB_REPO:-AURAKU/CELEVENTIC}"
RUN_ID="${CELEVENTIC_CI_RUN_ID:-51068608824}"
EXPECTED_COMMIT="${CELEVENTIC_EXPECTED_COMMIT:-c1e88f98dbd7fa51e217ac1909057d66aa31877d}"
ARTIFACT_NAME="${CELEVENTIC_CI_ARTIFACT_NAME:-integration-build-${EXPECTED_COMMIT}}"
# GitHub Actions UI digest (outer upload bundle). Inner runtime tarball hash is in SHA256SUMS after download.
GITHUB_ARTIFACT_DIGEST="${CELEVENTIC_GITHUB_ARTIFACT_SHA256:-569dfdedf7da05083122ac6fece23a1eacf8538310f61d85d2c95a87b3e97d26}"
EXPECTED_TARBALL_SHA256="${CELEVENTIC_CI_TARBALL_SHA256:-}"
PREVIEW_ORIGIN="${CELEVENTIC_PREVIEW_ORIGIN:-https://celeventic-dev-01.tailb4e137.ts.net:8443}"
PREVIEW_ROLLBACK_ENV="${CELEVENTIC_PREVIEW_ROLLBACK_ENV:-/tmp/cele-preview-env-rollback.env}"
PREVIOUS_RUNTIME="${CELEVENTIC_PREVIEW_PREVIOUS_RUNTIME:-/home/celeadmin/apps/celeventic-preview-runtime-UEhbesGLAmVUhR8N_cR18}"
HTTPS_OVERLAY="${CELEVENTIC_PREVIEW_HTTPS_OVERLAY:-${PREVIOUS_RUNTIME}/runtime-integration-b9deb0d7d73d-UEhbesGLAmVUhR8N_cR18/preview-https-origin.env}"
DOWNLOAD_DIR="${CELEVENTIC_CI_DOWNLOAD_DIR:-/tmp/celeventic-ci-artifact-${EXPECTED_COMMIT:0:8}}"
INTEGRATION_ROOT="${CELEVENTIC_INTEGRATION_ROOT:-/home/celeadmin/apps/celeventic-integration}"
PROD_HEALTH="${CELEVENTIC_PROD_HEALTH_URL:-http://127.0.0.1:3001/api/health}"

export PATH="${HOME}/.local/bin:${PATH}"

if [[ "${CELEVENTIC_FOUNDER_AUTHORIZE_PREVIEW_PROMOTE:-}" != "1" ]]; then
  echo "REFUSE: set CELEVENTIC_FOUNDER_AUTHORIZE_PREVIEW_PROMOTE=1 after reviewing this script." >&2
  exit 2
fi

if ! command -v gh >/dev/null 2>&1; then
  echo "REFUSE: install gh (see promote procedure in REBUILD_CHECKLIST.md)." >&2
  exit 2
fi

if ! gh auth status >/dev/null 2>&1; then
  echo "REFUSE: gh is not authenticated. Run: gh auth login" >&2
  echo "Or: printf '%s\\n' \"\$GH_TOKEN\" | gh auth login --with-token" >&2
  exit 2
fi

PROD_BEFORE="$(curl -sS -m 8 "$PROD_HEALTH")"
echo "production health before promote: $(printf '%s' "$PROD_BEFORE" | python3 -c 'import sys,json; d=json.load(sys.stdin); print(d.get("build",{}).get("shortCommit"), d.get("build",{}).get("buildId"))' 2>/dev/null || echo unknown)"

mkdir -p "$DOWNLOAD_DIR"
if [[ "${CELEVENTIC_CI_SKIP_DOWNLOAD:-}" != "1" ]]; then
  gh run download "$RUN_ID" --repo "$REPO" --name "$ARTIFACT_NAME" --dir "$DOWNLOAD_DIR"
fi

if [[ -f "$DOWNLOAD_DIR/build-manifest.json" ]]; then
  MANIFEST_COMMIT="$(python3 -c "import json; print(json.load(open('$DOWNLOAD_DIR/build-manifest.json'))['sourceCommit'])")"
  if [[ "$MANIFEST_COMMIT" != "$EXPECTED_COMMIT" ]]; then
    echo "REFUSE: build-manifest sourceCommit $MANIFEST_COMMIT != $EXPECTED_COMMIT" >&2
    exit 3
  fi
fi

ARCHIVE="$(find "$DOWNLOAD_DIR" -maxdepth 2 -type f \( -name '*.tar.gz' -o -name '*.tgz' \) | head -1)"
if [[ -z "$ARCHIVE" ]]; then
  echo "REFUSE: no tarball in $DOWNLOAD_DIR" >&2
  ls -la "$DOWNLOAD_DIR" >&2
  exit 3
fi

ACTUAL_SHA256="$(sha256sum "$ARCHIVE" | awk '{print $1}')"
if [[ -f "$DOWNLOAD_DIR/SHA256SUMS" ]]; then
  SUMS_LINE="$(awk -v base="$(basename "$ARCHIVE")" '$2 == base {print $1}' "$DOWNLOAD_DIR/SHA256SUMS" | head -1)"
  if [[ -n "$SUMS_LINE" && "$ACTUAL_SHA256" != "$SUMS_LINE" ]]; then
    echo "REFUSE: tarball sha256 does not match SHA256SUMS sidecar" >&2
    exit 4
  fi
elif [[ -n "$EXPECTED_TARBALL_SHA256" && "$ACTUAL_SHA256" != "$EXPECTED_TARBALL_SHA256" ]]; then
  echo "REFUSE: archive sha256 mismatch" >&2
  exit 4
fi
echo "verified inner tarball sha256=$ACTUAL_SHA256 (GitHub bundle digest ref $GITHUB_ARTIFACT_DIGEST)"

STAGE_NAME="$(python3 - "$ARCHIVE" <<'PY'
import tarfile, sys
with tarfile.open(sys.argv[1], "r:gz") as archive:
    print(archive.getmembers()[0].name.split("/")[0])
PY
)"
if [[ -z "$STAGE_NAME" ]]; then
  echo "REFUSE: could not read stage name from archive" >&2
  exit 5
fi

# Packaged archives use runtime-integration-<shortsha>-<buildId>/ as the top-level directory.
PACKAGED_BUILD_ID="${STAGE_NAME##*-}"
RUNTIME_ROOT="/home/celeadmin/apps/celeventic-preview-runtime-${PACKAGED_BUILD_ID}"
if [[ -e "$RUNTIME_ROOT" ]]; then
  echo "REFUSE: runtime dir already exists: $RUNTIME_ROOT" >&2
  exit 6
fi

mkdir -p "$RUNTIME_ROOT"
tar -xzf "$ARCHIVE" -C "$RUNTIME_ROOT"
STAGE_DIR="$RUNTIME_ROOT/$STAGE_NAME"
if [[ ! -f "$STAGE_DIR/start-runtime.sh" ]]; then
  echo "REFUSE: start-runtime.sh missing under $STAGE_DIR" >&2
  exit 7
fi

if [[ ! -f "$PREVIEW_ROLLBACK_ENV" ]]; then
  echo "REFUSE: missing preview rollback env: $PREVIEW_ROLLBACK_ENV" >&2
  exit 8
fi
if [[ ! -f "$HTTPS_OVERLAY" ]]; then
  echo "REFUSE: missing HTTPS overlay: $HTTPS_OVERLAY" >&2
  exit 8
fi

cp -a "$HTTPS_OVERLAY" "$STAGE_DIR/preview-https-origin.env"

python3 - "$STAGE_DIR" <<'PY'
from pathlib import Path
import sys

stage = Path(sys.argv[1])
nb = stage / "node_modules" / ".bin" / "next"
target = stage / "node_modules" / "next" / "dist" / "bin" / "next"
if not target.is_file():
    print("REFUSE: packaged next binary missing", file=sys.stderr)
    raise SystemExit(8)
nb.parent.mkdir(parents=True, exist_ok=True)
if nb.is_symlink() or nb.exists():
    nb.unlink()
nb.symlink_to("../next/dist/bin/next")
PY

PREV_PID="$(ss -tlnp 2>/dev/null | awk '/127.0.0.1:3000/{print}' | sed -n 's/.*pid=\([0-9]*\).*/\1/p' | head -1 || true)"
if [[ -n "$PREV_PID" ]]; then
  PREV_CWD="$(readlink "/proc/${PREV_PID}/cwd" || true)"
  echo "stopping preview pid=$PREV_PID cwd=$PREV_CWD (previous runtime preserved on disk)"
  kill -TERM "$PREV_PID"
  for _ in $(seq 1 30); do
    kill -0 "$PREV_PID" 2>/dev/null || break
    sleep 0.4
  done
fi

LOG="/home/celeadmin/logs/preview-${PACKAGED_BUILD_ID}-promote.log"
python3 - "$PREVIEW_ROLLBACK_ENV" "$STAGE_DIR/preview-https-origin.env" "$STAGE_DIR" "$LOG" <<'PY'
import ast, pathlib, subprocess, sys
rollback, overlay, root, log_path = sys.argv[1:]
env = {}
for line in pathlib.Path(rollback).read_text().splitlines():
    if not line or "=" not in line:
        continue
    k, v = line.split("=", 1)
    env[k] = ast.literal_eval(v)
for line in pathlib.Path(overlay).read_text().splitlines():
    s = line.strip()
    if not s or s.startswith("#") or "=" not in s:
        continue
    k, v = s.split("=", 1)
    env[k] = v
env["NODE_ENV"] = "production"
env["NEXT_DIST_DIR"] = env.get("NEXT_DIST_DIR") or ".next-verify"
env["PORT"] = "3000"
log = open(log_path, "ab")
proc = subprocess.Popen(
    ["bash", "start-runtime.sh"],
    cwd=root,
    env=env,
    stdout=log,
    stderr=log,
    start_new_session=True,
)
print("started_pid", proc.pid)
PY

for _ in $(seq 1 40); do
  if curl -sf -m 2 http://127.0.0.1:3000/api/health >/dev/null; then
  break
  fi
  sleep 0.4
done

curl -sS -m 12 http://127.0.0.1:3000/api/health | python3 -m json.tool

PROD_AFTER="$(curl -sS -m 8 "$PROD_HEALTH")"
python3 - "$PROD_BEFORE" "$PROD_AFTER" <<'PY'
import json, sys
before, after = json.loads(sys.argv[1]), json.loads(sys.argv[2])
if before.get("build", {}).get("buildId") != after.get("build", {}).get("buildId"):
    print("REFUSE: production BUILD_ID changed during preview promote", file=sys.stderr)
    sys.exit(9)
print("production BUILD_ID unchanged:", after.get("build", {}).get("buildId"))
PY

cd "$INTEGRATION_ROOT"
CELEVENTIC_A14_STRICT=1 \
  CELEVENTIC_EXPECTED_COMMIT="$EXPECTED_COMMIT" \
  CELEVENTIC_PREVIEW_ORIGIN="$PREVIEW_ORIGIN" \
  bash docs/engineering/assignment-14/post-rebuild-verify.sh

echo "OK: preview runtime $STAGE_DIR (previous $PREVIOUS_RUNTIME kept for rollback)"