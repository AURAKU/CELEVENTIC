# 01 — Unified system architecture

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z  
**Preview:** BUILD `je9djNHTy7CCdxEHKfR0Q` · **Production:** BUILD `GeUDPVA1srqOZmr7GsAjB`

This is an inventory of the running integration architecture. It is not a redesign proposal.

## Runtime

| Surface | Count / fact | Evidence |
|---|---|---|
| App Router pages | 233 | `src/app/**/page.tsx` |
| Admin pages | 56 | `src/app/admin/**/page.tsx` |
| Route handlers | 604 | quality route inventory (`600` `/api/*` handlers + 4 card/profile handlers) |
| Admin API handlers | 112 | `src/app/api/admin/**/route.ts` |
| Prisma models | 324 | `prisma/schema.prisma` |
| Primary DB provider | SQLite | `prisma/schema.prisma` datasource |
| CeleWallet ledger | Isolated PostgreSQL | `prisma/celewallet-pg/schema.prisma` |

Workspace `.env` `DATABASE_URL` for this assignment window is isolated SQLite, not production. Production `:3001` was not opened for writes.

## Shared services

Authoritative owners remain those in `docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md`: CelePay finance, CeleMe messaging, CelePocket AI, CeleYou identity, CeleRewards loyalty, CelePalm biometrics, CeleFind tracking.

## Configuration reality

Operational settings currently live in several stores, not one engine:

- `AdminSetting` JSON rows (`/api/admin/settings`)
- `ApiSetting` provider rows
- Invitation feature flags in `AdminSetting` key `invitation.feature.flags`
- Ecosystem flags from environment variables, with live-money fail-closed unless `ECOSYSTEM_REGULATORY_LIVE_CLEARANCE=APPROVED`
- Event-scoped settings such as `EventAdmissionSettings` and `EventMemorySettings`
- User privacy settings

Guide CMS and Legal Center already have version/publish/rollback patterns. Platform configuration as a whole does not.

## Verdict

Architecture inventory: **PARTIAL**. Unified commercial operation: **NOT COMPLETE**.
