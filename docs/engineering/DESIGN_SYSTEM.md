# Celeventic design system

Recorded 2026-12-28. Brand identity remains Celebration Teal, Gold, Coral, and Ivory. Approved logos, the CeleYou mark, and the original icon registry take precedence over generated marks in founder boards.

## Tokens

Defined in `src/app/design-system.css` and `src/app/globals.css`.

| Group | Tokens |
|---|---|
| Brand | `--cele-teal`, `--cele-teal-deep`, `--cele-gold`, `--cele-coral`, `--cele-ivory` |
| Semantic | `--cele-ink`, `--cele-ink-muted`, `--cele-surface`, `--cele-canvas`, `--cele-border`, `--cele-focus`, `--cele-danger`, `--cele-success` |
| Space | `--cele-space-1` through `--cele-space-12` |
| Radius | `--cele-radius-sm`, `--cele-radius`, `--cele-radius-lg`, `--cele-radius-xl` |
| Elevation | `--cele-shadow`, `--cele-shadow-raised` |
| Type | `--cele-type-kicker`, `--cele-type-body`, `--cele-type-title` |
| Breakpoints | 320, 768, 1024, 1280, 1920 |
| Motion | `--motion`, `--motion-enter`, `--motion-theme` |

## Appearance

System, light, and dark are stored in `celeventic.appearance.v1`. The boot script in `src/lib/theme/appearance.ts` sets `data-theme` before paint. Reduced motion disables skeleton and theme transitions.

## Primitives

`.cele-card`, `.cele-family-hero`, `.cele-family-nav`, `.cele-family-link`, `.cele-btn`, `.cele-input`, `.cele-empty`, `.cele-success`, `.cele-error`, `.cele-table`, `.cele-skeleton`, `.cele-honesty`.

Application family navigation lives in `src/lib/design-system/app-families.ts` and `src/components/design-system/app-family-nav.tsx`.

## Honesty

Family chrome does not invent balances, verification, locations, live calls, or remote AI. Gated products keep their existing availability copy.

Production remains **NO-GO**.
