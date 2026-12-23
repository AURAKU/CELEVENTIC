#!/usr/bin/env bash
# Assignment 15 — production public-link regression (read-only).
# Does not print invitation uniqueLinks, NFC tokens, guest QR tokens, or secrets.
set -euo pipefail

ORIGIN="${CELEVENTIC_PUBLIC_ORIGIN:-https://www.celeventic.com}"
PROD_DB="${CELEVENTIC_PROD_DB:-/home/celeadmin/apps/celeventic-production/prisma/production.db}"

python3 - "$ORIGIN" "$PROD_DB" <<'PY'
import sqlite3, subprocess, sys, os

origin, db = sys.argv[1], sys.argv[2]
rows = []

def probe(label, url, expect=None):
    p = subprocess.run(
        ["curl", "-sS", "-o", "/tmp/a15-link.html", "-D", "/tmp/a15-link.hdr", "-m", "15", "-w", "%{http_code}", url],
        capture_output=True, text=True,
    )
    code = p.stdout.strip() or "ERR"
    loc = ""
    try:
        for line in open("/tmp/a15-link.hdr"):
            if line.lower().startswith("location:"):
                loc = line.split(":", 1)[1].strip()
    except FileNotFoundError:
        pass
    shown_loc = loc
    if "guest=" in shown_loc:
        shown_loc = shown_loc.split("guest=")[0] + "guest=<redacted>"
    if "/invite/" in shown_loc:
        shown_loc = shown_loc.split("/invite/")[0] + "/invite/<redacted>" + (
            "?guest=<redacted>" if "guest=" in loc else ""
        )
    result = "PASS"
    if expect is not None and str(code) != str(expect):
        result = "CHECK"
    if "localhost" in loc or "127.0.0.1" in loc:
        result = "FAIL_ORIGIN"
    rows.append((label, code, shown_loc, result, url.split("?")[0][:80]))
    return code, loc

# Static / public patterns
probe("apex redirect", "https://celeventic.com/", "301")
probe("www home", f"{origin}/", "200")
probe("health", f"{origin}/api/health", "200")
probe("login", f"{origin}/auth/login", "200")
probe("forgot password", f"{origin}/auth/forgot-password", "200")
probe("guide", f"{origin}/guide", "200")
probe("marketplace", f"{origin}/marketplace", "200")
probe("invitations catalogue", f"{origin}/invitations", "200")
probe("legal privacy", f"{origin}/legal/privacy", "200")
probe("unauth dashboard", f"{origin}/dashboard", "307")
probe("unauth admin", f"{origin}/admin", "307")
probe("venues", f"{origin}/venues")
probe("qr scan alias", f"{origin}/qr/scan")
probe("tickets catalogue", f"{origin}/tickets/catalogue")
probe("payments webhook GET", f"{origin}/api/payments/webhook", "405")

if os.path.isfile(db):
    con = sqlite3.connect(f"file:{db}?mode=ro", uri=True)
    slug = con.execute("select slug from invitations where slug is not null limit 1").fetchone()
    link = con.execute("select uniqueLink from invitations where uniqueLink is not null limit 1").fetchone()
    event = con.execute("select slug from events where slug is not null limit 1").fetchone()
    card = con.execute("select slug from digital_business_cards where isPublished=1 limit 1").fetchone()
    user = con.execute("select normalized from celeyou_usernames limit 1").fetchone()
    vendor = con.execute("select slug from vendors where slug is not null limit 1").fetchone()
    nfc = con.execute("select publicToken from smartcard_nfc_devices where publicToken is not null limit 1").fetchone()
    guest = con.execute("select qrToken from guests where qrToken is not null and qrToken != '' limit 1").fetchone()
    con.close()
    if slug:
        probe("invite slug", f"{origin}/invite/{slug[0]}", "200")
    if link:
        probe("invite uniqueLink", f"{origin}/invite/{link[0]}", "200")
        probe("invite event-day", f"{origin}/invite/{link[0]}/event-day", "200")
    if event:
        probe("event public /e", f"{origin}/e/{event[0]}", "200")
    if card:
        probe("celeyou card slug /u", f"{origin}/u/{card[0]}")
    if user:
        probe("celeyou username /u", f"{origin}/u/{user[0]}")
    if vendor:
        probe("vendor profile", f"{origin}/vendors/{vendor[0]}", "200")
    if nfc:
        code, loc = probe("nfc /n token", f"{origin}/n/{nfc[0]}")
        # destination host must stay on public origin
        if loc and "www.celeventic.com" not in loc and not loc.startswith("/"):
            rows[-1] = (rows[-1][0], code, loc, "FAIL_HOST", rows[-1][4])
    if guest:
        probe("guest qr token", f"{origin}/qr/{guest[0]}")

print(f"{'LABEL':28} {'CODE':6} {'RESULT':10} LOCATION")
fails = 0
for label, code, loc, result, _ in rows:
    print(f"{label:28} {code:6} {result:10} {loc}")
    if result.startswith("FAIL"):
        fails += 1
origin_fails = sum(1 for r in rows if r[3] == "FAIL_ORIGIN")
print(f"rows={len(rows)} fail_host={fails} fail_origin={origin_fails}")
# Fail closed on localhost auth redirects or off-origin NFC hosts.
sys.exit(1 if fails or origin_fails else 0)
PY
