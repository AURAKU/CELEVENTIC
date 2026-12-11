# Production URL policy

Canonical customer origin: `https://www.celeventic.com`.

This is the only Celeventic origin that may appear on a link a guest, payer, or inbox receives. The helper is `src/lib/app-url.ts`. `resolveAppUrl`, `getServerAppUrl`, `getAppUrlFromEnv`, and `customerShareOrigin` all use it.

## What must not appear in customer links

- `http://` for a Celeventic host
- apex `celeventic.com` (no `www`)
- `celeventic.org`, `celeventic.online`, and their `www` forms
- any other subdomain of those names, including preview names
- `localhost`, `127.0.0.1`, `::1`, `0.0.0.0`, `*.local`
- RFC1918 and link-local addresses (`10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `169.254.0.0/16`)
- a `Host` or `X-Forwarded-Host` value that is not exactly `www.celeventic.com` over `https`

A missing or invalid production origin is replaced with `https://www.celeventic.com`. It is not replaced with localhost.

Password-reset email, payment-provider callback / return / redirect / cancellation URLs, and encoded QR or NFC payloads must be canonical before they leave the process. A stored integration URL on any other host is refused. Checkout is not opened and the provider is not called. The stored value is not rewritten in the database.

Path, query, and hash are kept when only the origin host changes. QR tokens, NFC tokens, invitation slugs, and route paths are not regenerated.

## Development and test

`http://localhost` and `http://127.0.0.1` are allowed only outside production, and only with an explicit port. `localCallbackBase` stays on that non-production path and does not trust a non-loopback host. NextAuth `trustHost` is not enabled in production; production auth uses `NEXTAUTH_URL`.

## Venue LAN

Event Guide offline QR (`EVENT_GUIDE_OFFLINE`, `venueLocalUrl`) may point at a private venue address on the event Wi-Fi. That address is not a Celeventic public origin and is not rewritten onto `www`. Do not run those URLs through `sanitizePublicUrl`.

## Media CDN

`media.celeventic.com` is the media CDN. Customer-link pinning must not rewrite it to `www`. Third-party API hosts (Paystack, Hubtel, Flutterwave, Stripe, Google, Resend, S3) are not rewritten.

## Host header

Do not build a customer URL from `Host` or `X-Forwarded-Host` unless the host is exactly `www.celeventic.com` and `X-Forwarded-Proto` is `https`. Apex-to-www redirect is already done at the edge (`https://celeventic.com/` returns 301 to `https://www.celeventic.com/`). Do not add a second redirect in the app or reload production nginx for this policy.

## Stored URLs

Do not bulk-replace origins in the database. NFC and QR tokens are not part of the origin and must survive any future migration. Before any stored-URL migration, dry-run it: list distinct hosts, exclude `media.celeventic.com`, venue LAN rows, and third-party hosts, and change only the origin of Celeventic-owned absolute URLs. Keep path and query. Do not apply the write until that dry-run is reviewed.

Public-origin pinning is tested in `src/lib/__tests__/app-url.test.ts` and `src/lib/payments/__tests__/provider-return-url.test.ts`. Those tests do not mark product routes verified.

## Production database

The running production app uses SQLite, not PostgreSQL. This release does not add a migration and does not refuse a `file:` database on `https://www.celeventic.com`. The integration branch's live-charge guard treats every `file:` database as a local copy and would stop production checkouts. That guard is not part of this release. Checkout still refuses a callback whose origin is not the canonical production origin.
