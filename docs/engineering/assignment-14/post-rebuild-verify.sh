#!/usr/bin/env bash
# Assignment 14 — post-rebuild browser/HTTP checklist (preview :3000 only).
# Run after swap-safe rebuild and preview origin env are applied.
# Does not restart production or bypass the memory gate.
set -euo pipefail

BASE_HTTP="${CELEVENTIC_PREVIEW_HTTP:-http://127.0.0.1:3000}"
BASE_HTTPS="${CELEVENTIC_PREVIEW_HTTPS:-https://celeventic-dev-01.tailb4e137.ts.net:8443}"
TSIP="${CELEVENTIC_TAILNET_IP:-$(tailscale ip -4 2>/dev/null || true)}"

echo "=== health (HTTP) ==="
curl -sS -m 12 "${BASE_HTTP}/api/health" | head -c 400
echo

echo "=== A14-02 dashboard redirect (HTTPS) ==="
if [[ -n "${TSIP}" ]]; then
  CELEVENTIC_A14_HTTPS_DASHBOARD_LOCATION="$(
    curl -skI -m 12 --resolve "celeventic-dev-01.tailb4e137.ts.net:8443:${TSIP}" \
      "${BASE_HTTPS}/dashboard" | grep -i '^location:' | tr -d '\r' || true
  )"
else
  CELEVENTIC_A14_HTTPS_DASHBOARD_LOCATION="$(
    curl -skI -m 12 "${BASE_HTTPS}/dashboard" | grep -i '^location:' | tr -d '\r' || true
  )"
fi
echo "${CELEVENTIC_A14_HTTPS_DASHBOARD_LOCATION}"
export CELEVENTIC_A14_HTTPS_DASHBOARD_LOCATION

echo "=== A14-05 /venues ==="
curl -sS -o /dev/null -w '/venues HTTP %{http_code} redirect %{redirect_url}\n' -m 12 -L "${BASE_HTTP}/venues" || true

echo "=== A14-06 /qr/scan ==="
curl -sS -o /dev/null -w '/qr/scan HTTP %{http_code} redirect %{redirect_url}\n' -m 12 "${BASE_HTTP}/qr/scan" || true
curl -sS -m 12 "${BASE_HTTP}/qr/scan" | python3 -c '
import sys
h=sys.stdin.read()
print("qr_scan_invalid_link_html", "Invalid Link" in h)
print("qr_scan_dashboard_hint", "/dashboard/scan" in h[:4000])
'

echo "=== A14-03 Caterers API ==="
curl -sS -m 12 "${BASE_HTTP}/api/vendor-os/directory?category=Caterers" \
  | python3 -c 'import sys,json; d=json.load(sys.stdin); print("Caterers total", d.get("data",{}).get("total"))'

echo "=== A14-18 Guide zh API ==="
curl -sS -m 12 "${BASE_HTTP}/api/guides/search?q=organizer&locale=zh&limit=2" \
  | python3 -c 'import sys,json; d=json.load(sys.stdin); print([i.get("title") for i in (d.get("items") or [])[:2]])'

echo "=== A14-07 Start Free SSR snippet ==="
curl -sS -m 12 "${BASE_HTTP}/invitations" | python3 -c '
import sys,re
h=sys.stdin.read()
print("white_on_white_bg", bool(re.search(r"bg-white[^\"]{0,80}Start Free", h)))
print("transparent_start_free", "bg-transparent" in h and "Start Free" in h)
'

echo "=== A14-09 legal privacy link render ==="
curl -sS -m 12 "${BASE_HTTP}/legal/privacy" | python3 -c '
import sys
h=sys.stdin.read()
print("raw_markdown_visible", "[Data Rights](/legal/data-rights)" in h and "href=\"/legal/data-rights\"" not in h)
print("rendered_link", "href=\"/legal/data-rights\"" in h)
'

if [[ "${CELEVENTIC_A14_STRICT:-0}" == "1" ]]; then
  export CELEVENTIC_A14_STRICT=1
  echo "=== STRICT evaluation ==="
  python3 <<'PY' || exit 1
import json, os, re, subprocess, sys, urllib.request

base = os.environ.get("CELEVENTIC_PREVIEW_HTTP", "http://127.0.0.1:3000")
expected_commit = os.environ.get("CELEVENTIC_EXPECTED_COMMIT", "").strip()
failures = []

def get(url):
    with urllib.request.urlopen(url, timeout=15) as r:
        return r.read().decode("utf-8", "replace")

health = json.loads(get(f"{base}/api/health"))
commit = (health.get("build") or {}).get("commit") or ""
if expected_commit and commit != expected_commit:
    failures.append(f"health commit {commit!r} != expected {expected_commit!r}")

try:
    caterers = json.loads(get(f"{base}/api/vendor-os/directory?category=Caterers"))
    total = caterers.get("data", {}).get("total", 0)
    if total < 1:
        failures.append(f"Caterers total {total}")
except Exception as e:
    failures.append(f"Caterers API: {e}")

guides = json.loads(get(f"{base}/api/guides/search?q=organizer&locale=zh&limit=1"))
titles = [i.get("title", "") for i in guides.get("items") or []]
if not titles or titles[0] == "Create an Event":
    failures.append(f"Guide zh titles still English: {titles[:1]}")

inv = get(f"{base}/invitations")
if "bg-transparent" not in inv or "Start Free" not in inv:
    failures.append("Start Free missing bg-transparent in SSR")

privacy = get(f"{base}/legal/privacy")
if 'href="/legal/data-rights"' not in privacy:
    failures.append("legal privacy missing rendered data-rights link")

qr = get(f"{base}/qr/scan")
if "Invalid Link" in qr:
    failures.append("/qr/scan still shows Invalid Link")

# /venues should redirect, not 404 (do not follow redirects — urllib follows by default)
import urllib.error

class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None

venues_opener = urllib.request.build_opener(_NoRedirect)
venues_req = urllib.request.Request(f"{base}/venues", method="HEAD")
try:
    venues_opener.open(venues_req, timeout=15)
    failures.append("/venues returned 2xx without redirect (expected 307)")
except urllib.error.HTTPError as e:
    if e.code == 404:
        failures.append("/venues still 404")
    elif e.code not in (301, 302, 307, 308):
        failures.append(f"/venues unexpected HTTP {e.code}")

loc = os.environ.get("CELEVENTIC_A14_HTTPS_DASHBOARD_LOCATION", "")
if loc:
    low = loc.lower()
    if "localhost" in low or "127.0.0.1" in low:
        failures.append(f"HTTPS dashboard Location still loopback: {loc.strip()}")
    preview_origin = (os.environ.get("CELEVENTIC_PREVIEW_ORIGIN") or os.environ.get("CELEVENTIC_PREVIEW_HTTPS") or "").lower()
    host_needle = "tailb4e137.ts.net"
    if preview_origin and host_needle not in low and host_needle not in preview_origin:
        failures.append(f"HTTPS dashboard Location missing tailnet host: {loc.strip()}")
elif os.environ.get("CELEVENTIC_A14_STRICT") == "1":
    failures.append("HTTPS dashboard Location header missing (set CELEVENTIC_TAILNET_IP for resolve)")

if failures:
    print("STRICT FAIL:")
    for f in failures:
        print(" -", f)
    sys.exit(1)
print("STRICT PASS")
PY
fi

echo "Done. Compare BUILD commit in /api/health to integration HEAD before claiming BUILD VERIFIED."
echo "STRICT: CELEVENTIC_A14_STRICT=1 CELEVENTIC_EXPECTED_COMMIT=<sha> CELEVENTIC_PREVIEW_ORIGIN=<tailnet-https> bash $0"