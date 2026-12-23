# 05 — API registry

**Status:** PARTIAL  
**HEAD:** `197101c3` census refresh 2026-12-23 · original capture 2026-12-19T02:07:00Z at `8c4b2fff`

| Registry | Count | Machine file |
|---|---|---|
| Route handlers | 605 | `src/quality/route-inventory.json`; machine copy `artifacts/assignment-12b/inventory/api-registry.json` |
| `/api/*` handlers | 601 | filesystem `src/app/api/**/route.ts` |
| Card/profile handlers outside `/api` | 4 | `/card/[slug]/contact.vcf`, `/card/[slug]/grant`, `/u/[username]/contact.vcf`, `/u/[username]/og` |
| Admin API handlers | 113 | `artifacts/assignment-12b/inventory/platform-inventory.json` |

## Observed contract traits

- Many handlers use Zod and `{ success, data }` or `{ error }`.
- Admin handlers generally call `requireAdminSession()`. Assignment 12 found unauthenticated `GET /api/admin/qr-branding` returning 200 on the stale preview BUILD; HEAD source now requires admin.
- Versioned `/api/v2/*` exists for CelePay, CeleWallet, CelePalm, CeleRewards.
- Pagination exists on some collections and is missing on others.
- Rate limiting is not proven on every API.
- Idempotency is required for financial writes and is not proven for every mutation.
- Machine-readable OpenAPI for the whole surface: **NOT IMPLEMENTED**.

Assignment 12 API acceptance remains PARTIAL: the 605 handlers in the quality inventory remain `not_verified`. Discovery is not acceptance.
