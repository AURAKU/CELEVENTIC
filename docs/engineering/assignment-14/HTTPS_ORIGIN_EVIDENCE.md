# Assignment 14 — preview HTTPS origin evidence

**Captured:** 2026-12-21T10:13Z  
**Canonical preview origin:** `https://celeventic-dev-01.tailb4e137.ts.net:8443`  
**Serving BUILD:** `qAwRHu0suSgRofd1KSHXb` · commit `374a01a7` · restarted `2026-12-21T10:11:29Z`  
**Production `:3001`:** BUILD `GeUDPVA1srqOZmr7GsAjB` · PID unchanged · not mutated  
**Runtime:** `/home/celeadmin/apps/celeventic-preview-runtime-qAwRHu0suSgRofd1KSHXb`  
**Evidence dir:** `artifacts/assignment-14/https-origin/`

This pass applied preview-only process env and restarted `:3000`. It did **not** rebuild. Source helpers on git `57c72feb` are still absent from the serving BUILD.

## Process env after restart (non-secret)

| Key | Value |
|---|---|
| `NEXTAUTH_URL` | `https://celeventic-dev-01.tailb4e137.ts.net:8443` |
| `NEXT_PUBLIC_APP_URL` | same |
| `CELEVENTIC_APP_ENV` | `preview` |
| `CELEVENTIC_PREVIEW_ORIGIN` | same HTTPS origin |
| `DATABASE_URL` | `file:/home/celeadmin/apps/celeventic-integration/prisma/integration-test.db` |
| `AUTH_TRUST_HOST` | `true` (auth.ts still disables `trustHost` because `NEXTAUTH_URL` is no longer loopback) |

Rollback snapshot (mode 600, host-only): `/tmp/cele-preview-env-rollback.env`  
URL overlay (no secrets): runtime `preview-https-origin.env`

## What the restart fixed (BUILD / BROWSER)

| Check | Result |
|---|---|
| HTTPS health | 200, same BUILD |
| NextAuth providers `signinUrl` | tailnet HTTPS `:8443` |
| CSRF / callback cookies | `__Host-next-auth.csrf-token`, `__Secure-next-auth.callback-url` = HTTPS origin; `Secure; HttpOnly; SameSite=Lax` |
| Missing / mismatched CSRF POST | 302 `…/api/auth/signin?csrf=true` |
| Chromium login page on `:8443` | 200, secure context |
| Customer A / organizer / admin HTTPS login | Session issued; `__Secure-next-auth.session-token` |
| Signed-in `/dashboard` | 200 on HTTPS origin (screenshots) |
| Customer / organizer `/admin` | 307 refuse `admin_forbidden` |
| Admin `/admin` | 200 Command Centre |
| Session persistence + logout | persisted, then cleared |
| Camera / microphone policy | `camera=(self), microphone=(self)`; Chromium `isSecureContext=true`, permissions `prompt` |
| CeleMe inbox | Loaded after wait; UI reported Realtime · Live (`EventSource` `/api/v2/realtime/stream`); empty inbox; unauth `/api/messages` 401; unauth SSE 401. Two-device send **NOT VERIFIED**. |
| ClamAV / media worker | PONG; worker PIDs unchanged |
| Production | health unchanged |

## What the restart did not fix (serving BUILD still `374a01a7`)

| Check | Result |
|---|---|
| Unauth HTTPS `/dashboard`, `/admin`, `/dashboard/scan` | 307 `Location: https://localhost:3000/auth/login?…` |
| Browser follow of that Location | `ERR_SSL_PROTOCOL_ERROR` (`localhost` has no TLS) |
| Share / canonical HTML | still contains `https://www.celeventic.com`; no tailnet origin |
| `/venues`, Caterers, `/qr/scan`, Guide zh | unchanged defects |
| Forged `Host: evil.ts.net` | did not become a trusted preview origin; still localhost login leak |

**Workaround until rebuild:** open `/auth/login` on the HTTPS origin directly. After a session exists, `/dashboard` stays on `:8443`.

## SSH-tunnel access

Unauthenticated `http://127.0.0.1:3000` and `Host: localhost:3030` still 307 to the matching loopback login URL.  
Authenticated HTTP tunnel login is degraded: NextAuth now sets **Secure** cookies, which browsers do not store on `http://`. Use the tailnet HTTPS origin for signed-in preview work.

## Status

- Preview HTTPS origin + Secure cookies: **BROWSER VERIFIED** on this BUILD after restart  
- Protected-route `Location` host: **PARTIAL** (still localhost until rebuilt middleware)  
- Share links: **OPEN** on serving BUILD  
- Physical devices: **NOT DEVICE VERIFIED** — see [`DEVICE_TESTING.md`](./DEVICE_TESTING.md)  
- Commercial completion: **not claimed**
