# Assignment 18 — Platform parity matrix

**Captured:** 2026-12-23T11:30Z–11:32Z  
**Compared:**

| Surface | Commit | BUILD_ID |
|---|---|---|
| Production www | `c1c5b0f62091` | `UmflPCxFWV_iMjl7_kGb_` |
| Preview `:3000` | `c1e88f98dbd7` | `nJPaPoDUN1DI9keYa-RsZ` |
| Release B candidate (prior isolated) | `a191961f` | `YYEdFxSit4ujyiLVVq87-` |

**HTTP probes this pass:** live `curl` to www and loopback preview. Candidate column inherits Assignment 17 isolated `:3038` / parity lab unless noted.  
**Earlier evidence:** `/tmp/a17-parity-20261223T102128Z/route-matrix.json`, screenshots under `/tmp/a17-parity-20261223T102128Z/shots/`.

Status key: **VERIFIED** · **PARTIAL** · **NOT VERIFIED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

A 200 response is **not** full commercial acceptance.

## Route matrix (refreshed probes)

| Route / product | Production www (11:30Z) | Preview `:3000` (11:30Z) | Candidate (A17 isolated) | Gap / correction | Status |
|---|---|---|---|---|---|
| `/api/health` | 200; `c1c5b0f6` | 200; `c1e88f98` | 200; `a191961f` | Identity triad differs | **VERIFIED** |
| `/` homepage | 200; Dec 9 Event OS generation (~376k HTML) | 200; CeleYou super-app (~494k HTML) | 200; super-app; copy differs from preview headline | www not on platform RC | **VERIFIED** gap |
| `/auth/login` | 200 | 200; Google button present | 200; class preview | Google OAuth broken on www without env | **PARTIAL** |
| `/dashboard` unauth | **307** → `https://www.celeventic.com/auth/login?callbackUrl=%2Fdashboard` | 307 loopback | 307 → www login with forwarded headers | Gate A origin | **VERIFIED** redirect; sign-in **NOT VERIFIED** |
| `/admin` unauth | 307 → www login | 307 loopback | same class | same | **VERIFIED** redirect; sign-in **NOT VERIFIED** |
| `/shop` CeleMarket | **404** | **200** | **200** (0 products on migrated prod copy) | www missing route | **VERIFIED** |
| `/tickets/catalogue` | **404** | **200** | **200** (82 templates) | www missing route | **VERIFIED** |
| `/invitations` | 200 | 200 | 200 | — | **VERIFIED** HTTP |
| `/venues` | **404** | 307 → marketplace | 307 | www 404 | **VERIFIED** |
| `/memorybook/demo` | **404** | 200 | 200 | www missing | **VERIFIED** |
| `/studio/memorybook` | **404** | 307 login | 307 | schema/tables on RC | **VERIFIED** source |
| `/qr/scan` | **200** (production page) | 307 → `/dashboard/scan` | 307 alias | behavior change on RC | **PARTIAL** — preserve entry contract |
| Dashboard CelePocket / CelePay / workspace / etc. | pages absent in www source (~191 routes) | present (~235) | present | platform generation | **VERIFIED** source gap |
| CeleMe admin | absent on www | present | present | calling **501** on RC | **VERIFIED** fail-closed |
| CelePalm `/palm` | absent | 200 | 200 | matching gated | **VERIFIED** fail-closed |
| Public CeleYou / NFC / guest QR | A17 regression PASS | present | present | must survive migrate | **VERIFIED** current production links |
| EN / FR / zh | public pages exist | i18n on preview | A17 isolated DOM fr/zh | zh fonts **PARTIAL** on host | **PARTIAL** |
| Commerce live money | gated / absent routes | sandbox messaging | sandbox | not live checkout | **NOT APPLICABLE** |
| `/api/payments/methods` Paystack | `connected: false` (11:42Z) | `connected: false` | credentials required | live/preview keys absent | **Credentials missing** |
| `/admin/integrations` | 307 login; API 403 unauth | 307 login; API 403 unauth | hub in candidate source | Addendum A repairs not on www/preview bytecode | **PARTIAL** |

## Preview vs candidate (A17 recapture)

- Public HTTP status for sampled routes: **matched** between preview and candidate (`preview_candidate_status_mismatches []`).
- Visual/copy: **not** byte-identical (homepage headline, HTML size, catalogue layout).
- Candidate is **21 commits ahead** of preview `c1e88f98` on published RC branch; preview is dev runtime, candidate is deploy target.

## Production vs preview — live delivery gap

| Signal | www | preview |
|---|---|---|
| `/shop` | 404 | 200 |
| `/tickets/catalogue` | 404 | 200 |
| Health commit | Gate A hotfix on old generation | super-app generation |

Release A repaired auth **origin**; it did **not** ship the 235-route / schema-61 platform.

## Required before live platform acceptance

1. Publish a new CI-green candidate that includes Addendum A repairs; `a191961f` is the last published RC and is not the Addendum A final candidate. Then authorized Release B deploy + live migrate 42→61.
2. Founder signed-in journeys on www after cutover.
3. 12B commercial acceptance complete or explicitly waived.
4. Resolve `/qr/scan` entry behavior vs legacy www 200 if customers depend on current URL.
5. Worker + uploads mapping per approval package.

## Safety

- No production deploy in this matrix refresh.
- Preview is **not** production.
- Candidate isolated runtimes were stopped after A17 capture.

**Overall platform parity vs preview/super-app: PARTIAL on www; NOT VERIFIED for signed-in production journeys.**