# CELEVENTIC — Commercial Ticketing, Admission, Wallet & Marketplace Acceptance

**Reporting period:** 18–25 December 2026  
**Parent company:** Aura Group Innovative (AGI)  
**Assignment:** 03 — Commercial Ticketing, Admission, Wallet and Marketplace  
**Captured at:** 2026-12-18 (UTC)  
**Workspace:** `/home/celeadmin/apps/celeventic-integration`  
**Git checkpoint:** `a26fe744ad8ae10421951cfb78e3fe5c9e74b367`  
**Integration build identity:** `audhE2iniLkyrJUs4KNfp` (loopback `:3000`)  
**Evidence package:** `artifacts/weekly-acceptance/COMMERCIAL-ACCEPTANCE-2026-12-18.zip`

**Status vocabulary (this report):** **VERIFIED** · **PARTIAL** · **BLOCKED** only.

Production (`:3001`) not modified. No live payments or payouts. No destructive migrations.

Prerequisites: Assignment 01 (infrastructure) and Assignment 02 (invitation studio) packages delivered.

---

## 1. Implementation inventory — **VERIFIED**

Commercial surfaces present under integration (paths: `commercial-2026-12-18/inventory.txt`):

| Domain | Representative routes / services |
|--------|----------------------------------|
| Ticketing & publishing | `/api/tickets`, `/dashboard/ticketing`, ticket studio, `src/services/tickets` |
| Checkout (sandbox) | `/api/payments/ticket-sandbox`, `src/lib/payments/ticket-sandbox.ts` |
| Payments & webhooks | `/api/payments`, Paystack webhook handler (code) |
| Admission | `/api/admission/admit`, `/api/admission/offline`, QR offline packs |
| Wallets | CelePay v2, CeleWallet v2, event wallet ledger (`src/services/gifts`, CelePay) |
| Marketplaces | `/api/marketplace`, design template marketplace APIs |
| Admin commerce | `/api/admin/commerce/payments`, marketplace, celewallet admin |

---

## 2. Commercial ticketing lifecycle

| Stage | Classification | Evidence |
|-------|----------------|----------|
| Studio → published ticket revision | **PARTIAL** | A02 rendering foundation; no new browser sales recording this window |
| Campaign / sandbox checkout | **VERIFIED** | `ticket-sandbox-checkout` (6 cases), `ticket-sandbox-unpaid`, `ticket-sandbox-security` |
| Issuance after settlement | **VERIFIED** | One credential per seat; duplicate settlement refused (sandbox units) |
| Transfer / refund / pay-after-failed | **VERIFIED** | Payment ticket suites + transfer chain |
| Guest retrieval & wallet UI | **PARTIAL** | Routes present; browser not re-recorded |
| Admission at gate | **VERIFIED** | Six admission ticket service tests |

---

## 3. Inventory and capacity — **VERIFIED**

Authoritative server-side inventory, hold expiry, sold-out, and client-amount ignore paths exercised in isolated SQLite suites (`ticket-settlement-*`, `ticket-sandbox-checkout`, `ticket-pay-after-failed`, `ticket-reconciliation`).

**Schema hygiene:** Stale `/tmp/*.db` files missing column `publicBillboardOverride` caused false Prisma failures. Remediation: read-only `VACUUM INTO` from `prisma/integration-test.db` onto each test `DB_MARK`, `chmod 600` on targets. Integration database file not written by tests.

Scripts: `commercial-2026-12-18/refresh-commercial-dbs.sh`, `db-refresh.log`.

---

## 4. Payment providers

### Integration `.env` (sanitized — no secret values)

Evidence: `payment-keys-sanitized.txt`

| Key | Status |
|-----|--------|
| `PAYSTACK_SECRET_KEY` | **EMPTY** |
| `PAYSTACK_PUBLIC_KEY` | **EMPTY** |
| `STRIPE_SECRET_KEY` | **EMPTY** |
| `STRIPE_WEBHOOK_SECRET` | **EMPTY** |

### Internal sandbox rail — **VERIFIED**

| Check | Result |
|-------|--------|
| Ticket sandbox checkout + settle (no provider hosts) | **6/6 pass** (`run2-rerun-ticket-sandbox-checkout.test.log`) |
| Sandbox DB URL guardrails | **3/3 pass** |
| Webhook HMAC lifecycle (test-only secret, no `api.paystack.co`) | **7/7 pass** with `PAYSTACK_SECRET_KEY=celeventic-test-paystack-hmac-only` at test invocation |

### Paystack / Stripe hosted sandbox — **BLOCKED**

No real sandbox or live provider credentials on integration. Provider-network acceptance cannot be claimed without authorized keys.

---

## 5. Individual ticket issuance — **VERIFIED**

- Distinct credentials per seat (`ticket-individual-admit`, sandbox checkout).
- Transfer mint / admit chain (`ticket-transfer`, `ticket-transfer-admit`, `ticket-transfer-used`).
- Refunded, revoked, wrong-event, unauthorized operator, second-gate negatives (admission suite).

---

## 6. Guest-facing ticket experience — **PARTIAL**

Retrieval pages, export formats, and wallet presentation not browser-re-recorded this window. Export/studio units covered under A02.

---

## 7. Online QR admission — **VERIFIED** (service + HTTP negatives)

| Control | Evidence |
|---------|----------|
| Valid admit / wrong event / revoked / refunded / duplicate / second gate / unauthorized | **6/6** admission `ticket-*.test.ts` after schema refresh |
| HTTP GET `/api/admission/admit` | **405** |
| HTTP POST without operator auth | **401** (`http-smoke.txt`) |
| Ticket sandbox POST `{}` | **400** incomplete checkout (safe negative) |
| Physical camera scan | **BLOCKED** |

---

## 8. Offline admission — **VERIFIED** (unit scope)

| Suite | Result |
|-------|--------|
| `offline-partial-admission.test.ts` | **12 pass** |
| `offline-package-bounds.test.ts` | **2 pass** |

Multi-device field rehearsal: **PARTIAL** (unit-only this window).

---

## 9. Event wallet & CelePay — **VERIFIED** (ledger logic)

| Suite | Result |
|-------|--------|
| `celepay-wallet.test.ts` | **4 pass** |
| `payment-admission-gate.test.ts` | **2 pass** |
| `ticket-reconciliation.test.ts` | **1 pass** |
| Settlement / refund ledger reversals | payment ticket tests pass |

Live payout rails: **BLOCKED** (no live credentials; policy restriction).

---

## 10. PostgreSQL financial concurrency — **BLOCKED**

No authorized isolated PostgreSQL concurrency rehearsal this window. App integration path remains SQLite-first; production PG migration out of scope.

---

## 11. Vendor & template marketplaces — **PARTIAL**

Routes and services inventoried. HTTP `GET /api/marketplace` → **404** on integration (no public list without deployment context). End-to-end sandbox booking → settlement not re-verified in browser. Creator withdrawals: **BLOCKED** for live verification (same payment key gap).

---

## 12. Security and abuse — **PARTIAL**

| Area | Classification |
|------|----------------|
| Sandbox refuses production / integration DB URLs | **VERIFIED** |
| Webhook signature tamper / amount mismatch | **VERIFIED** (test secret) |
| Admit unauthorized POST | **VERIFIED** (401) |
| Full IDOR / tenant matrix, rate limits at runtime | **PARTIAL** |

---

## 13. Performance — **PARTIAL**

No stadium-scale load test this assignment. Pagination and bounds tests pass where present (`offline-package-bounds`, ticket list bounds elsewhere).

---

## 14. Progressive release readiness (A03 scope)

| Service | Functional | Security | Financial | Operational |
|---------|------------|----------|-----------|-------------|
| Commercial ticketing | **PARTIAL** | **PARTIAL** | **VERIFIED** (internal sandbox) | **PARTIAL** |
| Smart QR admission | **VERIFIED** | **PARTIAL** | **PARTIAL** | **PARTIAL** |
| Offline admission | **VERIFIED** | **PARTIAL** | **PARTIAL** | **PARTIAL** |
| Event wallet / CelePay logic | **VERIFIED** | **PARTIAL** | **PARTIAL** | **PARTIAL** |
| Vendor marketplace | **PARTIAL** | **PARTIAL** | **BLOCKED** | **PARTIAL** |
| Template marketplace | **PARTIAL** | **PARTIAL** | **BLOCKED** | **PARTIAL** |

---

## 15. Automated test summary (this window)

| Metric | Value |
|--------|-------|
| Test files executed | **25** |
| Test files failing | **0** |
| Test cases passing | **60** |
| Test cases failing | **0** |

Evidence: `unit-commercial-run2-summary.txt`, `unit-commercial-final-tally.txt`, `run2-*.log`, `run2-rerun-ticket-sandbox-checkout.test.log`, `run2-rerun-ticket-webhook-lifecycle.test.log`.

**Notes:**

- Initial batch: sandbox-checkout killed (**OOM**, exit 137) during long serialized run; isolated rerun **pass**.
- Webhook suite requires test-only HMAC secret (not integration `.env`); empty Paystack key is expected and does not block internal verification.

Runner: `run-commercial-unit-tests.sh` (serialized, `CELEVENTIC_PAYMENT_ENV=sandbox`).

---

## 16. HTTP smoke (loopback `:3000`, no live money)

Evidence: `http-smoke.txt`

- Studio / CelePay dashboards: **307** (auth redirect).
- `/api/tickets`, `/api/wallet`: **401** without session.
- Admit negatives: **405** GET, **401** empty/garbage POST.
- Ticket sandbox POST `{}`: **400** with validation message.

---

## 17. Cross-assignment deliverables

| Assignment | Package |
|------------|---------|
| 01 Infrastructure | `INFRASTRUCTURE-ACCEPTANCE-2026-12-18.zip` |
| 02 Invitation / Studio | `INVITATION-STUDIO-ACCEPTANCE-2026-12-18.zip` |
| 03 Commercial (this) | `COMMERCIAL-ACCEPTANCE-2026-12-18.zip` |

---

## 18. Remaining blockers

1. **Payment sandbox credentials** in integration `.env` for hosted Paystack/Stripe acceptance.  
2. **PostgreSQL** financial concurrency environment.  
3. **Physical admission** scanner validation.  
4. **Browser commercial E2E** on isolated accounts (serialize with controlled builds).  
5. **Marketplace** full journey and creator payout policy.  
6. **GitHub SSH** — local branch ahead 8 commits (see A01 sync procedure).

---

## 19. Exact identities

```
local_head=a26fe744ad8ae10421951cfb78e3fe5c9e74b367
integration_build_id=audhE2iniLkyrJUs4KNfp
commercial_unit_tests=25_files_60_cases_0_fail
provider_env_keys=EMPTY_BLOCKED
```

---

*No production deploy. No live money movement. No customer record destruction.*