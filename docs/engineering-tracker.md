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
| Celeventic Cinema (5) | VERIFIED | Published at `9635b3eb`. Not rewritten here. |
| Celeventic Festival (5) | VERIFIED | Published at `9635b3eb`. Not rewritten here. |
| Celeventic Elite, Live, and Arena | VERIFIED preserved | Not rewritten here. |
