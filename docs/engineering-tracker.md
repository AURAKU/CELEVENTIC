# Engineering tracker

Workstream: Ticketing Studio Phase 2 collections on the existing catalog and editor.
Branch: `integration/post-hetzner-migration`
Host: celeventic-dev-01
Not pushed. Production, port 3000, and port 3001 were not modified.

## Status

| Workstream | Status | Evidence |
| --- | --- | --- |
| Celeventic Cinema (5) | VERIFIED | `cinema-premiere-marquee`, `cinema-noir-aisle`, `cinema-festival-reel`, `cinema-balcony`, `cinema-matinee`. Portrait, landscape, and compact. Preview QR payload `celeventic-ticket-design-preview`. |
| Celeventic Festival (5) | VERIFIED | `festival-solstice-field`, `festival-lantern-mile`, `festival-main-stage`, `festival-carnival-gate`, `festival-afterglow`. Same three formats and the same preview QR payload. |
| Celeventic Elite | VERIFIED preserved | Five existing layouts were not rewritten. Independent visual review remains open. |
| Celeventic Live and Arena | VERIFIED preserved | Still published. Wrapped as registry modules without layout changes. |
| Signature, Summit, Theatre, Nightlife, Expo, Community, Future | DRAFT | No templates. Those collections were not started in this workspace. |

Published catalog: 25 templates, 75 format combinations, 5 published collections, 7 collections still in preparation. The library sentence is counted from the catalog. Pagination stays at 4 per page, which is 7 pages.

`src/lib/ticketing-studio/catalog/registry.ts` is the only module list. `TEMPLATES`, `premiumBlueprint`, and `premiumContrastSurface` walk that list. A later collection is registered by appending one module.

## Browser

Checked on http://localhost:3025 against the dev server bound to 127.0.0.1:3025. The credential callback used localhost:3025. The browser script did not POST `/api/qr/verify`.

Catalog text was "25 published templates across 5 collections. 7 collections are in preparation and have no templates yet." Signature, Summit, Theatre, and Nightlife still show the in-preparation empty state. All 10 new templates were opened in portrait, landscape, and compact. All 30 preview QR images decoded to `celeventic-ticket-design-preview`.

One customized Premiere Marquee draft changed the unlocked mark to "Opening night". Explicit Save left the status "Design saved" after the autosave window. Reopen kept the design name, the edited mark, and the same preview QR payload.

Protected sqlite counts stayed unchanged across 26 tables. `prisma/integration-test.db` was not deleted. Artwork crop, live camera, and real-device touch were not exercised.

## Tests and build

| Suite | Result |
| --- | --- |
| `npm run test:ticketing-studio` | 28 pass, including the cinema and festival layout tests |
| `npm run typecheck` | pass |
| `npm run build` | pass, after stopping only 127.0.0.1:3025 |

`DATABASE_URL` was `file:/home/celeadmin/apps/celeventic-integration/prisma/integration-test.db`.

## Open limitations

- Phase 1 still open: real-device-touch, live-camera, gallery-drop-after-upload, two-browser-sessions, postgresql-concurrency.
- `qa-login-cleanup` stays resolved. `artifacts/ticketing-studio-phase1/qa-login.json` was not recreated.
- Elite independent visual review stays open.
- Artwork upload through the cropper was not part of this browser pass.
