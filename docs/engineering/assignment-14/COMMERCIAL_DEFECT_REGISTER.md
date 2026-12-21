# Assignment 14 — Commercial defect register

**Assignment:** 14 — Commercial Defect Resolution, Production Recovery and Platform Acceptance  
**Captured:** 2026-12-21T10:13Z  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Branch:** `integration/post-hetzner-migration`  
**HEAD:** `77de50ac`  
**Preview `:3000`:** BUILD `qAwRHu0suSgRofd1KSHXb` · commit `374a01a7` · restarted 10:11Z with HTTPS origin env  
**Production `:3001`:** BUILD `GeUDPVA1srqOZmr7GsAjB` · commit `998b84157e11` · healthy · **not mutated**  
**HTTPS preview:** Tailscale Serve `https://celeventic-dev-01.tailb4e137.ts.net:8443` → `127.0.0.1:3000` (tailnet only)  
**Memory gate:** REFUSE — swap_used ~2756 MiB > 2048. No rebuild, no portability extract, no production restart.  
**Release A candidate:** `c1c5b0f6` — founder publishes. This pass did not publish or verify a post-publication Release A.  
**WIP:** preserved. No `git add -A`. No merge to `main`.

Status vocabulary: **VERIFIED** · **IMPLEMENTED — VERIFICATION PENDING** · **PARTIAL** · **BLOCKED** · **NOT IMPLEMENTED** · **NOT APPLICABLE**

SOURCE = working tree. BUILD = currently serving preview/production. BROWSER = live HTTP/browser evidence on the serving BUILD.

Calling remains deferred. Live money remains gated. Palm matching remains gated.

---

## A14 commercial defects

| ID | Severity | SOURCE | BUILD | BROWSER | Summary | Evidence |
|---|---|---|---|---|---|---|
| A14-01 | High | IMPLEMENTED — VERIFICATION PENDING | PARTIAL — env applied, BUILD share pin remains | PARTIAL | Preview process now has `CELEVENTIC_APP_ENV=preview` and `NEXT_PUBLIC_APP_URL`/`NEXTAUTH_URL`/`CELEVENTIC_PREVIEW_ORIGIN` = `https://celeventic-dev-01.tailb4e137.ts.net:8443`. Serving BUILD `374a01a7` still treats `NODE_ENV=production` as public class, so HTML still pins `https://www.celeventic.com`. Source helpers on `57c72feb` need a rebuild. | [`HTTPS_ORIGIN_EVIDENCE.md`](./HTTPS_ORIGIN_EVIDENCE.md). Live `/` HTML contains www, not `:8443`. |
| A14-02 | High | IMPLEMENTED — VERIFICATION PENDING | PARTIAL | PARTIAL | Restart set NextAuth canonical origin to `:8443` and Secure cookies. Signed-in Chromium login from `/auth/login` reaches `/dashboard` on HTTPS. Unauth middleware `Location` is still `https://localhost:3000/auth/login` because serving BUILD lacks `trustedPreviewRequestOrigin`. Direct login is the workaround until rebuild. | HTTPS providers signinUrl `:8443`. Customer/organizer/admin session cookies Secure. Unauth `/dashboard` 307 localhost. Browser follow: `ERR_SSL_PROTOCOL_ERROR`. |
| A14-03 | High | IMPLEMENTED — VERIFICATION PENDING | Open on preview BUILD | Open | Marketplace category `Caterers` returned 0 while `catering` returned 1 (`Akosua Catering`, `vendors.category=catering`, no assignment). Source maps display names to slugs and legacy aliases (`Caterers`→`caterers`/`catering`). | Live API Caterers=0. Unit: `category-match.test.ts`. |
| A14-04 | Medium | IMPLEMENTED — VERIFICATION PENDING | Open on preview BUILD | PARTIAL | Unsigned vendor Save on `/vendors/[slug]` previously ignored 401. Source now prompts NextAuth sign-in when unsigned or 401. Unauth `POST /api/vendor-os/favorites` is 401 on the live BUILD. | Live API 401. Browser click of Save on current BUILD still the old client. |
| A14-05 | Medium | IMPLEMENTED — VERIFICATION PENDING | Open | Open | `/venues` 404 while `/api/venues` 200. Source adds `/venues` redirect to `/marketplace?listing=venues` so venue discovery stays on the marketplace owner. | Live `/venues` 404. |
| A14-06 | Medium | IMPLEMENTED — VERIFICATION PENDING | Open | Open | `/qr/scan` is resolved as an admission token and shows Invalid Link. Universal scanner remains `/dashboard/scan`. Source adds `/qr/scan` → `/dashboard/scan` and refuses to treat token `scan` as admission. Valid `/qr/[token]` admission URLs stay on the token route. | Live `/qr/scan` HTML contains Invalid Link. `/dashboard/scan` unauth 307 to login. |
| A14-07 | Medium | IMPLEMENTED — VERIFICATION PENDING | Open | Open | Invitations **Start Free** used outline (`bg-white`) plus `text-white`. SSR HTML still shows white-on-white classes on the serving BUILD. Source uses transparent background and white text. | Live `/invitations` SSR: `bg-white` + `text-white`. |
| A14-08 | Medium | IMPLEMENTED — VERIFICATION PENDING | Open | PARTIAL | Wedding/funeral readability: ix3 editorial wedding muted `#78716c` on `#f7f2ea` is 4.30:1; memorial muted on `#efeae3` is 4.01:1. Source darkens those muted tokens to `#6b645e` (≥4.5:1) without replacing layouts. Live `/invite/accept-invite-wedding` and `/invite/accept-invite-funeral` SSR the cinematic open gate; opened-card contrast was not screenshot-verified this pass. | Contrast calculation. Live invite titles: Ama & Kofi Wedding; Celebration of Life — Nana Yaa. |
| A14-09 | Medium | IMPLEMENTED — VERIFICATION PENDING | Open on BUILD | Open | Serving BUILD still emits visible markdown in legal body copy. **2026-12-21T10:16Z HTTPS probe:** `/legal/privacy` contains both `href="/legal/data-rights"` and the raw string `[Data Rights](/legal/data-rights)` outside `<script>`. Same raw-markdown pattern on `/legal/terms` and `/legal/data-rights`. Source renderer fix is on git `57c72feb` and needs rebuild. | HTTPS HTML probe. `legal-content-renderer.test.ts`. |
| A14-10 | Low | PARTIAL | Matches source modules | VERIFIED count on BUILD | Ticket catalogue published count is `listPremiumTemplates()` source modules, not a DB publication table. HTTPS `/tickets/catalogue` HTML contains **82** published templates. Honesty: this is catalogue inventory, not organizer-published ticket stock. | HTTPS `/tickets/catalogue` `82<!-- --> <!-- -->published templates`. |
| A14-11 | High | BLOCKED — source on origin | Open on `:3000` | Open | Serving preview remains BUILD `qAwRHu0suSgRofd1KSHXb` (`374a01a7`, 2026-12-19). Scoped fixes shipped on git `57c72feb`; rebuild checklist `af50cb5d` on `origin/integration/post-hetzner-migration`. Swap-safe `celeventic-controlled-integration-build.sh` not run — memory gate REFUSE (swap ~2759 MiB > 2048). See `REBUILD_CHECKLIST.md`. | `/api/health` preview commit ≠ `af50cb5d`. `check-memory-pressure.sh` REFUSE. |
| A14-12 | High | NOT APPLICABLE | Production protected | VERIFIED health | Production `:3001` remains BUILD `GeUDPVA1srqOZmr7GsAjB`. Not restarted, not redeployed, not migrated. | Production `/api/health` 200. |
| A14-13 | High | BLOCKED | BLOCKED | BLOCKED | Release A candidate `c1c5b0f6` is founder-publish only. This pass did not publish and cannot verify post-publication state. | Founder instruction. |
| A14-14 | Medium | Instructions ready | PARTIAL origin | NOT DEVICE VERIFIED | Device matrix can start at `/auth/login` on `:8443`. Unauth protected-route redirects still leak localhost. Physical devices were not in this agent pass. | [`DEVICE_TESTING.md`](./DEVICE_TESTING.md). |
| A14-15 | Low | VERIFIED | VERIFIED | VERIFIED | clamd Unix socket `/home/celeadmin/apps/celeventic-scanner/run/clamd.sock` answered `PONG`. | Direct Unix PING. |
| A14-16 | Medium | VERIFIED review | NOT RUN | NOT RUN | Packaging: `scripts/ci-package-build-artifact.mjs` already restores copied `node_modules` symlinks via `restoreCopiedNodeModuleSymlinks` and refuses remaining host-absolute links. Portability extract starts a runtime and was **not run** because the memory gate refuses. | Source review of packaging scripts. |
| A14-17 | High | BLOCKED | BLOCKED | BLOCKED | Live payments, live calling media, and palm matching remain gated. No live money was moved. | Assignment constraints. |
| A14-18 | Low | IMPLEMENTED — VERIFICATION PENDING | Open on preview BUILD | Open | Guide search/list API returned English `title`/`summary` when `locale=zh` despite static `guide_article.*` bundles. Source applies `localizeGuestGuideCardForLocale` in `guide.service.ts` and `search.ts`. | Live `/api/guides/search?locale=zh` still English until rebuild. `guide-card-locale.test.ts`. |

---

## Authenticated acceptance (preview BUILD, limiter allowed)

Synthetic `@celeventic.test` accounts from `/tmp/cele-founder-acceptance-accounts.md`. Passwords are not recorded here.

| Actor | Result | Notes |
|---|---|---|
| Unauthenticated `/admin` | Redirect to login | HTTP 307/login URL |
| Unauthenticated favorites POST | 401 | Save API is protected |
| Customer A HTTP login | VERIFIED | Session role GUEST; `/dashboard`, `/marketplace`, `/dashboard/venues`, `/dashboard/scan` 200 |
| Customer A `/admin` | VERIFIED refuse | Redirect `admin_forbidden` |
| Organizer HTTP login | VERIFIED | `/dashboard`, `/dashboard/events` 200; `/admin` refused |
| Admin HTTP login | VERIFIED | `/admin` and `/admin/celeme` 200 |
| HTTPS tailnet login | PARTIAL → signed-in VERIFIED | After 2026-12-21T10:11Z restart: customer A, organizer, and admin signed in on `:8443` with Secure session cookies; `/dashboard` 200; logout cleared. Unauth `/dashboard` still 307s to localhost. Evidence: `artifacts/assignment-14/https-origin/` |
| HTTPS admin | VERIFIED | Admin `/admin` 200; customer/organizer 307 `admin_forbidden` (Location host still localhost) |
| Login limiter | Allowed this pass | One successful login per actor; no 429 observed |

HTTP loopback acceptance does not replace physical-device HTTPS acceptance.

---

## Tests run this pass

| Suite | Result |
|---|---|
| `src/lib/__tests__/app-url.test.ts` | Pass, including preview origin and rejection of unmatched tailnet hosts |
| `src/lib/auth/__tests__/local-callback-origin.test.ts` | Pass, including configured tailnet redirect and `evil.ts.net` refusal |
| `src/services/vendor-os/__tests__/category-match.test.ts` | Pass |
| `src/components/landing/__tests__/discovery-links.test.ts` | Pass |
| `src/lib/legal/__tests__/legal-content-renderer.test.ts` | Pass |
| `src/lib/auth/__tests__/password-reset.test.ts` | Pass |
| Ticket published count (`listPremiumTemplates`) | 82 published / 82 total |
| `npm run test:ticketing-studio` | 52/52 pass |
| `guide-card-locale.test.ts` + `guide-platform.test.ts` | 25/25 pass |
| `scripts/check-memory-pressure.sh` | REFUSE swap 2184 > 2048 |
| Portability verify | Not run — memory gate |

A green unit test is not BUILD or BROWSER completion.

---

## Founder actions

1. When swap_used ≤ 2048 MiB, authorize a preview rebuild of HEAD onto `:3000` with isolated `NEXT_DIST_DIR`. Do not touch `:3001`.
1a. For a scoped commit (not `git add -A`): `bash docs/engineering/assignment-14/scoped-stage.sh` (dry-run), then `--apply`. Paths: [`SOURCE_INVENTORY.md`](./SOURCE_INVENTORY.md).
2. On that preview start, set:
   - `CELEVENTIC_APP_ENV=preview`
   - `CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443`
   - `NEXT_PUBLIC_APP_URL` and `NEXTAUTH_URL` to the same tailnet HTTPS origin  
   Keep production on `https://www.celeventic.com`.
3. After rebuild, re-verify A14-01 through A14-09 in the browser on HTTP and HTTPS, including unsigned Save, `/venues`, `/qr/scan`, Start Free contrast, legal links, Caterers filter, and wedding/funeral invite readability.
4. Publish Release A `c1c5b0f6` only if you choose to; verification of Release A happens after that publication.
5. Physical-device HTTPS acceptance waits on the rebuilt preview origin/auth redirect.
6. Keep calling, live money, and palm matching gated.
7. After rebuild: `CELEVENTIC_A14_STRICT=1 CELEVENTIC_EXPECTED_COMMIT="$(git rev-parse HEAD)" CELEVENTIC_PREVIEW_ORIGIN=https://celeventic-dev-01.tailb4e137.ts.net:8443 bash docs/engineering/assignment-14/post-rebuild-verify.sh` (must exit 0 before BUILD/BROWSER sign-off). Informal probe: same script without `CELEVENTIC_A14_STRICT`.

---

## Remaining limitations

- Serving preview BUILD does not contain these source fixes.
- Production was inspected only.
- Opened wedding/funeral invitation cards were not screenshot-scored after the cinematic gate.
- Ticket published count remains a source-module catalogue figure.
- Assignment 12B unified configuration engine remains unimplemented.
- No claim of commercial production readiness.
