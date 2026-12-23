# 09 — Shared service responsibility registry

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

Authoritative living map: [`docs/engineering/SERVICE_RESPONSIBILITY_REGISTRY.md`](../SERVICE_RESPONSIBILITY_REGISTRY.md)

Assignment 12B does not create a second ownership system. The rows below record shared-capability reuse against the current code inventory.

| Shared capability | Authoritative owner / mechanism | Competing implementation found? | Status |
|---|---|---|---|
| Identity | CeleYou + `User` accounts | No second account system found in this census | PARTIAL |
| Authentication | NextAuth / `src/lib/auth.ts` | Shared | PARTIAL |
| Authorization | `src/lib/rbac/*`, `requireAdminSession` | Admin panel limited to `SUPER_ADMIN` and `ADMIN` | PARTIAL |
| Configuration | Scattered `AdminSetting`, flags, event/user settings | Unified engine **NOT IMPLEMENTED** | PARTIAL |
| Payments | Checkout providers + CelePay | Live money gated | PARTIAL — live BLOCKED |
| Financial ledger | CelePay / CeleWallet PostgreSQL | Second GHS ledger not authorized | PARTIAL |
| Subscriptions | Package and entitlement models | Not fully re-accepted this window | PARTIAL |
| Media | Upload-first storage | Production media store not rewritten | PARTIAL |
| Messaging | CeleMe | Calling gated | PARTIAL |
| Notifications | In-app + provider adapters | Delivery not re-accepted this window | PARTIAL |
| Scanner infrastructure | Universal scanner / admission APIs | Physical hardware BLOCKED | PARTIAL |
| Search | Guide search, guest CRM, CeleMe search | Not a single search service | PARTIAL |
| Analytics | Admin and invitation analytics | Order-scoped CRM defect remains on preview | PARTIAL |
| Audit | `AuditLog` + `/admin/audit-logs` | Insert failures are swallowed | PARTIAL |
| Localization | `src/lib/i18n` EN/FR/zh | Assignment 12 D12-24 remains PARTIAL | PARTIAL |
| AI | CelePocket | Preview-gated | PARTIAL |

CeleRewards remains a non-cash points book and must not post GHS wallet entries.

New 12B configuration or admin work must extend these owners. It must not add a second financial book, a second identity system, or unnecessary microservices.
