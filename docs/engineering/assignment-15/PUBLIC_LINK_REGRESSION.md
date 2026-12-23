# 8. Existing public link regression

**Origin:** `https://www.celeventic.com`  
**Script:** [`public-link-regression.sh`](./public-link-regression.sh)  
**Transcript:** `artifacts/assignment-15/public-link-regression-2026-12-21.txt`  
**Tokens:** invitation uniqueLinks, guest QR tokens, and NFC tokens are redacted.

## Results (2026-12-21)

| Pattern | Result |
|---|---|
| Apex → www | 301 **PASS** |
| Home, login, forgot-password, guide, marketplace, invitations catalogue, legal | 200 **PASS** |
| Existing invitation slug `/invite/<slug>` | 200 **PASS** |
| Existing invitation uniqueLink `/invite/<uniqueLink>` | 200 **PASS** |
| Event-day `/invite/<uniqueLink>/event-day` | 200 **PASS** |
| Event site `/e/<slug>` | 200 **PASS** |
| CeleYou `/u/<card>` and `/u/<username>` | 200 **PASS** |
| Vendor `/vendors/<slug>` | 200 **PASS** |
| NFC `/n/<token>` | 307 to `https://www.celeventic.com/card/<slug>` **PASS** host |
| Guest QR `/qr/<token>` | 307 to `/invite/<redacted>?guest=<redacted>` **PASS** |
| Payment webhook GET `/api/payments/webhook` | 405 (POST endpoint exists) |
| Unauth `/dashboard` | 307 `https://localhost:3001/api/auth/signin?...` **FAIL_ORIGIN** |
| Unauth `/admin` | 307 localhost **FAIL_ORIGIN** |
| `/venues` | 404 |
| `/qr/scan` | 200 Invalid Link |
| `/tickets/catalogue` | 404 |

Script exit is fail-closed on localhost auth Locations (`fail_origin=2`).

## Not covered this pass

- Every one of 631 invitation URLs (sampled).
- Ticket retrieval URLs (`tickets` count is 0).
- Payment **POST** callbacks with real provider signatures.
- Physical NFC tap.
- Off-host clients / mobile browsers.
- Media URLs inside invitations (sampled pages returned 200; asset-level crawl not run).

Existing invitation, CeleYou, vendor, NFC redirect, and guest QR **patterns worked** on live production. Protected-route recovery **does not**.
