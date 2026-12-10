# Engineering tracker

Workstream: Ticketing Studio Phase 2 collections on the existing catalog and editor.
Branch: `integration/post-hetzner-migration`
Host: celeventic-dev-01
Application commit: `4680bdac51b06cb9a9bd76d7d19743a83717c172`
Not pushed. Production and port 3000 were not modified.

## Status

| Workstream | Status | Evidence |
| --- | --- | --- |
| Save design stays on "Design saved" | VERIFIED | Explicit save no longer lets the same-edit autosave replace the status. Browser reopen kept the edited home name. |
| Celeventic Live (5) | VERIFIED | `live-neon-pulse`, `live-backstage-access`, `live-sonic-wave`, `live-headliner`, `live-encore`. Portrait, landscape, and compact screenshots and preview QR payloads. |
| Celeventic Arena (5) | VERIFIED | `arena-matchday`, `arena-stadium-prime`, `arena-champions`, `arena-courtside`, `arena-final-whistle`. Same three formats. |
| Celeventic Elite | VERIFIED preserved | Five existing templates unchanged in layout. Independent visual review remains open. |
| Cinema, Festival | MISSING | Left draft and empty. Those files are owned by other worktrees and were not created here. |
| Signature, Summit, Theatre, Nightlife, Expo, Community, Future | MISSING | Still draft with zero templates. Not started in this workspace. |

Published catalog after the application commit: 15 templates, 45 format combinations, 9 collections still in preparation. Library pagination stays at 4 per page.

## Save failure

Root cause: a successful explicit save set "Design saved", then the autosave timer for that same edit ran and replaced the status with "Autosaved" before the browser check could treat the save as finished. The first draft POST during route compilation also returned 500 with `SyntaxError: Unexpected end of JSON input`, and `response.json()` threw before the editor could show "Save failed".

Fix: cancel that autosave when Save design is clicked, ignore an autosave of a revision already settled by an explicit save, and read empty or non-JSON responses without throwing. Choosing a template starts a new draft instead of patching the previous one.

Browser result on http://localhost:3025: catalog, 10 templates × 3 formats, 10 QR payloads `celeventic-ticket-design-preview`, save/reopen of a renamed Matchday draft, tablet and mobile library, and protected sqlite counts were VERIFIED. Screenshots: `artifacts/ticketing-studio-phase2/screenshots/live-arena/` (untracked).

## Tests and build

| Suite | Result |
| --- | --- |
| `npm run test:ticketing-studio` | 23 pass |
| QR hub and QR | 43 pass |
| auth | 21 pass |
| invitation studio | 39 pass |
| admission, vendor pass, invitation | 404 pass |
| integrity | 88 pass, 2 skipped (PostgreSQL concurrency, no `CELEVENTIC_PG_TEST_URL`) |
| `npm run typecheck` | pass |
| `npm run build` | pass, after stopping only 127.0.0.1:3025 |

`DATABASE_URL` was `file:/home/celeadmin/apps/celeventic-integration/prisma/integration-test.db`.

## Open limitations

- Phase 1 still open: real-device-touch, live-camera, gallery-drop-after-upload, two-browser-sessions, postgresql-concurrency.
- `qa-login-cleanup` is resolved in the follow-up that deletes the only workspace copy, `artifacts/ticketing-studio-phase1/qa-login.json`.
- Elite independent visual review stays open.
- Artwork upload through the cropper was not part of the passing browser script. Format conversion of artwork and sponsor content is covered by the catalog unit test.
