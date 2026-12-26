# Consolidation release candidate — MT04 baseline

**Branch:** `consolidation/mt04-release-candidate`  
**Baseline commit:** `26e166bbc5d2b29124184ec891f3b15fdc193f7f` (recovered from GitHub; matches live MT04 artifact `src/`)  
**Production (untouched):** www on `MT04Onri4USEUSIRUw1ot` / migrations 63  
**Worktree:** `/home/celeadmin/apps/celeventic-consolidation-candidate`

## Merge ledger execution

| Action | Count |
|--------|------:|
| MERGE (integration workspace → candidate) | 39 |
| KEEP_PRODUCTION (live payment/auth bytes) | 13 |
| Artifact-only payment/webhook paths preserved | 8 |

Machine ledger: `/home/celeadmin/ops/celeventic-infra/var/MERGE_LEDGER_EXECUTED_20261225.json`  
Provenance: `/home/celeadmin/ops/celeventic-infra/PRODUCTION_SOURCE_PROVENANCE.md`

## Worktree disposition (not merged into this candidate)

| Clone | Branch | Disposition |
|-------|--------|-------------|
| `celeventic-integration` | `assignment-18e/gate-b-safety-v2` + porcelain | Source for MERGE rows; preserved |
| `celeventic-integration-rc-post135` | `integrate/post-135-rc` | **SUPERSEDED** by `26e166` merge on GitHub |
| `celeventic-integration-ecosystem` | `feature/ecosystem-super-app` | **SHELVE** — parallel; review before next RC |
| `celeventic-integration-intelligence` | `feature/intelligent-super-app` | **SHELVE** — corporate identity / SEO not in `26e166` tree |
| `celeventic-integration-payments` | — | **SHELVE** — experimental |
| `celeventic-integration-experience` | — | **SHELVE** |
| `celeventic-integration-responsive` | — | **MERGED** (mobile menu + readability → RC `8c9d3155`) |

## Acceptance (this session)

| Suite | Result |
|-------|--------|
| `test:app-url` + payment unit tests (40 cases) | **PASS** |
| `eslint` | **PASS** (warnings only) |
| `assignment-12b-gates` (unit) | Run in CI / see completion report |
| `next build` (host) | **BLOCKED** — memory gate swap > 2048 MiB |
| Assignment 14 browser matrix | **NOT RUN** on candidate — requires isolated preview/CI |

## Product coverage vs founder scope

| Area | In `26e166` + ledger | Gap |
|------|---------------------|-----|
| Invitations, EventOS, RSVP, seating, QR, gifts | **IN** | — |
| Ticketing studio / advanced ticketing | **IN** | Full category acceptance pending |
| Creators + 15/85 + unified seller economy | **IN** (schema + services) | Browser/commerce acceptance pending |
| CeleMarket / business workspace | **PARTIAL** | Commerce deltas merged where ledger listed |
| CeleYou / CeleID / hardware storefront | **PARTIAL** | Checkout paths KEEP_PRODUCTION |
| CelePay / CeleWallet | **IN** with live hotfix preservation | — |
| CeleMe, CelePocket, CeleFind, CelePalm | **IN** routes; hardware/live claims **BLOCKED** | Per service registry |
| Memory Vault | **IN** | — |
| Corporate identity & SEO growth | **NOT IN** `26e166` | **UNFINISHED** — intelligence worktree |
| Admin + infra intelligence | **PARTIAL** | Admin integrations **MERGED** |
| i18n EN/FR/zh | **PARTIAL** | extra-translations **MERGED** |

**Honesty:** This candidate consolidates **live MT04** plus verified integration deltas without breaking payment hotfix. It does **not** automatically include shelved worktrees or unmerged porcelain outside the ledger.

## Mobile menu + global readability (2026-12-25)

**Commit:** `8c9d3155` on `consolidation/mt04-release-candidate`

| Requirement | Status |
|-------------|--------|
| Overlay nav &lt; 1024px; desktop nav ≥ 1024px (`lg:`) | **IMPLEMENTED** |
| Drawer z-[60], backdrop z-[55], bottom nav z-[70] | **IMPLEMENTED** |
| Safe-area insets, scroll-lock release on resize/rotation | **IMPLEMENTED** |
| Global search / dropdown / textarea / dark readability | **IMPLEMENTED** (`globals.css` + `responsive-system.css`) |
| `data-canvas="preserve"` for invitations, Studio, CeleYou artwork | **PRESERVED** (selectors scoped `:not([data-canvas="preserve"])`) |
| Desktop sidebar expand/collapse/hide + prefs | **PRESERVED** |
| Admin `/admin/creators` | **PRESERVED** (responsive proxy omitted; RC kept sidebar) |
| Unit: focus trap, Escape, labels, `lg:hidden` | **VERIFIED** (`registry.test.ts`, `mobile-accessibility-and-gates.test.ts`) |
| `git apply --check` on exported patch vs `26e166` | **PASS** (`ops/.../celeventic-mobile-menu-readability-from-rc.patch`) |
| Viewport matrix 320–1920, orientation, zoom, reduced motion | **NOT RUN** (CI / Playwright acceptance) |
| WCAG 2.2 AA contrast sweep | **PARTIAL** (contrast floor unit tests only) |

Founder file `celeventic-mobile-menu-readability.patch` was not on the Hetzner host; RC changes were reconciled from `celeventic-integration-responsive` and recorded in the exported patch above.

## P0 media (2026-12-25)

Live CeleYou `/uploads/celecard-avatars/...` returned Next HTML 404 while originals existed in `UPLOAD_DIR` and `/api/uploads/...` returned `image/webp`. Overlay `public/uploads` is an empty extract placeholder.

This candidate:

- Serves canonical `/uploads/...` from `UPLOAD_DIR` (`src/app/uploads/[...path]/route.ts`).
- Stops `/api/uploads` 307-redirecting to empty overlay `public/uploads`.
- Binds `UPLOAD_DIR` in packaged `start-runtime.sh`.
- Documents Hetzner nginx proxy (www-data cannot alias mode-700 files).

Immediate live repair (no Node rebuild): `sudo /home/celeadmin/ops/celeventic-infra/apply-nginx-uploads-proxy.sh`

**Excluded (not production-ready):** intelligence worktree CeleYou hardware commerce and file-backed CeleMarket; hardware/certification/regulatory CelePalm/CeleFind claims stay gated.