# Global responsive & adaptive UI/UX upgrade

**Status:** IMPLEMENTED — VERIFICATION PENDING (isolated preview)  
**Base commit:** `67a8f1266da2f5a7c7cee2f00b554d89845cd20c` (production baseline `I4RJZk9sV-ZdujRtL9vhC`)  
**Branch:** `ui/global-responsive-adaptive`  
**Worktree:** `/home/celeadmin/apps/celeventic-integration-responsive`  
**Preview:** `http://127.0.0.1:3020` (do not deploy to production `:3001` without founder approval)

## Objective

Mobile-first responsive and adaptive layout across App Router pages and shared shells, preserving Celeventic brand, desktop experience, saved invitation/ticket/CeleYou artwork, and all public URLs.

## Route inventory

| Kind | Count | Notes |
|------|------:|-------|
| App Router `page.tsx` | 235 | Covered via shells + `responsive-system.css` + `ResponsiveEnhancer` |
| Nested layouts | 11 | Root, auth, dashboard, admin, invite, gift, memory, etc. |
| API `route.ts` | 600 | No UI changes |

### Playwright public matrix (14 routes × 13 viewports)

`/`, `/discover`, `/pricing`, `/shop`, `/tickets/catalogue`, `/guide`, `/legal`, `/auth/login`, `/invitations/catalogue`, `/digital-cards`, `/marketplace`, `/templates`, `/venues`, `/vendor-pass`

Dashboard, admin, vendor, and studio routes inherit the same navigation shells (overlay drawer until `lg`, bottom nav, table cards, modal sheets).

## Shared implementation

| Asset | Purpose |
|-------|---------|
| `src/app/responsive-system.css` | Tokens, safe-area, tablet drawer, action groups, table→cards, overlay sheets, studio-fit, QR containment, chip-row scroll |
| `src/components/ui/responsive-enhancer.tsx` | Table labels, dialog sheets, chip rows (skips canvases/QR) |
| `src/components/ui/action-group.tsx` | Wrapping action clusters |
| `src/components/ui/studio-viewport.tsx` | Editor chrome fit only |
| Layout shells | `dashboard-shell`, `admin-shell`, `header`, `mobile-bottom-nav`, `dashboard-sidebar` @ 1024px |
| Primitives | `button.tsx`, `select.tsx` — min 44px touch, wrap on narrow viewports |

## Automated verification

Run against preview on 3020:

```bash
cd /home/celeadmin/apps/celeventic-integration-responsive
export PLAYWRIGHT_SKIP_WEBSERVER=1
export PLAYWRIGHT_BASE_URL=http://127.0.0.1:3020
npm run test:e2e:responsive -- --project=chromium --workers=1
```

| Suite | Result (last run) |
|-------|-------------------|
| Chromium, 13 viewports | 182 passed; 1 dev-server compile flake on first `/tickets/catalogue` (re-run passed) |
| Firefox, 13 viewports | 182 passed; 1 flaky `/guide` FOUC before CSS (retry passed) |
| WebKit | **BLOCKED** — host missing GTK/GStreamer libs; `npx playwright install-deps webkit` requires sudo |
| `npm run test:auth` | 63/63 passed |
| `npm run typecheck` | Passed (worktree, no emit) |
| `npm run test:authorization` | 20/20 passed |
| Viewport zoom | Not disabled in root `viewport` export |

Playwright uses device emulation, not physical hardware.

## Screenshots

`docs/engineering/ui-global-responsive-adaptive/screenshots/`

- **before/** — production `:3001` at iphone-se (home, digital-cards, catalogue)
- **after/** — preview `:3020` (iphone-se, ipad, desktop samples)

Notable fixes: CeleYou hero CTAs no longer clip at 320px; invitation catalogue filter row no longer forces ~168–220px page overflow on tablet widths.

## Limitations

- WebKit CI-style run blocked on this host without elevated package install.
- No founder-signed physical-device pass in this environment.
- Logged-in dashboard pages not individually screenshot; they share upgraded shells.
- Studio: native `touch-action` pan/pinch on chrome; saved design geometry unchanged.
- `next dev` on 3020 can restart under memory pressure during long Playwright sweeps.

## Production readiness

| Gate | Status |
|------|--------|
| Production untouched | VERIFIED — `:3001` remains `67a8f126` / `I4RJZk9sV-ZdujRtL9vhC` |
| Isolated preview | VERIFIED — `:3020` |
| Git commit on branch | `25fece14e20b0f439614c122a00d0a173f76e618` on `ui/global-responsive-adaptive` |
| Founder approval for cutover | **Required** |
| Deploy to celeventic.com | **NOT AUTHORIZED** |

## Commands (preview only)

```bash
cd /home/celeadmin/apps/celeventic-integration-responsive
export NEXT_DIST_DIR=.next NODE_ENV=development NODE_OPTIONS=--max-old-space-size=4096
npx next dev -H 127.0.0.1 -p 3020
```

Do not stop or redeploy production on port 3001 as part of this workstream.