# Phase 10.2 Architecture Decision Record — CeleWallet Double-Entry Financial Infrastructure

**Status:** Approved for Isolated Development & Sandbox Testing Only  
**Branch:** `feature/celeventic-unified-ecosystem`  
**Base Checkpoint:** `de826054`  
**Live Money Status:** **HARD DISABLED (FAIL-CLOSED)** — All real-money rails require explicit Bank of Ghana / licensed PSP written clearance.

---

## 1. Domain Separation Invariants

| Domain | Authoritative Responsibility | Explicit Prohibition |
| --- | --- | --- |
| **CeleWallet** | Authoritative double-entry general ledger, wallet bucket accounts, atomic posting, reversals, balance projections, reconciliation | Never hardcodes commercial pricing or directly speaks to UI/messaging |
| **CelePay** | Payment orchestration, recipient resolution, fee disclosure, QR namespace routing, transaction state machine | Never directly mutates `cw_ledger_accounts` outside `LedgerEngineService` |
| **CeleMe** | Communication & financial message cards referencing immutable `transactionId` | Deleting a chat message NEVER deletes a financial transaction; chat messages NEVER alter balances |
| **CeleBusiness** | Merchant accounts, invoicing, collections, branch RBAC | Never bypasses ledger posting or settlement rules |
| **CeleID** | Authentication, sessions, payment PIN, step-up auth, account lifecycle | Never treats NFC UID / public profile URL / QR scan as debit authority |
| **CeleAI** | Read-only financial summaries, explanations, budgeting guidance | NEVER mutates ledger, bypasses auth, accesses unrelated accounts, or fabricates balances |
| **EventOS** | Existing event ticketing, invitations, and legacy `EventWalletLedgerEntry` gift books | Strictly segregated from customer `CeleWallet` funds — ZERO commingling |
| **External Rails** | Collections, disbursements, settlement, reconciliation via provider adapters | Sandbox adapters only in Phase 10.2; existing collection keys do NOT authorize stored-value wallets |

---

## 2. Chart of Accounts & Balance Buckets

### Five Accounting Classes & Normal Balances
| Account Class | Normal Balance | Debit Effect | Credit Effect |
| --- | --- | --- | --- |
| `ASSET` | `DEBIT` | `+amount` | `-amount` |
| `EXPENSE` | `DEBIT` | `+amount` | `-amount` |
| `LIABILITY` | `CREDIT` | `-amount` | `+amount` |
| `EQUITY` | `CREDIT` | `-amount` | `+amount` |
| `REVENUE` | `CREDIT` | `-amount` | `+amount` |

### Four Independently Accounted Customer/Merchant Balance Buckets
1. **`AVAILABLE` (`allow_negative = false`):** Spendable funds immediately usable for transfers, payments, or authorized holds.
2. **`PENDING` (`allow_negative = false`):** Unsettled inflows awaiting settlement clearance (`PENDING -> AVAILABLE` on confirmation, or `PENDING -> REVERSED` on failure/chargeback).
3. **`RESERVED` (`allow_negative = false`):** Earmarked funds held for an in-flight payout, authorization hold, or escrow (`AVAILABLE -> RESERVED -> COMPLETED/SETTLED` or `RESERVED -> AVAILABLE` on release).
4. **`RESTRICTED` (`allow_negative = false`):** Compliance, dispute, or risk-frozen funds blocked from customer spending or withdrawal until authorized release.

### Twelve Supported Account Types (`account_type`)
1. `PERSONAL_USER` (`LIABILITY`)
2. `VERIFIED_MERCHANT` (`LIABILITY`)
3. `ORGANIZATION` (`LIABILITY`)
4. `PLATFORM_OPERATIONS` (`ASSET` / `EQUITY`)
5. `PROVIDER_CLEARING` (`ASSET`, `allow_negative = true` contra/clearing)
6. `PROVIDER_SETTLEMENT` (`ASSET`, `allow_negative = true`)
7. `CUSTOMER_FUNDS_SAFEGUARDING` (`ASSET`, `allow_negative = false`)
8. `REFUND_CLEARING` (`LIABILITY`, `allow_negative = true`)
9. `DISPUTE_HOLD` (`LIABILITY`, `allow_negative = false`)
10. `PLATFORM_FEE_REVENUE` (`REVENUE`, `allow_negative = true`)
11. `PROVIDER_FEE_EXPENSE` (`EXPENSE`, `allow_negative = true`)
12. `PROMOTIONAL_CREDITS` (`LIABILITY`, `withdrawable = false` — strictly non-withdrawable unless explicitly re-funded by authorized redemption rule)

---

## 3. PostgreSQL 16 Database-Enforced Accounting Invariants

All authoritative invariants are enforced at **both** the TypeScript domain service layer and inside PostgreSQL 16 DDL (`prisma/celewallet-pg/migrations/0001_celewallet_double_entry_ledger.sql`):

1. **Integer Minor Units Only (`BIGINT`):** Every amount (`amount_minor`, `balance_minor`) is stored as 64-bit signed integer minor units (e.g., pesewas for `GHS`, cents for `USD`). Floating-point types (`FLOAT`, `DOUBLE`, JS `number` math) are prohibited for authoritative amounts.
2. **Account-Specific Non-Negative Constraints:** `CHECK (allow_negative OR balance_minor >= 0)` enforces strict non-negative spendable customer/merchant buckets while allowing contra/clearing/reconciliation GL accounts where accounting semantics require it.
3. **Append-Only Immutability Triggers:** `BEFORE UPDATE OR DELETE` triggers on `cw_journal_entries` and `cw_journal_lines` raise an exception (`CW_IMMUTABLE_LEDGER`) preventing silent edits or deletions of posted financial history.
4. **Deferred Double-Entry Balance Constraint Trigger:** A `CONSTRAINT TRIGGER ... DEFERRABLE INITIALLY DEFERRED` on `cw_journal_entries` verifies at `COMMIT` time that every posted journal has:
   - At least 2 lines
   - `SUM(DEBIT) = SUM(CREDIT)`
   - Single currency matching header `currency`
   - Single `environment` (`SANDBOX` or `LIVE`) across all referenced accounts
5. **Deterministic Locking & Concurrency:** Before posting, `LedgerEngineService` locks every participating `cw_ledger_accounts` row in ascending `id` order (`SELECT ... FROM cw_ledger_accounts WHERE id = ANY($1) ORDER BY id ASC FOR UPDATE`) to eliminate circular lock deadlocks, paired with bounded retry on PostgreSQL `40P01` (deadlock) and `40001` (serialization failure).
6. **Idempotency & Payload Integrity:** `UNIQUE (environment, idempotency_key)` prevents duplicate posting; canonical SHA-256 `payload_hash` rejects reusing the same idempotency key with a different amount/recipient/currency (`IDEMPOTENCY_PAYLOAD_MISMATCH`).
7. **Single Reversal Guarantee:** Partial unique index `UNIQUE (reverses_entry_id) WHERE reverses_entry_id IS NOT NULL` makes duplicate reversals mathematically impossible at the database layer.
8. **Atomic Transactional Outbox:** Financial postings and their corresponding `cw_outbox_events` rows commit inside the exact same PostgreSQL transaction.

---

## 4. Financial Threat Model & Mitigations

| Threat | Mitigation |
| --- | --- |
| Concurrent double-spend race | Deterministic `SELECT ... FOR UPDATE` row locking + DB `CHECK (allow_negative OR balance_minor >= 0)` |
| Silent balance edit / admin abuse | Append-only journal triggers + maker-checker table enforcing `maker_user_id <> checker_user_id` + immutable audit log |
| Recipient substitution / username reassignment attack | Transaction-bound PIN auth token cryptographically binds immutable `recipientUserId` + `amountMinor` + `currency`; transfer rejects mismatch |
| Payment PIN brute-force / replay | Salted `scrypt` PIN hash + attempt counters + exponential lockout + single-use consumed auth token nonce with short TTL |
| Network timeout duplicate debit | Unknown external outcomes enter `UNKNOWN_OUTCOME` reconciliation state rather than auto-failing or blindly retrying; idempotency key protects retries |
| Cross-currency / Sandbox-to-Live leak | Strict currency + environment checks at service AND PostgreSQL constraint trigger level; `LIVE` fails closed without regulatory clearance |
| Account deletion with live balance | `checkFinancialAccountDeletionEligibility()` blocks hard deletion when non-zero balances, open disputes, or ledger history exist; directs to lawful anonymization |

---

## 5. Migration, Backup & Restore Strategy

- Production SQLite (`prisma/schema.prisma`) is **NOT** migrated during Phase 10.2.
- CeleWallet PostgreSQL 16 runs in an isolated PostgreSQL 16 instance (`scripts/celewallet-pg16-env.sh`) with forward-only SQL migrations in `prisma/celewallet-pg/migrations/`.
- Backup and populated restore integrity are verified via real `pg_dump --format=custom` -> `pg_restore` into a second clean PostgreSQL 16 database followed by full `reconcileAccountBalances()` trial-balance verification.
