# 3. Outstanding Assignment 14 defects

Assignment 14 is **not closed**. Serving preview BUILD remains `374a01a7`. Production BUILD remains `998b841`.

| ID | Defect | Preview BUILD | Production live | Blocker |
|---|---|---|---|---|
| A14-01 | Preview/share origin | PARTIAL — HTML still pins www | N/A for public www | Preview rebuild |
| A14-02 | HTTPS unauth redirect | Preview `:8443` still 307 to `https://localhost:3000` | **Production `/dashboard` and `/admin` 307 to `https://localhost:3001/api/auth/signin`** | Release A + preview rebuild |
| A14-03 | Caterers filter | API total 0 | Production Caterers total **0** | Rebuild / prod code |
| A14-04 | Vendor Save sign-in | Old client on BUILD | Not re-accepted on prod | Rebuild |
| A14-05 | `/venues` | 404 | **404** | Rebuild / Release B |
| A14-06 | `/qr/scan` | Invalid Link | **Invalid Link** | Rebuild / Release B |
| A14-07 | Start Free contrast | Open on preview BUILD | Not re-scored on prod | Rebuild |
| A14-08 | Wedding/funeral contrast | Source only | Not scored | Rebuild + visual |
| A14-09 | Legal raw markdown | Open | **Production `/legal/privacy` still contains raw `[Data Rights](/legal/data-rights)`** | Rebuild / Release B |
| A14-10 | Ticket catalogue honesty | Preview shows 82 published templates | Production `/tickets/catalogue` **404** | Product gap on live site |
| A14-11 | Preview rebuild of HEAD | BLOCKED | — | Swap  > 2048 MiB; CI typecheck fail |
| A14-12 | Production protection | VERIFIED this pass | Untouched | Keep |
| A14-13 | Release A publish | BLOCKED | Auth origin still broken | Founder GitHub publish + CI |
| A14-14 | Physical devices | NOT DEVICE VERIFIED | NOT DEVICE VERIFIED | Founder devices |
| A14-15 | ClamAV | VERIFIED earlier | Scanner process running | Keep |
| A14-16 | Packaging extract | BLOCKED memory | — | Swap gate |
| A14-17 | Live money / calling / palm | Gated | Gated | Keep gated |
| A14-18 | Guide zh | Preview API English | Not re-probed as zh on prod | Rebuild |

A14 source fixes on git `57c72feb` are **not** in the serving preview BUILD and **not** in production.

Signed-in preview HTTPS auth on tailnet `:8443` was BROWSER VERIFIED in Assignment 14 after env restart. That does **not** repair production localhost redirects.
