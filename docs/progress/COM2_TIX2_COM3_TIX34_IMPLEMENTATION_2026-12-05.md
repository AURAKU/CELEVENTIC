# COM-2 / TIX-2 (+ COM-3 / TIX-3 / TIX-4) implementation evidence — 2026-12-05

**Baseline HEAD before this commit:** `e5e4f064`  
**Reported assessment tip `3a851b3c`:** ancestor only — continued from actual HEAD.  
**COM-0 / TIX-0:** acknowledged. **COM-1 / TIX-1:** already implemented + local PASS — not restarted.

## Distinction

| Checkpoint | Implemented | Local automated tests | Owner accepted | Deployed |
|---|---|---|---|---|
| COM-2 | Yes | Yes (`com2-retail-catalog`) | No | No |
| TIX-2 | Yes | Yes (`tix2-venue-seats`) | No | No |
| COM-3 | Yes (discovery/PDP) | Partial (catalog search covered via COM-2 service) | No | No |
| TIX-3 | Yes (Studio shell + CeleStudio reuse) | Manual/route | No | No |
| TIX-4 | Yes (My Tickets + order experience) | Manual/route | No | No |
| COM-4 | Contracts only | — | Gate | No |
| TIX-5+ | Prepared only | — | Gate | No |

## COM-2 — Retail catalog & inventory

- **Tables:** `commerce_products`, `commerce_product_variants`, `commerce_inventory`, `commerce_inventory_movements`, `commerce_product_media`
- **Explicitly not:** `production_skus` / CeleYou `ProductSku`
- **Service:** `src/services/commerce/retail-catalog.service.ts`
- **APIs:** `GET/POST /api/commerce/products`, `PATCH /api/commerce/products/[id]`, `POST .../variants`, `POST /api/commerce/variants/[id]/inventory`
- **UI:** `/dashboard/commerce/catalog`, storefront product grid, `/shop`
- **Tests:** cross-merchant isolation, invalid pricing, oversell refusal — **PASS**

## COM-3 — Shopping experience

- **Routes:** `/shop`, `/shop/products/[id]`
- Mobile-first product grid + search; PDP with real availability; CeleMe contact
- Checkout CTA **not** exposed as functional purchase (`COM-4_GATED`)
- No fabricated sales counts / urgency / ratings

## TIX-2 — Venue layouts & seat holds

- **Tables:** `ticket_venue_layouts`, `ticket_venue_sections`, `ticket_venue_rows`, `ticket_venue_seats`, `ticket_seat_holds`
- **Explicitly not:** guest `seating_plans`
- **Service:** `src/services/tickets/venue-layout.service.ts`
- **APIs:** `/api/tickets/venues/layouts`, `/api/tickets/venues/layouts/[id]` (publish / addSection / holdSeats)
- **UI:** `/dashboard/ticketing/venues`, seat map + hold countdown
- **Tests:** publish auth, hold + double-booking conflict — **PASS**

## TIX-3 — Ticket Studio

- **Route:** `/dashboard/ticketing/studio`
- Reuses Design Studio builder/templates/marketplace
- Security copy: design cannot mint credentials; QR protected as presentation constraint
- Wallet pass issuance **not** claimed

## TIX-4 — Digital ticket experience

- **Routes:** `/tickets/my`, `/tickets/orders/[orderId]`
- Paginated ownership via `TicketOrder`; admission hints only for real statuses
- Existing `/dashboard/scan` preserved for organizers

## Migration

- `prisma/migrations/20261205240000_com2_catalog_tix2_venues/migration.sql`
- Applied to local `prisma/dev.db` (SQLite; path-with-spaces note: Prisma client prefers symlink `/tmp/cele-db/dev.db` for lab tests)

## Outstanding defects / gaps

- Product media cropper/reorder UI not fully wired (upload URL still accepted after platform upload)
- Stadium-scale seat virtualization is incremental (section/row grid; not one DOM node for 50k seats claimed)
- Browser screenshots / authenticated multi-account UX pending (disk ~5 GiB free)
- No production deploy, no main merge, no live money, no AWS apply

## Next gates

1. Owner/browser acceptance of COM-2/TIX-2  
2. **COM-4** cart/checkout authorization  
3. **TIX-5+** access switching / transfers / resale
