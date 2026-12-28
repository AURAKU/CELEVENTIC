# Visual reference inventory — 2026-12-26

## What the founder attached in this thread

No product mockups for CeleFind, CelePalm, CeleMe, CelePay, CeleMarket, or Alipay/WeChat clones were attached to **this** message.

**Recovered Celeventic-owned references used for this pass:**

| Asset | Product | Characteristics translated |
|-------|---------|----------------------------|
| `assets/design-annotation.png` | CeleYou / sharing | Deep teal field `#0F3D3A`, mint outline pills, “no app to install”, QR/NFC as first-class chips |
| `assets/design-element.png` | CeleYou mark | Founder-locked teal/orange orb — **not replaced** |
| `design/ticketing-creative/references/*` | Ticketing | Editorial photography, physical-stub density — already used in catalogue work |
| Existing `@theme` tokens | Platform | Celebration Teal / Gold / Coral / Ivory, Poppins + Playfair display |

Third-party super-app UIs are **quality benchmarks only**. They were not copied.

## Design system (this RC)

Ported original Celeventic `design-system.css` + `responsive-system.css` (intelligence checkpoint) onto the release candidate. Tokens stay Celeventic; invitation/CeleYou customer artwork is not restyled.

## Surfaces updated in this pass

| Surface | Change | Status |
|---------|--------|--------|
| Consumer home | Teal identity hero + sharing chips | Implemented |
| CelePalm Share + camera guide | Full-bleed dark teal, oval guide, pill fallbacks | Implemented |
| CeleMarket chrome + cards | Teal actions, photo-first cards when `imageUrl` exists (empty well if none — no dummy photos) | Implemented |
| Platform CSS | Central tokens, collapsible nav, 44px touch, reduced-motion | Implemented |

## Remaining product UIs (not restyled this pass)

CeleFind maps, CeleMe chat bubbles, CelePay wallet cards, Studio canvas, Memory Vault cinema, CeleRewards membership, Business Workspace tables — **PARTIAL**. They keep working layouts. Next stacked PRs should apply the same tokens without dummy data.

Visual regression screenshots for every viewport/theme are **IMPLEMENTED — VERIFICATION PENDING** until the RC is served and captured (no production rebuild).
