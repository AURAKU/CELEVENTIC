# Celeventic design reference registry

Recorded 2026-12-28. Original approved references are preserved. The founder’s 12 boards are now the visual direction. Concept boards are not implemented screenshots.

Production remains **NO-GO**.

## Founder boards attached 2026-12-28

Primary collection: `/Users/auratheking/Documents/Aura Group Innovative/Celeventic/visual-acceptance/references/founder-20261228/primary/`

Supplementary collection: `/Users/auratheking/Documents/Aura Group Innovative/Celeventic/visual-acceptance/references/founder-20261228/supplementary/`

Approved logos, the CeleYou mark, and the original icon registry override generated variations in the boards. Live balances, verified badges, device maps, video calls, and remote AI shown in the boards stay gated unless the product already supports them honestly.

## Primary founder link

| Item | Result |
|---|---|
| URL | `https://chatgpt.com/s/i_6b1ea78665ac8191b25cfa76a7280834` |
| Page HTTP | 200 |
| Image recovered | yes, JPEG 1080×608, 141,157 bytes |
| SHA-256 | `a1c20e21f9c55845cc01aa6a89761ac314cb7304bda42c6bd55854c009afd5b1` |
| Local copy | `/Users/auratheking/Documents/Aura Group Innovative/Celeventic/visual-acceptance/references/chatgpt-i_6b1ea78665ac8191b25cfa76a7280834.jpg` |
| Content | Concert / festival crowd and stage photography |
| Product UI specification | **No** |

The link is accessible. The recovered image is event photography. It is not a Celeventic dashboard, wallet, identity, or admin mockup. Design fidelity against this file is **NOT VERIFIED** for product UI.

## Authoritative recovered references

| Asset | Path | Role |
|---|---|---|
| Celebration Teal / Gold / Coral / Ivory tokens | `src/app/globals.css` `@theme`; `packages/design-tokens`; `src/components/ecosystem/ecosystem-tokens.ts` | Color system |
| Poppins + Playfair / Cinzel / Cormorant | `src/app/globals.css` | Typography |
| CeleYou founder-locked mark | `public/digital-cards/brands/celeyou-mark.png` (+ `.svg`, wordmark, lockup) | Original CeleYou icon. `brand-lock.ts` forbids replacement |
| Platform app icons | `public/brand/icon.png`, favicon, maskable, apple-icon | Shipped PWA / app icons |
| Icon registry | `src/lib/icons/registry.ts` and `design/icons/*.svg` | Approved silhouettes exported from the registry |
| Icon proposals | `design/icons/proposals/` | Recovered, **not merged** |
| Ticketing creative references | `design/ticketing-creative/references/` | Editorial / physical-stub density. Founder composition approval still pending |
| Invitation Studio 3 screenshots | `docs/invitations/studio-3/phase-5/batch-1/screenshots/` | Implemented invitation evidence, not a new restyle |
| Premium UX inventory | `docs/engineering/assignment-premium-ux-20261226/VISUAL_REFERENCE_INVENTORY.md` | PR 143 recovered direction |
| Recovered product CSS | `src/app/design-system.css`, `src/app/responsive-system.css` | Tokens, 44px touch, safe areas, QR geometry, studio fit. Invitation artwork is not restyled |

## Missing original assets

| Expected asset | Status |
|---|---|
| `assets/design-annotation.png` | Named in the premium UX inventory. **Not found** in local trees |
| `assets/design-element.png` | Named as founder-locked orb. **Not found**. Live mark is `celeyou-mark.png` |
| Owner Alipay / WeChat inspiration screenshots | UX-1 asked the founder to resend. **Not in repo** |
| Figma / Sketch files | **None found** |
| Dedicated mockups for CeleFind, CeleMe, CelePay wallet cards, CeleBusiness tables, Creators Marketplace, Memory Vault cinema, CeleRewards membership | **Missing** |
| `design/ticketing-creative/exports/` | Empty |

## Product registry

| Product | Reference image | Design direction | Original icon | Typography | Color | Layout / navigation | Responsive | Implementation |
|---|---|---|---|---|---|---|---|---|
| Super App homepage / dashboard | ChatGPT share is concert photography, not UI | CeleYou-first super app; teal identity | CeleYou mark + launcher | Poppins / Playfair | Teal `#0B8A83`, ivory | Public dock; dashboard launcher | 390 / 768 / 1440 captured on prior preview | PARTIAL |
| CeleYou / CeleID | `celeyou-mark.png` | One identity experience; locked plate | Founder-locked mark | Card display fonts | Teal / gold edge | `/digital-cards`, `/dashboard/business-card`, `/dashboard/celeid` | Public CeleYou captured | PARTIAL — mark preserved; CeleID has no standalone mockup |
| CelePay / CeleWallet | Missing wallet-card mockup | One financial experience; sandbox honesty | `celepay.svg` | Platform sans | Teal actions | `/dashboard/celepay`, wallet | Unauth redirect captured | PARTIAL — live money gated |
| CelePalm | Camera UX spec; `celepalm.svg` | Full-bleed scan; matching gated | Registry + svg | Platform sans | Dark teal on PR 143 | `/palm`, share token | Public scan captured | PARTIAL — matching gated |
| CeleFind | Missing map mockup | Tracking honesty; no fabricated GPS | `find-radar.svg`; proposal unmerged | Platform sans | Tokens only | `/dashboard/celefind` | Unauth redirect | NOT VERIFIED against a founder mockup |
| CeleMe | Missing chat mockup | Messaging owner; calling gated | `celeme-bubble.svg` | Platform sans | Tokens only | `/dashboard/messages` | Unauth redirect | PARTIAL |
| CelePocket | Proposal icons unmerged | Embedded local companion; remote models off | Existing pocket mark | Platform sans | Tokens only | `/dashboard/celepocket` | Unauth redirect | PARTIAL |
| CeleMarket / hardware shop | Missing catalog mockup | Photo-first when image exists; unpaid honesty | Marketplace bag; CeleYou mark locked | Platform sans | Teal chrome on PR 143 | `/celemarket`, `/celeyou/shop` | Captured on PR 141 preview `:3010` | PARTIAL |
| CeleBusiness | Missing workspace mockup | Redirects to CeleMarket workspace | Vendors badge | Platform sans | Tokens | `/dashboard/celemarket` | Unauth redirect | PARTIAL |
| EventOS / invitations | Studio 3 screenshots | Flagship invitation artwork preserved | Invitation envelope | Editorial invitation fonts | Invitation-specific | `/invitations` | Catalogue pagination verified | PARTIAL |
| Ticketing / Studio | Ticketing creative refs | Artwork first; unique canvas keys | Ticket icons | Ticket display fonts | Template tokens | `/tickets/catalogue`, studio | Page 2/4 verified | PARTIAL — creative approval pending |
| Venue / seating | Missing mockup | Functional seating; `/venues` alias | Venue / seating icons | Platform sans | Tokens | `/dashboard/seating` | Unauth redirect | NOT VERIFIED |
| Creators Marketplace | Missing mockup | Existing creators routes | Studio pen | Platform sans | Tokens | `/dashboard/design-studio/marketplace` | Unauth redirect | NOT VERIFIED |
| Memory Vault / MemoryBook | Missing cinema mockup | Existing vault; proposal icon unmerged | `memory-vault.svg` | Platform sans | Tokens | `/dashboard/memory`, `/studio/memorybook` | Partial mobile vault shot | PARTIAL |
| CeleRewards | Missing membership mockup | Existing rewards | `reward-star.svg` | Platform sans | Tokens | `/dashboard/celerewards` | Unauth redirect | NOT VERIFIED |
| Admin Command Center | Phase 10.2 admin shots | Existing `/admin`; no duplicate platform | Admin sidebar icons | Platform sans | Tokens | `/admin` | Unauth redirect | PARTIAL |

## Icon reconciliation

- Original CeleYou mark remains founder-locked.
- Proposal icons were not merged into `CELEVENTIC_ICONS`.
- Branch `feature/celeventic-universal-icon-system` stays unmerged pending independent visual approval.
- Public landing still uses Lucide plus the CeleYou mark in places. That is recorded, not silently replaced.

## Honesty

A recovered CSS file, a green page load, or a concert photograph is not design PASS. Where a product mockup is missing, fidelity is **NOT VERIFIED**.
