# 06 — Administrative capability registry

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

Admin UI lives under `/admin/*` (56 pages) and `/api/admin/*` (113 handlers). Discovery is not acceptance. Preview BUILD `c1e88f98` is not the unified candidate; admin page availability on preview remains a separate verification question.

| 12B domain | Existing surface | Server enforcement | Status |
|---|---|---|---|
| Users, roles, permissions | `/admin/users`, `/api/admin/users*` | Admin session + role assignment guards | PARTIAL |
| Products and service availability | `/admin/services`, `AdminSetting` `services.*` | `isServiceEnabled()` currently fails open on DB error | PARTIAL |
| Subscriptions and entitlements | CeleYou/admin packages | Partial | PARTIAL |
| Prices, packages, fees, commissions | `/admin/packages`, `/admin/commerce`, pricing helpers | Partial; live checkout amounts need rebuild verification | PARTIAL |
| Templates and design assets | invitation/ticket template admin | Partial | PARTIAL |
| Events, invitations, ticketing | `/admin/events`, invitation orders, ticket templates | Partial | PARTIAL |
| Marketplace vendors and businesses | `/admin/vendors`, `/admin/marketplace/escrow` | Partial | PARTIAL |
| Orders, bookings, disputes | invitation orders, commerce, vendor OS | Partial | PARTIAL |
| Payments and reconciliation | `/admin/payments`, `/admin/celewallet` | Live money gated; no direct balance edit claimed as complete | PARTIAL |
| Communications and notifications | messages/support admin | Partial; private message content must stay least-privilege | PARTIAL |
| AI capabilities | `/admin/modules` lists AI requests | Preview-gated | PARTIAL |
| Devices and biometric policies | `/admin/celepalm`, CeleYou production | Matching BLOCKED; no raw biometrics in UI claimed | PARTIAL |
| Rewards and promotions | CeleRewards admin APIs | Partial | PARTIAL |
| Website content and announcements | `/admin/pages`, inspiration, experience | Immediate write, no unified draft engine | PARTIAL |
| Localization | `/admin/translations` | Partial | PARTIAL |
| Legal documents and consent | `/admin/legal` | Version + publish exist | PARTIAL |
| Security and incidents | `/admin/security`, system health | Partial | PARTIAL |
| Analytics and reporting | `/admin/analytics` | Partial | PARTIAL |
| External integrations | `/admin/integrations`, `/admin/api-settings` | Secrets must stay masked | PARTIAL |
| Audit records | `/admin/audit-logs` | Present; not every admin mutation writes an audit row | PARTIAL |

Existing admin pages inventoried at HEAD:

`/admin`, `/admin/analytics`, `/admin/api-settings`, `/admin/audit-logs`, `/admin/celecard`, `/admin/celecard/[id]`, `/admin/celecard/concierge`, `/admin/celecard/new`, `/admin/celeme`, `/admin/celepalm`, `/admin/celewallet`, `/admin/celeyou/production` and its production children, `/admin/commerce`, `/admin/commercial-readiness`, `/admin/contact`, `/admin/events`, `/admin/experience`, `/admin/guides`, `/admin/guides/[id]`, `/admin/guides/coverage`, `/admin/inspiration`, `/admin/integrations`, `/admin/invitation-orders`, `/admin/invitation-templates`, `/admin/invitation-templates/compare`, `/admin/legal`, `/admin/marketplace/escrow`, `/admin/modules`, `/admin/music`, `/admin/packages`, `/admin/pages`, `/admin/payments`, `/admin/qr-branding`, `/admin/reviews`, `/admin/revisions`, `/admin/security`, `/admin/services`, `/admin/templates`, `/admin/ticket-creative-review`, `/admin/ticket-templates`, `/admin/translations`, `/admin/users`, `/admin/vendors`.

Admin must not expose unrestricted SQL, filesystem, or shell. No such general-purpose console was found in this inventory.

A form or button is not completion. Administrative journeys in deliverable 12 remain largely unaccepted on HEAD preview.
