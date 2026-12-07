# Guardian requirements traceability matrix

Executable source: `src/lib/infrastructure-guardian/requirements-register.ts`.
Sections 1–19 of the original directive are not in this file because the verbatim text has not been supplied. That gap is `REQ-DIRECTIVE-01-19` and is BLOCKED.
DEFERRED is a scheduling disposition. It does not replace the engineering status.
Production acceptance is NOT_ACCEPTED for every row. Commercial readiness is not claimed.

| ID | Engineering | Schedule | Verification | Next action |
|---|---|---|---|---|
| REQ-DIRECTIVE-01-19 | BLOCKED | ACTIVE | NOT_RUN | Owner pastes the complete original directive, sections 1–19, unchanged. |
| REQ-AMENDMENT-20-35 | DESIGNED | ACTIVE | VERIFIED_AUTOMATED | Use the file as the authoritative amendment when sections 1–19 arrive. |
| GUARDIAN-01 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Rehearse on the future Hetzner development server against synthetic data. |
| GUARDIAN-02 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | None for the classification rule. |
| GUARDIAN-03 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | None for the local verifier. |
| GUARDIAN-04 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Owner reviews the patch before any production deploy. |
| GUARDIAN-05 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Schedule a synthetic application restore on the Hetzner development server. |
| GUARDIAN-06 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Keep the Mac above 3 GiB free during local work. |
| GUARDIAN-07 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Leave remote adapters unconfigured until a server exists. |
| GUARDIAN-08 | PARTIAL | ACTIVE | BLOCKED_LOCAL_RESOURCES | Run the blocked rehearsal on the future Hetzner development server with synthetic data. |
| GUARDIAN-09 | DESIGNED | DEFERRED | NOT_APPLICABLE | Do not provision AWS. |
| GUARDIAN-10 | DESIGNED | DEFERRED | NOT_APPLICABLE | Do not migrate production. |
| GUARDIAN-11 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Keep production activation unapproved. |
| GUARDIAN-12 | DESIGNED | ACTIVE | VERIFIED_AUTOMATED | Leave the console unimplemented until a separate authorization. |
| GUARDIAN-13 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Add a provider adapter only after it can be tested without fabricating connectivity. |
| GUARDIAN-14 | DESIGNED | ACTIVE | NOT_RUN | Owner may register a Hetzner account without purchasing a server. |
| GUARDIAN-15 | DESIGNED | ACTIVE | VERIFIED_AUTOMATED | Provision nothing until the selection checklist is approved. |
| GUARDIAN-16 | DESIGNED | ACTIVE | NOT_RUN | Do not run SQLite migrations against PostgreSQL. |
| GUARDIAN-17 | PARTIAL | ACTIVE | BLOCKED_LOCAL_RESOURCES | Keep PM2 compatibility until a tested replacement is approved. |
| GUARDIAN-18 | DESIGNED | ACTIVE | NOT_RUN | Do not create a paid bucket. |
| GUARDIAN-19 | DESIGNED | ACTIVE | NOT_RUN | Do not change live DNS or SSL. |
| GUARDIAN-20 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Reconcile again when sections 1–19 are pasted. |
| GUARDIAN-21 | DESIGNED | ACTIVE | NOT_RUN | Protect production by reviewing the database-rollback patch. Do not migrate. |
| GUARDIAN-22 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Record real invoices only after infrastructure is purchased under a separate approval. |
| GUARDIAN-23 | DESIGNED | DEFERRED | NOT_APPLICABLE | Justify any future AWS move with measured scale, reliability, compliance, or expansion requirements. |
| GUARDIAN-24 | DESIGNED | ACTIVE | VERIFIED_AUTOMATED | Do not expose an admin route in this phase. |
| REQ-INVENTORY-36 | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Test restoration on synthetic or copied artifacts before calling any directory restorable. |
| REQ-PRODUCTION-COMPAT | IMPLEMENTED | ACTIVE | NOT_RUN | Propose fix/infrastructure-guardian-production from 998b8415. Do not create it by resetting this branch. |
| REQ-SHARED-DEPENDENCIES | IMPLEMENTED | ACTIVE | VERIFIED_AUTOMATED | Stop if a future test requires a dependency install. |
| REQ-LOCAL-STORAGE | IMPLEMENTED | ACTIVE | BLOCKED_LOCAL_RESOURCES | Run those tests on the Hetzner development server. |
| REQ-SSL-RENEWAL | NOT_STARTED | ACTIVE | NOT_RUN | Schedule a non-destructive renewal check after production activation is separately approved. |
| REQ-OFFSITE-BACKUP | BLOCKED | ACTIVE | NOT_RUN | Select a provider only after the unverified capability matrix is checked. Do not upload production data. |
| REQ-NO-PROVISION | IMPLEMENTED | ACTIVE | NOT_APPLICABLE | Await explicit owner approval before production activation. |

Completion layers recorded on every row: architecture, implementation, automatedVerification, integrationVerification, productionAcceptance, commercialReadiness.

Automated verification on 7 December 2026: `tsx --test --test-concurrency=1 src/lib/infrastructure-guardian/__tests__/guardian.test.ts` — 10 passed, 0 failed.

BLOCKED_LOCAL_RESOURCES means the test is registered for the future Hetzner development server. It was not simulated as a pass.
