# 02 — Existing data preservation register

**Status:** PARTIAL  
**HEAD:** `8c4b2fff` · **Captured:** 2026-12-19T02:07:00Z

Production databases were not reset, overwritten, or migrated in this assignment window. Customer data was not deleted.

| Asset class | Preservation rule | Current evidence | Status |
|---|---|---|---|
| User accounts and identifiers | Keep existing `User.id` and credentials | Assignment 12 used isolated SQLite lab accounts; production not rewritten | PARTIAL |
| Password hashes | Never expose plaintext; admin reset hashes a new password | `/api/admin/users/reset-password` audits `password_reset_by_admin` without returning the hash | PARTIAL |
| Invitation links and tokens | Keep published invite URLs working | Preview journeys used existing lab invites; unknown invite still HTTP 200 on stale preview (D12-14 HEAD fix pending rebuild) | PARTIAL |
| CeleYou / QR / NFC destinations | Keep permanent card URLs | Assignment 10/12 inventory; physical NFC BLOCKED | PARTIAL |
| Tickets and admission credentials | Keep issued tickets and QR payloads | Admission tests; physical scan BLOCKED | PARTIAL |
| Events, guests, RSVP, seating | Keep organizer records | Lab RSVP persisted on isolated SQLite | PARTIAL |
| Subscriptions and entitlements | Keep purchased benefits | Not fully re-accepted in this window | PARTIAL |
| Wallet balances and journals | CeleWallet PostgreSQL is authoritative; no second ledger | Live money gated | PARTIAL — live BLOCKED |
| Messages and attachments | Keep `UserMessage` and media refs | CeleMe gated calling | PARTIAL |
| Media storage references | Keep stored URLs/keys | Upload-first standard; production media store not rewritten | PARTIAL |
| Designs and published revisions | Keep invitation designConfig and revisions | Studio/revision admin exists | PARTIAL |
| Analytics and audit | Keep historical rows | `/admin/audit-logs` exists | PARTIAL |
| Supported API contracts | Additive change preferred | 598 handlers inventoried; not every contract purpose-tested | PARTIAL |

Release blocker if any later change causes unexplained data loss, broken permanent links, or invalidated credentials.
