# Assignment 17 — visual and functional parity

**Captured:** 2026-12-23T10:24Z  
**Compared:** preview `:3000` / Tailscale `:8443` (`c1e88f98` / `nJPaPoDUN1DI9keYa-RsZ`), production www (`998b841` / `GeUDPVA1srqOZmr7GsAjB`), isolated candidate `:3038` (`a191961f` / `YYEdFxSit4ujyiLVVq87-`) against a migrated production **copy**.  
**Candidate runtime was stopped after capture.** Production was not deployed.

HTTP probes: `/tmp/a17-parity-20261223T102128Z/route-matrix.json`  
Screenshots: `/tmp/a17-parity-20261223T102128Z/shots/`  
Earlier isolated authenticated candidate browser sample: `/tmp/a17-release-b-accept-a191961f-20261223T0920Z/`

A 200 or a matching screenshot is not full acceptance. Authenticated end-to-end actions on production remain **NOT VERIFIED**.

Status key: **VERIFIED** · **PARTIAL** · **NOT VERIFIED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

## Route comparison

| Route / product | Production www | Preview | Candidate | Missing / correction | Evidence | Backend / persistence | Status |
|---|---|---|---|---|---|---|---|
| `/` landing + nav | 200; old Event OS landing; Services / Invitations / Marketplace / Pricing | 200; CeleYou super-app; Home / Services / Events / Discover; search | 200; CeleYou super-app; headline/nav generation closer to preview than www | Live must receive approved candidate/preview platform, not Release A | `www-home.png`, `preview-home.png`, `candidate-home.png` | Public page; no write | **VERIFIED** difference |
| `/auth/login` | 200; Welcome back; email or phone | 200; same form plus Google | 200; same as preview | Production Google OAuth separately broken (`client_id is required`) | `www-login.png`, `preview-login.png`, `candidate-login.png` | Credentials POST on www returned 401 for unknown identifier | **PARTIAL** signed-in production |
| `/dashboard` unauth | 307 → `https://localhost:3001/api/auth/signin` | 307 → loopback login | 307; with www forwarded headers → `https://www.celeventic.com/auth/login` | Gate A / Release B must emit canonical www login | public-link-regression `FAIL_ORIGIN` | Session gate | **VERIFIED** production defect |
| `/admin` unauth | 307 localhost sign-in | 307 loopback login | same class as dashboard | same | public-link-regression | Admin role gate after login | **VERIFIED** production defect |
| `/invitations` | 200 | 200 | 200 | none at HTTP | route matrix | public catalogue | **VERIFIED** HTTP |
| Invitation Studio / templates | `/invitations` 200; studio behind auth | same class | same class | authenticated studio not re-run this pass on production | prior isolated candidate sample | invitation records on production.db | **PARTIAL** |
| `/tickets/catalogue` Ticketing | **404** | 200; 82 templates / 15 collections | 200; 82 templates / 15 collections; filters wrap; cards below first viewport until scroll | Production missing catalogue | `www-catalogue.png`, `preview-catalogue.png`, `candidate-catalogue-wait.png` | catalogue data in newer schema | **VERIFIED** public page gap |
| Ticketing Studio / venues layouts | unauth 307; production source has no `/dashboard/ticketing/studio` | unauth 307 to login | unauth 307 to login | production lacks those pages | source census 191 vs 235 | needs Release B schema | **VERIFIED** source gap; auth UI **NOT VERIFIED** live |
| `/shop` CeleMarket | **404** | 200; 1 lab product from integration-test.db; “Payment is not taken here.” | 200; 0 products on migrated production copy | Production missing shop; candidate empty because production copy has no published products | `preview-shop.png`, `candidate-shop.png`, `www-shop.png` | unpaid/sandbox only; live payment rails remain gated | **VERIFIED** route; commerce live-money **NOT APPLICABLE** |
| `/venues` | **404** | 307 → `/marketplace?listing=venues` | 307 same class | production 404 | route matrix | marketplace | **VERIFIED** |
| `/studio/memorybook` | **404** | 307 login | 307 login | production missing | route matrix | `memory_books` absent on production; created empty on migrate copy | **VERIFIED** source; live MemoryBook **NOT VERIFIED** |
| `/memorybook/demo` | **404** | 200 | 200 | production missing | route matrix | public demo | **VERIFIED** HTTP |
| CeleYou `/u`, NFC `/n`, guest QR | public-link-regression PASS | present | present | continuity must survive Release B | public-link-regression 10:21Z | production records | **VERIFIED** current live links |
| `/qr/scan` | 200 on production | 307 → `/dashboard/scan` | 307 → `/dashboard/scan` | candidate follows preview alias, not production 200 page | route matrix | admission | **PARTIAL** behavior change; Release B must preserve scan entry |
| CelePocket / CelePay / CeleBusiness / CeleFind / CeleRewards / workspace | production source lacks these dashboard pages; unauth 307 still happens via auth gate | pages exist; unauth 307 | pages exist; unauth 307 | production cannot serve these products | source census | Release B migrations add tables | **VERIFIED** source gap |
| CeleMe | production lacks `/admin/celeme` | present | present | calling remains fail-closed | earlier isolated `GET /api/messages/calls` **501** `CM4_INFRASTRUCTURE_REQUIRED` | do not enable calling | **VERIFIED** honesty on candidate lab |
| CelePalm | production lacks `/palm` | `/palm` 200 | `/palm` 200 | matching remains gated | earlier isolated recognize `MATCHER_NOT_CONFIGURED` | do not enable matching | **VERIFIED** fail-closed on candidate lab |
| Admin Command Centre | `/admin` exists on production | newer admin routes added | newer admin routes added | 12B configuration engine **NOT IMPLEMENTED** | 12B register | admin auth | **PARTIAL** |
| EN / FR / zh | production login/home exist | preview i18n | isolated candidate login FR/zh DOM earlier | zh visual fonts missing on this host | accept lab shots | catalogs | **PARTIAL** |
| WeddingOS / FuneralOS / CorporateOS | production invitation experiences exist in older generation | newer invitation OS in preview/candidate | same page count as preview | full OS journey matrix not re-run this pass | not every template screenshotted | invitation records | **PARTIAL** |
| Responsive | not fully re-run | earlier candidate 390×844 dashboard sample | earlier sample | full device matrix not claimed | accept lab mobile shot | — | **PARTIAL** |

## Preview vs candidate

Public HTTP status for the sampled routes matched between preview and candidate (`preview_candidate_status_mismatches []`).

Visual identity is not byte-identical:

- Preview homepage first viewport: “Your digital card. One tap away.”
- Candidate homepage first viewport: “One tap. They have you.”
- Candidate HTML is much larger than preview HTML.
- Catalogue filter layout differs; both expose 82 templates.
- Shop inventory differs because preview uses `integration-test.db` and the candidate boot used a migrated production copy.

Candidate `a191961f` is 21 commits ahead of preview `c1e88f98`. Preview is the running development experience. Candidate is the published unified RC. Neither is production.

## Production vs preview — material platform gap

Production and www share HTML hash `29ef9e1374f0db88`. Preview hash is `539320a605817546`. Production is missing 44 pages. `/tickets/catalogue` and `/shop` 404 on www and 200 on preview. That is the live-domain delivery gap.

Release A staging homepage length matches production (376330), not preview. Deploying Release A will not make www look like `:3000`.

## Required corrections before live platform acceptance

1. Complete Gate A so existing users can reach login from `/dashboard` and `/admin` without localhost.
2. Do not treat Gate A as the platform update.
3. Finish 12B commercial acceptance, including configuration engine or an explicit founder waiver.
4. Reconcile remaining candidate vs preview visual copy/layout if the founder requires preview-identical chrome.
5. Preserve `/qr/scan` customer entry behavior or publish a compatible alias.
6. Keep calling, biometric matching, tracking, and live financial rails gated.
7. After authorized Release B deploy: founder signs in on www and exercises accepted journeys.

## Safety

- Candidate boot used lab secrets and a copied database.
- Isolated `:3038` was stopped.
- Live `production.db` remained 42 migrations.
- Live money, calling, and palm matching were not activated.
