# Celeventic universal icon system — audit

Branch: `feature/celeventic-universal-icon-system`
Base: `9635b3eb` (Cinema and Festival published).
Scope: shell, navigation, service grid, and the shared icon registry. Ticketing Studio editor, canvas, and catalog files were not edited.

## What was checked

- `src/lib/ecosystem/shell-catalog.ts` Discover and You hubs
- Consumer home launcher, financial quick actions, intelligent home
- Mobile bottom nav, dashboard shell, sidebar, topbar, public header, admin sidebar, event workspace nav
- Brand registry accents and icon ids
- Universal search
- CelePalm, tickets, venues, vendors, and seating routes
- Empty, error, and loading primitives in `ecosystem-primitives.tsx`

## Findings

| Issue | Status | Evidence |
| --- | --- | --- |
| CeleWallet and CelePass marks disappear on dark tiles | VERIFIED | Launcher paints `accentHex` as the glyph color. CeleWallet is `#0F172A` and CelePass is `#1E293B`, which sit on `dark:bg-slate-900` / `dark:bg-slate-950`. |
| Events and Event workspace share one mark | VERIFIED | `app-launcher.ts` gave both extras `iconId: "brand-logo"`. |
| Studio and Invitations share a pencil | VERIFIED | Both launcher entries used `studio-pen`. Discover previously used different Lucide icons, so the clash was the home launcher, not the Discover page. |
| CelePocket name fails in the compact grid | VERIFIED as clipping, not a click handler | The launcher label is `CelePocket`, the brand registry display name is still `CeleAI`, and the 4-column tile uses `line-clamp-1` at 11px. No handler was found that clears the string on click. |
| Uniformly dark similar cards | PARTIAL | Light-mode tiles are white. Dark mode paints them the same slate, and many glyphs shared teal or near-black, so the set read as one dark family. |
| Repetitive availability badges | VERIFIED | Every launcher tile rendered a badge, including “Available”. |
| Icons small inside their wells | VERIFIED | Wells were 40px with a 20px glyph. The tile link itself was at least 96px tall. |
| Raw labels “Nav Discover”, “Nav Scan”, “Nav You” | VERIFIED | `ecosystem.nav_discover`, `ecosystem.nav_scan`, and `ecosystem.nav_you` were missing, so `humanizeTranslationKey` produced those strings. |
| No prominent Ticketing shortcut | VERIFIED | Home launcher called the tickets route “CelePass” at the same size as every other service. Discover had a Tickets tile. `/dashboard/tickets` already exists. |
| Floating nav covers content | VERIFIED | The dock is fixed. Content padding matched the bar height, so the shadow sat on the last line, and every viewport below `lg` used the phone bar. The desktop sidebar was an off-canvas drawer. |
| Original registry for every shell service | MISSING before this branch | Fifteen inline product glyphs plus Lucide everywhere else. |
| Payment, biometric, admission, or entitlement behavior | BLOCKED from this work | Those systems were not changed. Restricted services stay labeled restricted. |

## Services inventoried

CeleYou, CeleMe, CeleWallet, CelePay, CelePocket, CeleFind, CeleBusiness, CeleRewards, CelePass, CelePalm, CeleID, CeleYou Connect, Studio, Marketplace, Memory Vault, Events, Invitations, Ticketing, Event workspace, Venues, Vendors, Seating, RSVP, Analytics, QR admission, QR hub, Inspiration, Gifts, and the navigation and quick actions listed in `src/lib/icons/registry.ts`.
