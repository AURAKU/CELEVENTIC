# Live domain verification

Checked 11 December 2026 from the integration host. No credentials were read.

| Check | Result |
|---|---|
| `https://celeventic.com/` | HTTP 301, `location: https://www.celeventic.com/` |
| `https://www.celeventic.com/` | HTTP 200 |
| Authenticated customer, merchant, or admin journey on the live domain | Not run |
| Production git commit | Not read. Do not assume it equals `f16ad02c` |
| Production database migrations | Not read |
| Payment and biometric flags on the server | Not read |

Integration preview used for product evidence is `http://127.0.0.1:3025`. Ports 3000 and 3001 were not restarted.

Until a feature is exercised on `www.celeventic.com` and the result is recorded here, its live classification stays unverified.

Customer-link origin rules are `docs/PRODUCTION_URL_POLICY.md`. This file is not that policy and it does not mark routes verified.
