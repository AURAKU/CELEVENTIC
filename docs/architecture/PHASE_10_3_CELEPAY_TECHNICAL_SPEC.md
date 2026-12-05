# Phase 10.3 — CelePay Technical Specification (Entry Plan)

**Status:** SPECIFICATION ONLY — implementation **NOT AUTHORIZED**  
**Depends on:** Phase 10.2 CeleWallet authoritative ledger (gate `8c7fe139`)  
**Branch context:** `feature/celeventic-unified-ecosystem`  
**Invariant:** CelePay **orchestrates** payments; CeleWallet **posts** all balance changes. **No duplicate ledger.**

---

## 1. Product boundary

| Domain | Responsibility |
|---|---|
| **CeleWallet** | Double-entry GL, buckets, PIN auth tokens, risk, outbox, reconciliation |
| **CelePay** | Payment UX, QR/NFC initiation, requests/links, confirmation flows, receipts presentation, rail adapters (sandbox→later live) |
| **CeleYou** | Immutable identity binding for recipients / merchant profiles |
| **CeleMe** | Message cards referencing CeleWallet transaction ids (never mutate balances) |
| **Admin Command Centre** | Investigation, maker-checker, provider health (existing `/admin/celewallet` extended) |

---

## 2. Payment QR architecture

Namespaces (already reserved in ecosystem QR catalog; enforce in CelePay):

| Namespace | Purpose | Auto-debit? |
|---|---|---|
| `personal_receive` | Personal receive QR | **Never** |
| `merchant_static` | Merchant counter QR | **Never** |
| `fixed_amount` | Amount-locked QR | **Never** |
| `invoice` | Invoice QR | **Never** |
| `payment_request` | Request money QR | **Never** |
| `dynamic_pay` | Short-lived single-use pay token | **Never** until PIN |
| `group_contribution` | Group pot | **Never** |
| `event_payment` | Event fee / contribution | **Never** |

**Rules**
- Scanning resolves to a **payment intent draft** (recipientUserId, optional amount, currency, fee quote, expiry).
- Confirmation UI must show verified identity + full fee disclosure.
- Debit requires CeleWallet `authorizeTransactionWithPin` → `executeInternalWalletTransfer` (or future collection/settlement journal types).
- Strict separation from profile / NFC recovery / ticket / invitation QRs.

---

## 3. Personal & merchant payments

- **P2P send/receive:** extend Phase 10.2 transfer + receive foundation; CelePay owns UX routes under `/dashboard/celepay` (proposed).
- **Merchant:** KYB-gated merchant wallet accounts (existing COA types); intents post through ledger as `MERCHANT_PAYMENT` journals when authorized.
- Merchant settlement to external rails deferred to Phase 10.4/10.7 unless separately authorized.

---

## 4. NFC payment initiation

- NFC tap presents the same draft intent as QR (`dynamic_pay` or `personal_receive`).
- Possession of NFC **is not** debit authority.
- OS-backed biometric may wrap PIN step later; contracts already sketched in Payment PIN service.

---

## 5. Payment requests & links

- Create request → durable CeleWallet-correlated `payment_request` record + outbox event.
- Shareable link / QR embeds opaque token (not mutable username alone).
- Expiry, cancel, partial-pay policy configurable; all money movement via ledger.

---

## 6. Transaction authorization

Reuse Phase 10.2C:
- Session auth + high-risk rate limits (Redis fail-closed in production).
- Payment PIN → single-use token bound to recipient + amount + currency.
- Recipient substitution blocked at consume time.
- Idempotency keys required on all mutating CelePay APIs.

---

## 7. Digital receipts

- Authoritative source: `getAuthoritativeTransactionReceipt`.
- CelePay UI may style receipts; must never invent COMPLETED without ledger status.
- PDF/CSV statements remain Phase 10.3+ generation contracts (prepare, implement when authorized).

---

## 8. Refunds & reversals

- Use ledger `reverseJournalEntry` / authorized refund journals — no silent edits.
- CelePay refund request workflow → maker rules / risk holds as applicable.
- Duplicate reversal prevention already DB-enforced.

---

## 9. Financial notifications

- Transactional outbox → CeleMe card, push, email/SMS adapters.
- At-least-once delivery; consumers idempotent by outbox id.

---

## 10. CeleYou identity integration

- Recipient resolution already binds CeleYou username/CeleID/phone → **immutable userId**.
- CelePay confirmation screens must display verified displayName + masked hint before PIN.

---

## 11. CeleMe payment contracts

Message types (contracts only until 10.5 wiring): Send Money, Request Money, Split Bill, Gift, Invoice, Receipt, Refund Request.  
Chat deletion must not delete financial history.

---

## 12. Mobile-first payment interfaces

- Design system + EcosystemTouchButton (≥44px), safe-area, dark/light.
- Flows: Scan → Review → PIN → Processing → Receipt; Request → Share; Receive → Show QR.
- Pagination for history (existing cursor API).

---

## 13. Fraud prevention

- Reuse risk engine velocity/limits/new-beneficiary flags.
- CelePay adds device/QR reuse heuristics as explainable risk reasons (no auto-fraud conviction).

---

## 14. Financial Command Centre integration

- Extend admin explorer for CelePay intent states, QR token audit, refund queues.
- Maker-checker retained for adjustments; admins cannot overwrite balances.

---

## 15. Entry criteria before implementation

1. Phase 10.2G engineering closure accepted (or residual items explicitly waived).  
2. ≥30 GiB free working storage for builds/e2e (or dedicated CI).  
3. Explicit written authorization: “Phase 10.3 implementation APPROVED.”  
4. Sandbox-only; live flags remain fail-closed.  
5. Restore CeleYou Connect `node_modules` from lockfiles before any hardware/NFC acceptance.

---

## 16. Non-goals for first CelePay slice

- Live MoMo/bank disbursement  
- Duplicate wallet balances in CelePay DB  
- Browser-fabricated biometrics  
- Production deploy / main merge
