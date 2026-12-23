# TIX-5 — Authoritative ticket entitlement engine (architecture)

**Status:** Design preparation. Implementation after TIX-1–4 security/inventory prerequisites pass.  
**Invariant:** Ticket **presentation** (Studio, Wallet art, digital UX) never grants admission.

## Why

Typed offers (TIX-1) and seats (TIX-2) describe **what was sold**. Entitlements describe **what access is allowed now** — including upgrades, re-entry, multi-day, zone moves, and credential replacement.

## Core model (proposed additive tables)

| Table | Role |
|---|---|
| `ticket_entitlements` | One logical entitlement bound to order/credential |
| `ticket_entitlement_rules` | Rule type + JSON params (zones, windows, max scans) |
| `ticket_entitlement_transitions` | Auditable authorized switches (from→to) |
| `ticket_admission_grants` | Materialized admission rights for scanners |
| `ticket_admission_events` | Scan attempts / results (existing QrScan remains compatible) |

## Rule catalog (future)

Single / multiple admission · re-entry · time/date windows · zone · multi-venue · VIP/backstage · parking · hospitality · season/membership · staff/press · temporary · add-ons.

## Access switching

Must be **authorized, atomic, audited**:

1. Explicit permission (organizer role / policy).  
2. Eligibility validation (offer class, seat, payment state).  
3. Transition in one DB transaction: invalidate old grant if required → create new grant.  
4. Admission engines read grants only — never Studio JSON.  
5. Duplicate-access prevention via unique active grant constraints.  
6. Offline sync: export signed grant snapshots; conflict resolve on reconnect (TIX-9).

## Compatibility

- Do not invalidate historical `qrToken` values unless an authorized replacement transition says so.  
- Guest `seating_plans` remain wedding/table seating — unrelated.  
- Wallet/NFC (TIX-8) consume the same grant API.

## Gate

No TIX-5 “operational” claims until rules engine + scanner path + tests land on feature and pass security review.
