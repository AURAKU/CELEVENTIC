# 07 — Centralized configuration registry

**Status:** PARTIAL — unified engine **NOT IMPLEMENTED**  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

| Layer | Current mechanism | Runtime without rebuild | Version / draft / rollback | Status |
|---|---|---|---|---|
| Platform-wide | `AdminSetting`, some env flags | Yes for DB rows | No unified history | PARTIAL |
| Product-specific | Invitation flags, marketplace flags, CeleYou production settings | Mixed | Invitation flags overwrite in place; PATCH body is not schema-checked; save does not call `revalidateTag("invitation-feature-flags")` | PARTIAL |
| Tenant / business | Vendor and event settings | Partial | Partial | PARTIAL |
| Event-specific | Admission, memory, blueprint config | Yes | Event-scoped | PARTIAL |
| User preferences | Locale, privacy settings | Yes | User-owned | PARTIAL |
| Environment engineering | `.env`, ecosystem feature flags | Requires process env | Not an admin business setting | PARTIAL |

## Gaps against 12B section 7

The existing stores do not yet provide, as one engine:

- Typed schemas for every operational key
- Server-side validation beyond generic JSON
- Safe defaults for every key
- Version history
- Draft and preview
- Publishing
- Scheduled activation
- Approval workflows
- Audit trails on every change
- Rollback
- Cache invalidation (`invitation.feature.flags` uses a 60s `unstable_cache` tag; `saveInvitationFeatureFlags` does not call `revalidateTag`)
- Concurrency protection
- Impact assessment

`PATCH /api/admin/settings` accepts any string key and `z.record(z.unknown())`. That is persistence, not a validated configuration engine.

Live financial flags remain environment + regulatory clearance, and must not become an unrestricted admin toggle.
