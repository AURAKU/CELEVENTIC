# Ticketing review — Phase A audit + Phase B template-first landing

**Date:** 15 December 2026  
**Branch:** `integration/post-hetzner-migration`  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Mandate:** `docs/engineering/CELE_FUNCTIONAL_CONSOLIDATION_STANDARDS.md`

## Phase A — Audit findings

### Authoritative surfaces (preserved)

| Surface | Route | Role |
|---|---|---|
| Premium template catalog | `src/lib/ticketing-studio/catalog/*` | **Authoritative** template inventory (70 published) |
| Ticket Studio | `/dashboard/ticketing/studio` | Design editor + embedded library |
| Organizer sales/ops UI | was `/dashboard/tickets` → now `/dashboard/tickets/manage` | Classes, orders, promos, stats |
| My tickets / CelePass | `/tickets/my` | Buyer admissions |
| Public checkout | `/tickets/checkout/[reference]` | Purchase flow |
| Venue layouts | `/dashboard/ticketing/venues` | Seating |

### Inventory (verified in code)

- **70** templates with `publication: "published"` across **14** collections (elite, live, arena, cinema, festival, signature, summit, theatre, nightlife, expo, community, future, vows, gate).
- **0** archived / draft templates currently returned by default query (`publication` defaults to `published`).
- Formats: portrait, landscape, compact (per template `formats[]`).
- Elite independent visual review remains **open** (`ELITE_VISUAL_REVIEW`).

### Duplication / conflicts found

1. **Launcher vs landing href** — App launcher / search / shell used `/dashboard/tickets` (ops dashboard). Landing service pill pointed at `/dashboard/ticketing/studio`. **Consolidated:** both primary host entry points → catalogue `/dashboard/tickets`.
2. **Naming** — `TicketingStudioClient` is sales management, not Ticket Studio. Studio is `TicketStudioEditor`. Left names in place; routes clarify purpose.
3. **Two starter sets in Studio** — Premium library + legacy `TICKET_TEMPLATES` chips. Both kept (convenience → same `createTicketSnapshot` path); catalogue is primary discovery.
4. **No second catalogue created** — UI reuses `queryPremiumTemplates` / `TemplateCanvas`.

### Intentionally not rebuilt this phase

- Payment rails, issuance, QR admission engines, venue hold logic, admin template CMS UI, marketplace licensing payments (`marketplace.payments: "not-in-this-phase"`).

## Phase B — Delivered

- `/dashboard/tickets` → **Ticket Template Catalogue** (search, collection, category, format, featured/saved/recent, pagination).
- `/dashboard/tickets/preview/[id]` → actual canvas preview; sample QR disclaimer; Use this template → Studio.
- `/dashboard/tickets/manage` → previous organizer management client.
- Studio accepts `?template=&format=`; catalogue deep-links into it.
- EN / FR / zh catalogue strings + Guide `tickets-organizer` steps updated for template-first journey.

## Public browse (guest / no login)

- Landing **Tickets** tile is `availability: "public"` → `/tickets/catalogue` (same pattern as invitation catalogue).
- Signed-in hosts still open `/dashboard/tickets`.
- Public preview: `/tickets/catalogue/preview/[id]`.
- “Use this template” from the public surface asks for sign-in, then continues into Ticket Studio.

## Status

| Item | Status |
|---|---|
| Template-first landing | IMPLEMENTED — VERIFICATION PENDING (browser) |
| Template inventory honesty | VERIFIED in unit/catalog (70 published) |
| Studio deep-link | IMPLEMENTED — VERIFICATION PENDING |
| Sales/issuance/admission E2E | NOT APPLICABLE this phase (reuse existing; full journey Phase F–H) |
| Admin template CMS | PARTIAL / pending later phase |
| Production readiness | NOT IMPLEMENTED claim — do not mark live-complete |

## Next (founder-directed)

Phase C–H: thumbnail QA, multi-category tags admin, sales/admission browser matrix, admin publish controls, expanded Guide articles, full EN/FR/zh page pass with screenshots.
