# Adding a Celeventic icon

The registry in `src/lib/icons/registry.ts` is the only geometry source. `CeleventicIcon` paints it. Nav, tiles, buttons, and the SVG export read that same record.

## Add a service

1. Add one entry to `CELEVENTIC_ICONS` on the 24×24 grid.
2. Give it `serviceId`, English, French, and Chinese labels, an accent from `ECOSYSTEM_DESIGN_TOKENS.iconAccents`, a category, and marks.
3. Draw a silhouette that is not the same path list as another icon. Color and opacity are variants. They must not be a second shape.
4. Map the shell id in `SURFACE_ICON` if Discover, You, or the launcher should show it.
5. Point the launcher or nav at an existing route. Do not add a second route for the same destination.
6. If the service is gated, keep `navigable` and the availability label honest. Do not mark it Available.
7. Run `src/lib/icons/__tests__/registry.test.ts`. Labels enter the catalogs through `iconTranslationRows()` and `iconZhMessages()`.

Standalone files in `design/icons/` are generated from the registry. Each SVG says it does not claim trademark registration and is not third-party artwork.

Sizes are 16, 20, 24, 32, 40, 48, and 64. Service wells are 56px, featured wells 64px. Controls are at least 44px.

The dev contact sheet is `/dev/icon-system`. Production builds call `notFound()` for that route.

## Before and after

Measured from source before the registry replaced the inline switch:

- `ecosystem-icons.tsx` was 5,380 bytes, 1,695 bytes gzipped, with 15 hand-written SVGs.
- The bottom nav, launcher, and quick actions added another 11,746 bytes of Lucide wiring around those glyphs.

Afterward the geometry lives once in `src/lib/icons/registry.ts` (30,655 bytes, 8,624 bytes gzipped). `ecosystem-icons.tsx` is an adapter with no path data: 686 bytes, 370 bytes gzipped. The launcher grid, bottom nav, and quick actions together are 12,761 bytes (3,990 + 7,180 + 1,591). Those three plus the adapter are 13,447 bytes, down from 17,126 bytes before. This is a source-size observation, not a runtime benchmark. The family is larger because it covers the shell, not because each screen copies an SVG.
