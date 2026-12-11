# Engineering tracker

Workstream: Celeventic universal icon system.
Branch: `feature/celeventic-universal-icon-system`
Base: `9635b3eb`
Host worktree: `/home/celeadmin/apps/celeventic-icon-system`
Not pushed. Ports 3000, 3001, 3025, and 3027 were not modified. This pass served the shell only on 127.0.0.1:3028.

## Icon system status

| Check | Status | Evidence |
| --- | --- | --- |
| Invisible CeleWallet and CelePass on dark tiles | VERIFIED, then corrected | Glyphs now use mid-tone accents on a light well. Brand registry hex values were left in place. |
| Events matching Event workspace | VERIFIED, then corrected | Calendar-and-spark versus a management board. |
| Studio matching Invitations | VERIFIED, then corrected | Pen nib versus an open envelope. |
| CelePocket label clipping | VERIFIED | Compact 4-column `line-clamp` plus the CeleAI registry name. Tiles now show the full name. |
| Uniform dark cards | VERIFIED | Light tiles stay white on the ivory shell canvas. Dark mode uses the shell tokens for the canvas (`#0b1220`), bar, type, borders, and hover, focus, selected, and disabled controls. Ticket publishing and studio routes keep `data-canvas="preserve"`. |
| Repeated Available badges | VERIFIED, then corrected | Available services omit the badge. Restricted, preview, sandbox, hardware, and coming soon stay labeled. |
| Small glyphs | VERIFIED, then corrected | Service wells are 56px with a 32px glyph. Featured Ticketing is 64px. |
| “Nav Discover / Scan / You” | VERIFIED, then corrected | English and French keys exist for Home, Discover, Scan, Messages, and You. |
| Prominent Ticketing | VERIFIED missing, then added | One launcher entry to the existing `/dashboard/tickets` route. CelePass stays on the product registry and is not a second home link. |
| Floating nav covering content | VERIFIED, then corrected | Mobile padding clears the raised Scan control and the safe area. Tablet and desktop use the sidebar. The phone bar is `md:hidden`. |
| Original registry | ADDED | `src/lib/icons/registry.ts`. |
| Live payments, biometrics, admission, entitlements | BLOCKED / unchanged | Flags and settlement code were not switched on. |

Browser, typecheck, and build results:

| Check | Status | Evidence |
| --- | --- | --- |
| Registry, shell, search, and locale tests | VERIFIED | 27 tests passed, 0 failed. Includes registry uniqueness, one Ticketing route, restricted flags, search aliases, and nav labels. |
| Typecheck | VERIFIED | `tsc --noEmit` exited 0 after the temporary screenshot route was removed. |
| Production build | VERIFIED | `npm run build` exited 0 with `NODE_ENV` unset so Next could set production. A first attempt inherited `NODE_ENV=development` from the dev shell and failed prerender. |
| Browser on 127.0.0.1:3026 | VERIFIED for the real shell | The dev page mounts `DashboardShell`. Light and dark, 320 through 1920. Sidebar from 768 up. Phone bar below 768. French nav: Accueil, Découvrir, Scanner, Messages, Vous. Scan motion runs and stops under reduced motion. |
| Signed-in consumer home feed | VERIFIED | Local `prisma/icon-acceptance.db` only. Signed in on `http://127.0.0.1:3028/dashboard`. Opened Discover, Scan, Messages, You (`/dashboard/ecosystem`), and Ticketing (`/dashboard/tickets`). Pay and Receive stayed disabled. |
| Recognizability | Heuristic, not user research | Contact sheets and signed-in screens were reviewed for shape, contrast, and reflow. This is not human usability testing. |
| Live payments, biometrics, admission, entitlements | BLOCKED / unchanged | Flags and settlement code were not switched on. |

Source size, measured, not a runtime benchmark: the launcher, bottom nav, quick actions, and icon adapter are 13,447 bytes, down from 17,126. The registry that holds the geometry is 30,655 bytes, 8,624 gzipped.


## Previous ticketing note

The base commit published Cinema and Festival. This branch does not edit ticket layouts, draft save, the catalog registry, or admission.

| Workstream | Status | Evidence |
| --- | --- | --- |
| Celeventic Cinema (5) | VERIFIED preserved | `cinema-premiere-marquee`, `cinema-noir-aisle`, `cinema-festival-reel`, `cinema-balcony`, `cinema-matinee`. |
| Celeventic Festival (5) | VERIFIED preserved | `festival-solstice-field`, `festival-lantern-mile`, `festival-main-stage`, `festival-carnival-gate`, `festival-afterglow`. |
| Celeventic Elite | VERIFIED preserved | Five existing layouts were not rewritten. Independent visual review remains open. |
| Celeventic Live and Arena | VERIFIED preserved | Still published. Wrapped as registry modules without layout changes. |
| Celeventic Signature (5) | VERIFIED | `signature-gala-crest`, `signature-private-supper`, `signature-black-tie`, `signature-candle-table`, `signature-host-card`. Self-contained module. Portrait, landscape, and compact. Preview QR payload `celeventic-ticket-design-preview`. |
| Celeventic Summit (5) | VERIFIED | `summit-keynote`, `summit-delegate`, `summit-plenary`, `summit-breakout`, `summit-closing-session`. Self-contained module. Same three formats and the same preview QR payload. |
| Celeventic Theatre (5) | VERIFIED | `theatre-proscenium`, `theatre-velvet-house`, `theatre-box-seat`, `theatre-footlights`, `theatre-playbill`. Same three formats and the same preview QR payload. |
| Celeventic Nightlife (5) | VERIFIED | `nightlife-velvet-room`, `nightlife-neon-door`, `nightlife-vip-booth`, `nightlife-last-call`, `nightlife-afterhours`. Same three formats and the same preview QR payload. |
| Celeventic Expo (5) | VERIFIED | `expo-grand-pavilion`, `expo-exhibit-hall`, `expo-trade-floor`, `expo-product-launch`, `expo-delegate-pass`. Same three formats and the same preview QR payload. |
| Celeventic Community (5) | VERIFIED | `community-school-day`, `community-charity-fair`, `community-cultural-night`, `community-town-green`, `community-benefit`. Same three formats and the same preview QR payload. |
| Celeventic Future (5) | VERIFIED | `future-horizon`, `future-arcade`, `future-circuit`, `future-launchpad`, `future-signal`. Registered last. Same three formats and the same preview QR payload. |

Published catalog: 60 templates, 180 format combinations, 12 published collections, 0 collections in preparation. The library sentence is counted from the catalog. Pagination stays at 4 per page, which is 15 pages.

`src/lib/ticketing-studio/catalog/registry.ts` is the only module list. `TEMPLATES`, `premiumBlueprint`, and `premiumContrastSurface` walk that list. A collection is registered by appending one module. Signature and Summit stay self-contained. Theatre, Nightlife, Expo, Community, and Future use the existing `blocks.ts` helpers.

## Browser

Checked on http://127.0.0.1:3025. The credential callback URL was `http://localhost:3025/dashboard/ticketing/studio`. The browser script did not request `/api/qr/verify`.

Catalog text was "60 published templates across 12 collections. 0 collections are in preparation and have no templates yet." Celeventic Future is listed as a published collection. All 35 newly registered templates were opened in portrait, landscape, and compact. All 105 preview QR images decoded to `celeventic-ticket-design-preview`.

One customized Gala Crest draft changed the unlocked mark to "Opening night". Explicit Save left the status "Design saved" after the autosave window. Reopen kept the design name, the edited mark, and the same preview QR payload.

A layout chunk load error was logged once during the pass. The catalog, the 105 QR decodes, and the save/reopen still completed.

Protected sqlite counts stayed unchanged across the same 26 tables. `prisma/integration-test.db` was not deleted. Artwork crop, live camera, and real-device touch were not exercised.

## Tests and build

| Suite | Result |
| --- | --- |
| `npm run test:ticketing-studio` | 49 pass, including cinema, festival, signature, summit, theatre, nightlife, expo, community, and future layout tests |
| `npm run typecheck` | pass |
| `npm run build` | pass, after stopping only 127.0.0.1:3025 |

`DATABASE_URL` was `file:/home/celeadmin/apps/celeventic-integration/prisma/integration-test.db`. The dev server was started again on 127.0.0.1:3025. Brand PNGs rewritten by predev were restored with git checkout and are not part of this commit.

## Current execution

CeleFind now has an authenticated dashboard at `/dashboard/celefind`. A standard passive card reports NFC and QR as verified and GPS, Bluetooth, and Find My as unsupported. The preview flag stays off. No location is invented.

A dirty working tree once reverted the committed CeleBusiness route and the landing guest buttons. Those files were restored from git rather than rewritten. `committed-surfaces.test.ts` checks the product routes so a later edit that drops them fails the suite. Inspect a diff before discarding another agent's uncommitted work.

CelePocket memory, tasks, and the local calendar are available to a signed-in account without the preview flag. A task with a due or reminder time writes a private local calendar block. Conversation, live voice, autonomous actions, and external calendar connections stay off.

## Open limitations

- Phase 1 still open: real-device-touch, live-camera, gallery-drop-after-upload, two-browser-sessions, postgresql-concurrency.
- `qa-login-cleanup` stays resolved. `artifacts/ticketing-studio-phase1/qa-login.json` was not recreated.
- Elite independent visual review stays open.
- Artwork upload through the cropper was not part of this browser pass.

## Landing page milestone

Commit `bca75855` is the landing-page implementation milestone. Final visual sign-off and this production build remain the acceptance gate. Not pushed. Ports 3000 and 3001 were not modified. The dev server on 127.0.0.1:3025 was left running.

The compact directory and availability classes stay as committed, with vendor onboarding matched to the authenticated route:

- Public: Invitations, Tickets, Discover, CeleYou, Marketplace.
- Account: Events, RSVP, Seating, QR admission, CeleMe, Vendors, Venues, Design Studio, Memory Vault, Event workspace.
- Soon, with an explanation and no payment or biometric route: CelePay (wallet included), CelePocket, CeleFind, CeleBusiness, CeleRewards.
- CeleWallet is the CelePay wallet, not a separate landing product. CelePalm is the gated biometric feature of CeleYou, with NFC and QR. CeleAI is not a separate product.

Hero shortcuts for guests are Invitations (`/invitations/catalogue`), Tickets (`/discover`), Marketplace (`/marketplace`), and CeleYou (`/digital-cards`). Create account, invited guest, and vendor signup stay on `/auth/register` with `intent=host`, `intent=guest`, and `intent=vendor`.

Checked on http://127.0.0.1:3025 at 390, 768, and 1440. No horizontal overflow. One `h1`. Directory targets are at least 44px. Language control switches the services heading between English and French. CelePalm opens the public “not available” note. Review images are in `artifacts/landing-review/bca75855/` and are not part of the commit.

`NEXT_DIST_DIR=.next-verify npm run build` exited 0. The dev server on 3025 stayed up and still returned 200. `.next-verify/` is gitignored.

`/vendor/onboarding` stays behind the existing session gate. The directory now treats it as account-required, so a guest opens registration with `intent=vendor` and returns to that route after sign-in. Marketplace remains the public vendor browse.

In development, a loopback request host replaces the configured auth origin for the callback, so a browser on the SSH-forwarded server is not sent to a different local port. Production still uses the configured origin. Authentication rules and production settings were not weakened.

The landing directory uses Lucide icons plus the existing CeleYou mark. `feature/celeventic-universal-icon-system` (`83d52468`) has not received independent visual approval, so its registry is not integrated. Do not copy the 75 SVGs into the landing page.

## Future event-catalog expansion

Sporting events, cinema, exhibitions, and graduations are not `EVENT_TYPES` and are not landing categories. They are the next catalog expansion, tied to the advanced ticketing collections and to venue seating (`feature/venue-seating-architecture` `1b7d7a4f`, `feature/venue-seating-studio` `a238ffc6`). Cinema and Expo ticket faces already exist in the studio catalog. They do not become public occasion tiles until the event type, invitation catalogue, and seating layout can share one destination. See `docs/landing/event-catalog-expansion.md`.

## Icon system

The revised icon direction is approved at `128270c742efe9dbdc303bce76f9254c0eb3fd4d`. Archive SHA-256 `86b39173edda6c6c26d795393ad6896b8e4fe6224385413299235e89466ef112`. CelePalm is a whole hand. The closed 320px French drawer is off the page (`right` edge -21) and Accueil is fully visible. Escape closes the open drawer and returns focus to `#dashboard-nav-toggle`. Bottom-nav padding is 5.775px where the safe-area inset is 0.

Authenticated acceptance used `icon-acceptance@celeventic.test` on `prisma/icon-acceptance.db`, a copy of the integration database plus that one account. Existing passwords were not reset. Loaded pages on 127.0.0.1:3055: Dashboard, Discover, Messages, Scan, You (`/dashboard/ecosystem`), and Ticketing (`/dashboard/tickets`). Cookie consent was captured before and after Essential Only. French copy covers the shell, inbox, scanner, ticketing empty state, and You hub. English and Chinese catalogs still match. Relevant registry, permission, locale, and product tests passed 69 to 0. Live payments, real biometrics, and tracking stayed off. Local integration merge: `ec73cf9f706d5372bbd3076d15bd1b196ed50bdf` on `integration/post-hetzner-migration`. Not pushed.
