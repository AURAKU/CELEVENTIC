# HTTP smoke — local next dev :3017 (2026-12-05)

Unauthenticated requests. CelePocket preview flag enabled locally only.

| Route | Status | Notes |
|---|---|---|
| `/login` | **307** → `/auth/login` | Auth entry |
| `/dashboard/celepocket` | **307** → login | Auth wall |
| `/dashboard/messages` | **307** → login | Auth wall |
| `/dashboard/celepay` | **307** → login | Auth wall / readiness |
| `/api/messages/calls` | **401** | Auth before CM-4 501 |
| `/api/v2/celepocket/profile` | **401** | Auth before preview gate |
| `/marketplace` | **200** | Public marketplace |
| `/dashboard/tickets` | **307** → login | Auth wall |

Screenshots (mobile 390): `login-mobile-390.png`, `celepocket-unauth-redirect-390.png`, `messages-unauth-redirect-390.png`.
Authenticated in-app screenshots still require an operator session — not fabricated.
