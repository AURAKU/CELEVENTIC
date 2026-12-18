# CELEPAY — Commercial Release Record

**Product owner:** CelePay  
**Canonical ledger:** CeleWallet  
**Captured at:** 2026-12-18T16:32Z  
**Git:** `9000d8df` plus uncommitted source  
**Live money:** disabled  
**Release candidate:** none  
**Commercial availability:** none  

A payment-gateway account would not authorize stored-value, money transmission, merchant settlement, or cross-border products. Those remain separate regulated activities.

---

## Stage

**A — partial.** Draft intents, honesty flags, receipts routes, and admin financial command exist in source.  
**B — partial.** Intent, sandbox-flag, and wallet identity tests passed. Isolated ledger acceptance did not run.  
**C–I — not reached.**

---

## Ledger and provider status

| Item | Result |
|---|---|
**Assignment 08 correction (2026-12-18):** Isolated PostgreSQL 16 is reachable on `127.0.0.1:55432`. Earlier port-1 / missing-binary statements are stale. Production is still not connected to this sandbox. Live money stays off.

| `CELEWALLET_DATABASE_URL` | Isolated sandbox on `127.0.0.1:55432` |
| Isolated 55432 | Listening |
| PG 16 binaries | User-space PostgreSQL 16 under `.data/pg16-root` |
| Docker | Still unused; not required for the user-space sandbox |
| Host 5432 | Open; not used |
| Paystack / Stripe keys | Empty |
| `liveWallet` and sibling live flags | Default off |
| Integer minor units / double-entry / idempotency | Isolated PG16 acceptance previously passed; live execution remains off |
| Concurrent spend protection | Isolated sandbox only |
| Reconciliation | Isolated sandbox journals; production ledger not provisioned |

---

## Feature register (summary)

| Feature | Implementation | Verification | Commercial |
|---|---|---|---|
| Personal wallet | IMPLEMENTED — VERIFICATION PENDING | VERIFIED IN ISOLATION | sandbox only |
| Send / receive | IMPLEMENTED — VERIFICATION PENDING | VERIFIED IN ISOLATION | sandbox only |
| Draft requests / invoices | PARTIAL | VERIFIED IN ISOLATION | sandbox only |
| QR receive | PARTIAL | IMPLEMENTED — VERIFICATION PENDING | sandbox only |
| Merchant checkout / refunds / settlement | PARTIAL | VERIFIED IN ISOLATION for sandbox settlement; provider refunds blocked | unavailable |
| Receipts / statements | IMPLEMENTED — VERIFICATION PENDING | VERIFIED IN ISOLATION | sandbox only |
| Admin reconciliation / maker-checker | PARTIAL | VERIFIED IN ISOLATION | unavailable |
| Provider webhooks | PARTIAL | BLOCKED — EXTERNAL DEPENDENCY | unavailable |
| CeleMe draft share | IMPLEMENTED — VERIFICATION PENDING | VERIFIED IN ISOLATION | sandbox only; does not pay |

Event expense `/api/wallet` remains a separate event book. It is not a second customer CelePay ledger.

---

## Regulatory activation checklist (not approved)

Keep live flags off until all of the following exist in writing:

1. Qualified review of stored-value vs payment-processing vs money-transmission vs merchant settlement vs cross-border.  
2. Licensed provider contracts for Ghana Mobile Money, bank, and merchant acquiring as applicable.  
3. Sandbox acceptance with approved credentials.  
4. Isolated ledger concurrency, idempotency, and reconciliation evidence.  
5. Security acceptance, including PIN, webhook signatures, and maker-checker.  
6. Founder approval of live flags.  
7. Founder-approved prices and fees.  
8. Production release checkpoint.

Until then, UI and Guide continue to state that live deposits, withdrawals, cards, and settlement are unavailable. Sandbox figures are not live money.

---

## What this pass did not do

- Did not start PostgreSQL on host 5432.  
- Did not rewrite production payment config.  
- Did not enable live flags.  
- Did not invent merchant checkout or settled payment links.  
- Did not treat draft share as payment success.

---

## Guide and i18n

CelePay Guide now states that a draft may be shared in CeleMe and still does not move money. Fees are not published because none are approved.

---

## 17-point completion report

1. **Issues:** Ledger URL on port 1; no PG 16; empty provider keys; live money off; production payment APIs older than this source.  
2. **Consolidation:** CelePay remains the product; CeleWallet remains the only customer ledger.  
3. **Preserved:** Draft intents, PIN transfer source, receipts, admin financial command, live-flag defaults.  
4. **Improved:** PG helper searches Linux binary paths; draft share honesty.  
5. **New:** CeleMe share of owned drafts; commercial registry rows.  
6. **Admin:** Existing `/admin/celewallet` and `/admin/payments`; commercial desk shows zero commercially available features.  
7. **Guide:** Draft-share honesty.  
8–10. **EN/FR/zh:** Existing CelePay copy plus new share strings.  
11. **Security:** Unauthenticated summary and intents → 401 on preview.  
12. **Cross-service:** Palm cannot authorize debit; chat cannot authorize payment.  
13. **Browser:** Unauthenticated probes only.  
14. **Performance:** Intent list paginates at 20.  
15. **Screenshots:** Not used as financial acceptance.  
16. **Checkpoint:** `9000d8df` uncommitted; preview stale; production undisturbed.  
17. **Blockers:** Isolated Postgres, provider sandbox credentials, regulatory approval, memory gate, production checkpoint.

CelePay is **not** a release candidate. Live financial operations stay disabled.
