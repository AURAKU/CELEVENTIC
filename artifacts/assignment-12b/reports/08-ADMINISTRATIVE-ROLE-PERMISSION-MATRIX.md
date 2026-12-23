# 08 — Administrative role and permission matrix

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

## Implemented account roles

Prisma `UserRole`: `SUPER_ADMIN`, `ADMIN`, `ORGANIZER`, `VENDOR`, `VENUE_OWNER`, `AGENCY`, `STAFF`, `GUEST`.

Admin panel access is `canAccessAdminPanel` → `SUPER_ADMIN` and `ADMIN` only. Organizer and customer opening `/admin` is refused.

## 12B requested administrative roles

| Requested role | Current mapping | Status |
|---|---|---|
| Founder / Super Administrator | `SUPER_ADMIN` | PARTIAL |
| Platform Administrator | `ADMIN` | PARTIAL |
| Finance Administrator | No distinct role | NOT IMPLEMENTED |
| Security Administrator | No distinct role | NOT IMPLEMENTED |
| Customer Support Administrator | No distinct role | NOT IMPLEMENTED |
| Content Administrator | No distinct role | NOT IMPLEMENTED |
| Marketplace Administrator | No distinct role | NOT IMPLEMENTED |
| Event Operations Administrator | No distinct role | NOT IMPLEMENTED |
| Compliance Administrator | No distinct role | NOT IMPLEMENTED |
| Read-only Auditor | No distinct role | NOT IMPLEMENTED |

Fine-grained permissions exist for admin panel, user management, audit logs, CeleYou production, and related CeleCard actions. They do not yet implement the full 12B least-privilege admin catalogue.

Password reset writes a new hash and audits the action. Plaintext stored passwords are not returned. Direct financial balance manipulation is forbidden by CelePay ownership; live corrections remain gated.
