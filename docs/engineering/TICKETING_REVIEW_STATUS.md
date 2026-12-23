# Ticketing review status — template-first consolidation

**Date:** 15 December 2026  
**Branch:** `integration/post-hetzner-migration`  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**HEAD commit:** `2003682b91d5f2defb1aa8f8f1def4216bda939b` (working tree has additional uncommitted Ticketing work)  
**Preview:** integration `:3000` (`NEXT_DIST_DIR=.next-candidate-2003682b`) — production `:3001` untouched  

## Template inventory (verified in code)

| Metric | Value |
|---|---|
| Total premium templates | **70** |
| Published | **70** |
| Draft / archived in default catalogue | **0** |
| Collections | **14** (elite, live, arena, cinema, festival, signature, summit, theatre, nightlife, expo, community, future, vows, gate) |
| Formats | portrait · landscape · compact (per template) |
| Elite independent visual review | **OPEN** (`ELITE_VISUAL_REVIEW`) |
| Marketplace licensing payments | `not-in-this-phase` |

Primary category counts: 5 templates each across Luxury, Concert, Sports, Cinema, Festival, Celebration, Conference, Theatre, Nightlife, Exhibition, Community, Technology, Wedding, General admission.

Multi-category discovery tags (Fashion, Religious, Education, Tours, …) are applied via overlay — **no duplicated template records**.

## Routes preserved / redirected

| Intent | Authoritative route |
|---|---|
| Public Tickets entry (no login) | `/tickets/catalogue` |
| Signed-in Tickets entry | `/dashboard/tickets` (catalogue) |
| Template preview (public) | `/tickets/catalogue/preview/[id]` |
| Template preview (host) | `/dashboard/tickets/preview/[id]` |
| Ticket Studio | `/dashboard/ticketing/studio?template=&format=` |
| Organizer campaign management | `/dashboard/tickets/manage` |
| Purchased tickets / CelePass | `/tickets/my` |
| Admin ticket catalogue inventory | `/admin/ticket-templates` (new; read-only inventory) |
| Ticketing Guide | `/guide/tickets-organizer` |

## Delivered this pass (Phases B–D + partial G)

- Template-first public + dashboard catalogues (search, collection, category tags, format, featured/saved/recent, pagination).
- Preview: actual `TemplateCanvas`, format toggles, zoom, fullscreen, sample-QR disclaimer, Use this template → Studio (login gate when public).
- Secondary shortcuts: My purchased tickets, Manage campaigns, My ticket designs, Guide (no duplicate primary CTA cluster).
- Multi-category discovery without record duplication (`category-tags.ts` + filter query).
- Admin Ticket Templates inventory page (list/filter/preview links; publish remains catalog-code controlled).
- Guide `tickets-organizer` / `tickets-overview` catalog copy expanded; integration DB force-seeded for those two slugs.
- EN/FR (`extra-translations`) + zh (`zh-messages`) for catalogue + preview strings.
- Fixed landing build break: JSX CelePocket mark moved to `celepocket-mark-icon.tsx` so `service-catalog.ts` compiles.

## Browser verification (interactive Playwright on `:3000`)

Artifacts: `artifacts/ticketing-review/`

| Journey | Result |
|---|---|
| Open `/tickets/catalogue` | **PASS** — 70 published · 14 collections · grid + filters |
| Filter category Fashion | **PASS** — 10 tagged templates |
| Search `elite` | **PASS** |
| Preview Ivory Salon | **PASS** — sample notice + formats + Use this template |
| Use this template (public) | **PASS** — redirects to login with Studio callback `template`+`format` |
| Manage campaigns (signed-out) | **PASS** — auth gate |
| Guide tickets-organizer | **PASS** after DB force-update — new template-first steps |
| Mobile catalogue / preview | **PASS** (viewport 390×844) |
| Admin `/admin/ticket-templates` | Auth-gated (expected without admin session) |
| Full sales → purchase → QR admission matrix | **NOT COMPLETED** this pass |
| Studio customize + draft save (authenticated) | **NOT COMPLETED** this pass (login required) |
| EN/FR/zh interactive language switch screenshots | **PARTIAL** — keys present; full UI switch not screenshot-matrixed |

## Duplicate controls

- Launcher / landing Tickets → catalogue (not ops dashboard).
- Manage campaigns remains a secondary link only.
- No second template catalogue introduced.
- Admin ticket inventory is additive; invitation Catalog Templates unchanged.

## Remaining limitations (honest)

1. Elite visual QA still **open**.
2. Admin cannot publish/unpublish/feature ticket templates in DB — inventory/review only until a non-destructive CMS policy is approved.
3. Full acceptance matrix §23 items 9–20 (authenticated Studio, sandbox purchase, issuance, admission reject/duplicate, organizer ops deep paths) **not claimed**.
4. Marketplace template licensing payments remain out of phase.
5. Guide video assets still marked production-required; interactive walkthrough ships.

## Production readiness

**Not claimed.** Integration preview verification only. No deploy to production. No live payment config changes.

## Assignment 01 follow-up

See `docs/engineering/TICKETING_ASSIGNMENT_01_PREVIEW_GUEST.md` for Ticket Preview & Guest Experience implementation, competitive research, creative review route `/dev/ticket-preview-review`, and verification on isolated `:3017`.
