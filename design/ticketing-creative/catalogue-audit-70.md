# Catalogue Audit — 70 Published Templates

**Date:** 2026-03-16  
**Method:** Inventory of published catalogue (`listPremiumTemplates`), style/font/token clustering, empty-artwork inspection, visual similarity heuristics.  
**Rule:** Customer-created designs, historical revisions, and issued tickets are **PROTECTED** — never deleted or overwritten. Catalogue improvements use controlled versioning.

## Summary

| Class | Count | Meaning |
|-------|------:|---------|
| RETAIN | 8 | Strong enough to keep as-is pending flagship standard |
| REFINE | 32 | Concept OK; needs composition/artwork/type upgrade |
| REWORK | 20 | Generic, repetitive, or AI-adjacent execution |
| REPLACE | 10 | Unsuitable as creative standard (near-duplicates) |
| PROTECTED | 0* | No customer-issued SKUs in this code catalogue |

\* Runtime issued revisions remain protected by Assignment 01 design-binding; this audit covers **catalogue SKUs only**.

## Clustering findings

- **vows (5):** Identical `vows-ceremony` style, same `#f7f1e8` / `#8a6a32` / Playfair — treat as recolor family → REPLACE candidates for future creative pass.
- **gate (5):** Identical `gate-admission` style/tokens → REPLACE candidates.
- **elite / theatre / nightlife / signature:** Heavy black + gold vocabulary — REFINE toward more diverse luxury languages.
- **live:** Neon/glow motion motifs — REFINE to reduce AI-glow default.
- **Empty artwork:** Most templates ship without seed `image.content` → grey placeholders in catalogue thumbs → critical creative debt (addressed in Atelier flagships).

## Full classification

### Elite

| ID | Verdict | Notes |
|----|---------|-------|
| elite-noir-crest | REFINE | Ceremonial frame strong; gold cliché; empty artwork |
| elite-gilded-rail | REFINE | Rail composition OK |
| elite-ivory-salon | RETAIN | Best light luxury in set |
| elite-obsidian-band | REFINE | Band motif repetitive with noir |
| elite-atelier-split | RETAIN | Split layout distinctive |

### Live

| ID | Verdict | Notes |
|----|---------|-------|
| live-neon-pulse | REWORK | Glow bars / neon AI aesthetic |
| live-backstage-access | REFINE | Credential column concept good |
| live-sonic-wave | REWORK | Decorative wave + empty art |
| live-headliner | REFINE | Billboard hierarchy promising |
| live-encore | REFINE | Warm spotlight distinct from neon |

### Arena

| ID | Verdict | Notes |
|----|---------|-------|
| arena-matchday | REFINE | Fixture hierarchy usable |
| arena-stadium-bowl | REFINE | Bowl framing |
| arena-champions | REFINE | Trophy accent |
| arena-courtside | REFINE | Court meta |
| arena-final-whistle | REWORK | Diagonal recolor of matchday language |

### Cinema

| ID | Verdict | Notes |
|----|---------|-------|
| cinema-premiere-marquee | RETAIN | Marquee concept clear |
| cinema-noir-aisle | REFINE | Noir palette |
| cinema-festival-reel | REFINE | Reel motif |
| cinema-balcony | REFINE | Overlaps premiere gold |
| cinema-matinee | RETAIN | Light matinee distinct |

### Festival

| ID | Verdict | Notes |
|----|---------|-------|
| festival-solstice-field | REFINE | Field energy |
| festival-lantern-mile | RETAIN | Strong title type (Yeseva) |
| festival-main-stage | REFINE | Bebas stage bill |
| festival-carnival-gate | RETAIN | Fatface carnival identity |
| festival-afterglow | REWORK | Near-stage recolor |

### Signature

| ID | Verdict | Notes |
|----|---------|-------|
| signature-gala-crest | REFINE | Crest + gold |
| signature-private-supper | RETAIN | Warm supper editorial |
| signature-black-tie | REWORK | Black/gold clone of elite |
| signature-candle-table | REFINE | Candle atmosphere |
| signature-host-card | REFINE | Host card |

### Summit

| ID | Verdict | Notes |
|----|---------|-------|
| summit-keynote | RETAIN | Syne + cyan professional |
| summit-delegate | REFINE | Badge pass |
| summit-plenary | REFINE | Hall tone |
| summit-breakout | REFINE | Space Grotesk distinct |
| summit-closing-session | REWORK | Soft gold closing recolor |

### Theatre

| ID | Verdict | Notes |
|----|---------|-------|
| theatre-proscenium | REFINE | Arch concept |
| theatre-velvet-house | REWORK | Gold/black overlap |
| theatre-box-seat | REFINE | Box meta |
| theatre-footlights | REFINE | Oswald stage |
| theatre-playbill | RETAIN | Programme light stock |

### Nightlife

| ID | Verdict | Notes |
|----|---------|-------|
| nightlife-velvet-room | REWORK | Luxury gold clone |
| nightlife-neon-door | REWORK | Neon AI glow |
| nightlife-vip-booth | REWORK | Gold VIP cliché |
| nightlife-last-call | REFINE | Bar atmosphere |
| nightlife-afterhours | REFINE | Dawn tone |

### Expo

| ID | Verdict | Notes |
|----|---------|-------|
| expo-grand-pavilion | REFINE | Pavilion |
| expo-exhibit-hall | REFINE | Directory |
| expo-trade-floor | REFINE | Floor energy |
| expo-product-launch | REFINE | Reveal |
| expo-delegate-pass | RETAIN | Light credential pass |

### Community

| ID | Verdict | Notes |
|----|---------|-------|
| community-school-day | REFINE | School day |
| community-charity-fair | REFINE | Fair |
| community-cultural-night | REFINE | Cultural night |
| community-town-green | REFINE | Green outdoor |
| community-benefit | REFINE | Benefit |

### Future

| ID | Verdict | Notes |
|----|---------|-------|
| future-horizon | REFINE | Skyline |
| future-arcade | REWORK | Cabinet neon |
| future-circuit | REFINE | PCB green distinct |
| future-launchpad | REFINE | Gantry |
| future-signal | REFINE | Broadcast |

### Vows (near-duplicates)

| ID | Verdict | Notes |
|----|---------|-------|
| vows-ivory-aisle | REPLACE | Shared ceremony skin |
| vows-garden-arch | REPLACE | Shared ceremony skin |
| vows-gold-band | REPLACE | Shared ceremony skin |
| vows-evening-vows | REPLACE | Shared ceremony skin |
| vows-family-table | REPLACE | Shared ceremony skin |

### Gate (near-duplicates)

| ID | Verdict | Notes |
|----|---------|-------|
| gate-open-lawn | REPLACE | Shared admission skin |
| gate-main-doors | REPLACE | Shared admission skin |
| gate-day-pass | REPLACE | Shared admission skin |
| gate-standing-room | REPLACE | Shared admission skin |
| gate-all-welcome | REPLACE | Shared admission skin |

## Action plan (controlled)

1. Ship **Atelier** 12 flagships as the new creative standard for review.
2. Do **not** mass-delete REPLACE/REWORK SKUs until founder approval + versioning plan.
3. After approval: version REPLACE skins into distinct families; refine REFINE set with seed artwork + hierarchy upgrades.
4. Preserve all issued design stamps (Assignment 01).
