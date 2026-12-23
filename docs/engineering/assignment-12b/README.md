# Assignment 12B — Unified Architecture, Data Preservation, Admin Control, Frontend–Backend Integration

**Status:** IN PROGRESS — Stage 0 inventory complete; commercial acceptance **NOT COMPLETE**  
**Captured:** 2026-12-19T02:07:00Z; census refreshed 2026-12-23  
**HEAD:** original inventory `8c4b2fff`; current candidate census recorded against `197101c3` plus later Release B corrections  
**Branch:** `integration/post-hetzner-migration`  
**Preview:** `:3000` BUILD `nJPaPoDUN1DI9keYa-RsZ` (`c1e88f98`)  
**Production:** `:3001` BUILD `GeUDPVA1srqOZmr7GsAjB` — protected, not mutated  

Assignment 12B permanently extends Assignment 12. Assignment 13 CeleMe remains **QUEUED — not started**.

Authoritative founder constitution: [ASSIGNMENT_12B_CONSTITUTION.md](./ASSIGNMENT_12B_CONSTITUTION.md)

## Required deliverables

1. [Unified system architecture](./01-UNIFIED-SYSTEM-ARCHITECTURE.md) — PARTIAL
2. [Existing data preservation register](./02-EXISTING-DATA-PRESERVATION-REGISTER.md) — PARTIAL
3. [Database migration and compatibility policy](./03-DATABASE-MIGRATION-COMPATIBILITY-POLICY.md) — IMPLEMENTED — VERIFICATION PENDING
4. [Frontend-to-backend connectivity matrix](./04-FRONTEND-BACKEND-CONNECTIVITY-MATRIX.md) — PARTIAL
5. [API registry](./05-API-REGISTRY.md) — PARTIAL
6. [Administrative capability registry](./06-ADMINISTRATIVE-CAPABILITY-REGISTRY.md) — PARTIAL
7. [Centralized configuration registry](./07-CENTRALIZED-CONFIGURATION-REGISTRY.md) — PARTIAL
8. [Administrative role and permission matrix](./08-ADMINISTRATIVE-ROLE-PERMISSION-MATRIX.md) — PARTIAL
9. [Shared service responsibility registry](./09-SHARED-SERVICE-RESPONSIBILITY-REGISTRY.md) — PARTIAL · living map [`../SERVICE_RESPONSIBILITY_REGISTRY.md`](../SERVICE_RESPONSIBILITY_REGISTRY.md)
10. [Data integrity and reconciliation](./10-DATA-INTEGRITY-RECONCILIATION.md) — PARTIAL
11. [Backward-compatibility test suite](./11-BACKWARD-COMPATIBILITY-TEST-SUITE.md) — PARTIAL
12. [Administrative end-to-end acceptance suite](./12-ADMINISTRATIVE-ACCEPTANCE-SUITE.md) — PARTIAL
13. [Configuration publishing and rollback procedures](./13-CONFIGURATION-PUBLISHING-ROLLBACK.md) — NOT IMPLEMENTED as a unified engine
14. [Production monitoring and recovery](./14-PRODUCTION-MONITORING-RECOVERY.md) — PARTIAL
15. [Outstanding defects and dependency register](./15-OUTSTANDING-DEFECTS-DEPENDENCY-REGISTER.md) — PARTIAL

Evidence root: `artifacts/assignment-12b/`

## Founder release approval

A future production release still requires founder approval after:

1. Backward-compatibility comparison of representative accounts, links, credentials, tickets, and financial records.
2. Administrative journeys accepted through the actual interface.
3. No 12B permanent release blocker remains open.
4. Memory, CI, and production-protection gates remain in force.

This window did not deploy, restart production, or execute a production migration.

## Honesty

A written constitution is not completion. Existing admin pages, settings rows, and feature flags do not yet form the Assignment 12B centralized configuration engine. Live money, biometric matching, and live calling media remain gated. HEAD is not live on preview because the memory gate still refuses compile. Machine inventories: `artifacts/assignment-12b/inventory/`. Source gate: `npm run test:assignment-12b`.
