# Product experience & design excellence

Branch: `ui/product-experience`  
Integrates `ui/global-responsive-adaptive` and `fix/payment-infrastructure` from live `67a8f126`.

## What shipped

- Central design tokens, contrast, autofill, focus, and reduced-motion in `src/app/design-system.css`.
- Dashboard and Admin navigation: expanded, compact (icon + tooltip), and hidden, persisted, with an obvious restore control.
- Studios, seating, scan, and ticket editors open immersive on desktop and can exit full screen.
- Customer payment errors no longer expose sqlite paths, env keys, or correlation IDs.
- Shared input, select, textarea, and error-state contrast.

Production is not deployed from this branch.
