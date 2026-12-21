# Assignment 14 — physical-device HTTPS testing

**Origin:** `https://celeventic-dev-01.tailb4e137.ts.net:8443`  
**Scope:** tailnet only. Funnel must stay off.  
**Do not** use production `https://www.celeventic.com` for these checks.  
**Do not** paste lab passwords into chat, tickets, or git.

Serving BUILD is still `374a01a7`. Unauthenticated `/dashboard` currently redirects to `https://localhost:3000/...`, which fails on a phone. Start at the login URL below.

## Device prep

1. Install Tailscale and join the same tailnet as `celeventic-dev-01`.
2. Confirm the device can open  
   `https://celeventic-dev-01.tailb4e137.ts.net:8443/api/health`  
   and that `build.buildId` is `qAwRHu0suSgRofd1KSHXb` until a rebuild.
3. Use Safari (iOS) and Chrome (Android) separately. Note OS version.
4. Allow camera and microphone when the scanner or CeleMe prompts.

## Required journeys

Use synthetic lab accounts from the founder credential store. One login per actor.

| # | Actor | Steps | Pass criteria |
|---|---|---|---|
| 1 | Unsigned | Open `/auth/login` on `:8443` | Padlock / valid cert; no certificate warning |
| 2 | Unsigned | Open `/dashboard` | Record whether Location is still `localhost`. Expected fail until rebuild |
| 3 | Customer A | Sign in from `/auth/login?callbackUrl=%2Fdashboard` | Lands on `/dashboard` on `:8443`; stays signed in after refresh |
| 4 | Customer A | Open `/admin` | Refused; record Location host |
| 5 | Organizer | Sign in; open `/dashboard/scan` | Scanner UI; grant camera; rear camera preview or honest “unavailable” |
| 6 | Organizer | Open `/dashboard/messages` | CeleMe inbox loads; “Realtime · Live” |
| 7 | Admin | Sign in; open `/admin` | Command Centre; customer accounts cannot |
| 8 | Any signed-in | Sign out, then `/dashboard` | Session gone |
| 9 | Organizer | Copy an invite / CeleYou share link | Record whether the host is `:8443` or `www.celeventic.com` |
| 10 | Two devices | Send one CeleMe message A→B | Message appears without refresh, or record polling delay |

## Camera / QR notes

- iOS Safari requires HTTPS for `getUserMedia`. This origin is HTTPS.
- Lab Chromium on the server has no rear camera (`Rear camera is unavailable on this device`). That is **not** a device result.
- `/qr/scan` on this BUILD still shows Invalid Link. Use `/dashboard/scan` after login.

## SSH tunnel (optional)

`http://localhost:3030` may still render public pages. Signed-in tunnel use is expected to fail while preview cookies are `Secure`. Prefer `:8443`.

## After rebuild

Repeat this matrix. STRICT verifier must exit 0. Unauth `/dashboard` Location must be the `:8443` login URL, not localhost. Share links must not mint production URLs from preview.

## Honesty

A phone screenshot of login is not commercial acceptance. Record failures. Live money, calling, and palm matching stay gated.
