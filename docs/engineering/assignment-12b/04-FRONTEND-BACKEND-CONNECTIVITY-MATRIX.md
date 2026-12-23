# 04 — Frontend-to-backend connectivity matrix

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

Current discovery inventories 235 pages. Assignment 12 sampled controls and did not purpose-test every button. Machine page census: `artifacts/assignment-12b/inventory/frontend-surfaces.json`. This matrix records the 12B rule and the current evidence boundary. All discovered pages remain `not_verified`.

| Interaction class | Frontend | Backend | Auth | Persistence evidence | Status |
|---|---|---|---|---|---|
| Login / session | `/auth/login` | NextAuth credentials | Public then session | Lab logins succeeded until rate limit | PARTIAL |
| Guest RSVP | Invite RSVP form | Invitation RSVP APIs | Invite proof | Isolated SQLite Accept/Decline/Maybe | PARTIAL |
| Organizer events | `/dashboard/events` | Event APIs | Organizer session | Browser opened My Events | PARTIAL |
| Invitation studio save | Studio hub | `/api/invitation-orders/[id]` PATCH | Order owner | Source persist path exists; HEAD not on preview | IMPLEMENTED — VERIFICATION PENDING |
| Admin settings | `/admin/services` | `/api/admin/settings` | Admin session | Upsert `AdminSetting`; no version history | PARTIAL |
| Invitation feature flags | Admin invitation controls | `/api/admin/feature-flags` | Admin session | Saves JSON flags; PATCH has no audit log | PARTIAL |
| Payments | Checkout UIs | Paystack/Stripe initialize + webhook | User + provider | Live charges gated; sandbox labelled | PARTIAL — live BLOCKED |
| CelePay transfers | Wallet UI | CelePay/CeleWallet APIs | Account + flags | Sandbox only | PARTIAL — live BLOCKED |
| CeleMe send | `/dashboard/messages` | `/api/messages*` | Participant | Source APIs exist; calling gated | PARTIAL |
| CelePalm recognize | Scanner | `/api/v2/celepalm/recognize` | Consent + device | Fail-closed `MATCHER_NOT_CONFIGURED` | BLOCKED for live matching |

## Rule

Disconnected buttons, mock success, and hardcoded operational data remain defects. Successful operations must survive refresh. Frontend validation supplements server validation.

Complete click-every-control acceptance: **NOT IMPLEMENTED**.
