# Commerce extract — 2026-12-26

**Do not merge or deploy without founder approval.**  
**This PR does not restart production, run live migrations, or charge live money.**

## Provenance

| Item | Evidence |
|------|----------|
| Authoritative GitHub `main` at extract | `c8a751845cf9494b75f96b143a36c1a367ed4d62` (PR 139) plus later infrastructure merge from PR 140 when present |
| Intelligence checkpoint | `checkpoint/intelligence-super-app-20261226` @ `66a9355b69188fe0ad95d3bdbafa4a0bc2923a0d` |
| Method | Explicit path checkout from the checkpoint. **Not** a merge of `feature/intelligent-super-app`. |

## Included

CeleMarket discovery, cart, wholesale RFQ, group-buy hold, Business Workspace, onboarding, admin command, enquire-via-CeleMe, CelePocket catalogue/workspace reads.

Official CeleYou hardware store (`/celeyou/shop`): catalogue, PDP, personalization, cart, checkout, tracking, saved items, activation, after-sales. Admin NFC staff queue, purchase-order receive, manual shipment (`liveGps: false`).

Retail `/shop` honesty fallback when `commerce_products` is absent. Historical `/dashboard/celebusiness` → `/dashboard/celemarket`. `/dashboard/marketplace` and `/market` → `/celemarket`. Event vendor feed remains `/marketplace`.

Paystack verify/webhook marks hardware paid only after a successful payment (`metadata.kind === "celeyou-hardware"`). Live-charge correlation IDs on initialize refusals are preserved.

## Preserved from production `main`

- Creator marketplace, `/admin/creators`, `/dashboard/design-studio/creators`, `/dashboard/earnings`
- Authentication, Redis fail-closed limiter, CelePay/CeleWallet ledgers
- Public customer links (`/invite/*`, `/n/{token}`, `/u/*`, `/vendors/[slug]`, `/store/[slug]`)
- Production icon registry (`CELEVENTIC_ICONS`). CeleMarket icon concepts are **not** registered.
- `prisma/schema.prisma` creator/seller models. Intelligence schema deletions were **not** taken.

## Excluded (separate workstreams)

Pocket autonomy extras, CelePalm enrollment/terminals, CeleFind share APIs, corporate identity/SEO growth, admin icon registry, intelligence `responsive-system.css` / admin-shell restyle, CeleMe disappear/share-card, intelligence `schema.prisma` that drops creator tables.

Intelligence disk leftovers after checkpoint `66a9355b`: `.next-*` verify trees and `data/celepalm-camera-credentials.json` (credentials, not committed).

## Honesty

Live money, escrow, live streaming, courier GPS, unrestricted payouts, payroll, Apple Find My, and Google Find Hub are not claimed. Isolated tests use synthetic data and file-backed commerce stores.
