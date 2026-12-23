# 9. Security and authorization test results

Production login with customer passwords was **not** executed in this pass (no production credential use). Results below are HTTP evidence.

## Production `https://www.celeventic.com`

| Check | Result | Status |
|---|---|---|
| TLS / www health | `/api/health` 200, BUILD `GeUDPVA1srqOZmr7GsAjB` | VERIFIED |
| NextAuth providers `signinUrl` / `callbackUrl` | `https://www.celeventic.com/api/auth/...` | VERIFIED canonical |
| CSRF cookie | `__Host-next-auth.csrf-token` Secure HttpOnly | VERIFIED |
| Callback cookie | `__Secure-next-auth.callback-url=https://www.celeventic.com` Secure | VERIFIED |
| Unauth `/dashboard` | 307 `https://localhost:3001/api/auth/signin?callbackUrl=%2Fdashboard` | **FAIL** |
| Unauth `/admin` | 307 localhost:3001 | **FAIL** |
| Following that redirect | curl SSL wrong version (HTTPS request to localhost HTTP port) | **FAIL** |
| Passkey provider | Absent on production providers; present on preview | PARTIAL |
| Password recovery pages | `/auth/forgot-password` and `/auth/reset-password` 200 | Pages load; email round-trip **NOT VERIFIED** |
| Authenticated customer session | Not run on production | **NOT VERIFIED** |
| Authenticated admin session | Not run on production | **NOT VERIFIED** |
| Logout / expiry | Not run on production | **NOT VERIFIED** |
| Google OAuth | Provider listed; consent flow not run | **NOT VERIFIED** |

Nginx already forwards `Host` and `X-Forwarded-Host`. Production systemd sets `NEXTAUTH_URL=https://www.celeventic.com` and `AUTH_TRUST_HOST=true`. Despite that, the **unauthenticated middleware Location uses `https://localhost:3001`**. That is the Release A defect, still live.

`FORCE_RESET_ADMIN_PASSWORD=false` on the production unit.

## Preview (not production)

Assignment 14: tailnet HTTPS NextAuth origin and Secure cookies after env restart. Unauth preview redirects still leak `localhost:3000` on BUILD `374a01a7`.

## Authorization CI

Integration GitHub CI never reached `test:authorization` on `d0052156` because typecheck failed first.

## 2026-12-22T12:12Z follow-up

Integration CI [`51050846598`](https://github.com/AURAKU/CELEVENTIC/actions/runs/51050846598) on `52e048a3` ran `test:auth` and `test:authorization` with **success**. That is CI evidence, not a live production login proof.

Live www unauth `/dashboard` and `/admin` still **307** to `https://localhost:3001/api/auth/signin?...`. Production authenticated sessions remain **NOT VERIFIED**.

## Secrets

No passwords, session tokens, or env secret values are recorded in Assignment 15 documents.
