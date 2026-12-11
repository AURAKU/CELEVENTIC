# Ecosystem screenshot gap remediation

Date: 2026-05-05 (session continuation)  
Scope: Hostinger production UX honesty for CeleWallet FCC, Integrations, unified nav diagnosis, admin IA, CeleMe mobile shell  
Non-goals: enabling live money, blind feature-flag flips on production, AWS apply, CelePay 10.3 code

## A. CeleWallet Financial Command Centre

**Root cause:** `getCeleWalletPgClient()` throws when `CELEWALLET_DATABASE_URL` is absent. The admin client rendered only `EcosystemErrorState` + empty body.

**Fix:** API error payloads now include a structured `readiness` object (`buildCeleWalletInfraReadiness`). The FCC client renders an infrastructure readiness dashboard (checks, regulatory lock, operator guidance) instead of an empty page. Regulatory / live-money gate remains locked.

**Still required for live ledger telemetry:** isolated PostgreSQL 16 + Redis on AWS staging / AWS-1 — not Hostinger SQLite.

## B. CeleMe messaging

**Observed:** branded inbox with limited CX; desktop dual-pane stacked poorly on mobile.

**Fix (incremental):** mobile now shows inbox **or** full-screen chat with back control — not both panes stacked. Advanced CeleMe (directory, groups, voice, in-chat pay, calls) remains roadmap / later phases.

## C. Integrations status honesty

**Root cause:** hub badges counted `isEnabled` DB toggles only. Runtime already resolves env secrets via `getProviderCredentials` / `hasEnvFallback`, so working env-backed providers could appear “Not configured”.

**Fix:** `deriveIntegrationOperationalStatus` distinguishes:

- Operational
- Operational via environment
- Credentials stored (disabled)
- Enabled — missing credentials
- Not configured

Toolbar shows operational / via-env / not-configured / DB-toggle counts. Operators are not prompted to re-enter env credentials.

## D. Unified navigation

**Diagnosis:** implementation exists in `mobile-bottom-nav.tsx` (`UNIFIED_NAV_ITEMS`: Home · Discover · Scan · Messages · You) behind `NEXT_PUBLIC_ECOSYSTEM_UNIFIED_NAV === "true"` (`unifiedNavigation` default **false**). Production screenshot shows legacy Home · Events · Marketplace · Messages · Profile → flag is **disabled** (or build baked without `true`).

**Action:** do **not** enable on Hostinger without explicit owner approval and regression pass. Prefer staging first. Scanner route: `/dashboard/scan`.

## E. Admin sidebar IA

**Fix:** reorganized toward Ecosystem Command Centre categories (Global Command Centre, Ecosystem, People & Events, Studio & Content, Commerce, Infrastructure). Shortened “CeleWallet Financial Command” → **CeleWallet**. Improved section heading contrast; `title` attributes for truncated labels.

Full product surface (CelePocket, CeleRewards, CeleFind, Memory Vault, etc.) still needs dedicated admin routes as those products mature.

## Deploy note

Safe Hostinger deploy of this UX honesty pack is appropriate. Do **not** set `NEXT_PUBLIC_ECOSYSTEM_UNIFIED_NAV=true`, `sandboxWallet`, or any `live*` flags as part of this remediation.
