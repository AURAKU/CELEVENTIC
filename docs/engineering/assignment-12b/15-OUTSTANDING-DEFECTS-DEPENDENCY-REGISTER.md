# 15 — Outstanding defects and dependency register

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

Assignment 12 defects remain in `docs/engineering/assignment-12/13-OUTSTANDING-DEFECT-REGISTER.md`. 12B-specific gaps:

| ID | Severity | Status | Description |
|---|---|---|---|
| D12B-01 | High | NOT IMPLEMENTED | Centralized configuration engine with typed schemas, draft/publish, version history, rollback, cache invalidation, and concurrency protection |
| D12B-02 | High | PARTIAL | Admin settings accept arbitrary keys and untyped JSON |
| D12B-03 | High | PARTIAL | `isServiceEnabled()` fails open when the settings read throws |
| D12B-04 | Medium | PARTIAL | Invitation feature-flag PATCH writes without an audit log and without explicit cache-tag revalidation |
| D12B-05 | High | NOT IMPLEMENTED | Distinct finance, security, support, content, marketplace, event-ops, compliance, and auditor admin roles |
| D12B-06 | High | PARTIAL | Frontend-to-backend matrix is not a complete control census |
| D12B-07 | High | PARTIAL | API registry lacks machine-readable OpenAPI and per-handler acceptance |
| D12B-08 | High | BLOCKED | HEAD preview promote blocked by memory/swap gate and prior OOM compiles |
| D12B-09 | High | BLOCKED | Live payments, biometric matching, physical devices, production migration/deploy |
| D12B-10 | Medium | PARTIAL | Not every admin mutation writes an audit record |
| D12B-11 | High | Open | Assignment 12 D12-02/D12-03: stale preview BUILD 404s HEAD admin pages |

## Dependencies

- Memory gate must allow a swap-safe HEAD build before browser acceptance of HEAD admin.
- Founder approval is required before production deploy or migration.
- Live money and biometrics stay gated.
- Assignment 13 CeleMe stays queued.
