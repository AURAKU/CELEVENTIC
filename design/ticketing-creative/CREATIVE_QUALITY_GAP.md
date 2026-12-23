# Creative quality gap vs visual benchmarks

**Status:** Not founder-approved. Automated tests / QR / build success ≠ creative acceptance.

## Authoritative benchmark studied

`references/warner-concert-tickets-mockup.png` (Ryan J. Warner public portfolio mockup — inspiration only)

Observed professional bar:

- Physical paper grain / distressed stock
- Landscape collectible anatomy with perforated stub
- Artist name as dominant display type
- Photo / collage / illustration layers with intentional masking
- Structured logistics grids with print-grade hierarchy
- Stub seat/row/gate as bold utility typography
- Vertical barcode language (digital equivalent: protected QR with quiet zone)

## What we improved this pass

1. Canvas engine: left-align correctness for weighted display type, letter-spacing, font-weight, rotate, gradient/diagonal overlays, paper-grain texture, circular image masks
2. Guest preview: ticket-first layout + larger scale so artwork dominates before admission chrome
3. All 12 Atelier landscape flagships rebuilt to main-field + perforated stub + ADMIT ONE + seating + QR anatomy
4. Circular collage cuts on Type Riot, Editorial VIP, Carnival Ink, Delegate Grid, Gallery Slash
5. Side-by-side comparison packs under `artifacts/ticketing-creative/pack/comparisons/` (all 12)

## Remaining creative gaps (honest)

| Gap | Severity | Notes |
|-----|----------|-------|
| Paper crinkle / tactile realism | High | SVG noise ≠ photographic stock texture |
| Illustration/line-art layers | High | Not yet first-class editable illustration blocks |
| Vertical stub type / barcode language | Medium | QR plate present; vertical seating type incomplete |
| Empty sponsor reads as UI chip | Medium | Needs quieter empty state or default mark |
| Photographic collage density | Medium | Circular masks present; multi-layer collage still thin vs Warner |
| Authenticated Studio + issued guest + full PDF/PNG set per template | Medium | Partial comparison capture; login gate for Studio |

## Founder decision required

Do not publish catalogue-wide until the founder visually approves working tickets against these benchmarks.
