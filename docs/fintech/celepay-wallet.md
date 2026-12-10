# CelePay wallet

**Date:** 10 December 2026  
**Branch:** `integration/post-hetzner-migration`  
**Release target:** development release candidate by 31 December 2026  
**Status:** one financial product. Live money stays gated.

CelePay is the financial technology product. CeleWallet is its wallet and account feature: the existing double-entry ledger, payment PIN, reconciliation, and sandbox transfer flow. It is not a second public ecosystem service, and this change does not add a second balance, payment engine, or ledger.

Internal namespaces stay put. Database tables, API paths under `/api/v2/celewallet`, the isolated PostgreSQL schema, and feature-flag keys are unchanged. The legacy dashboard `/dashboard/celewallet` redirects to `/dashboard/celepay`, which renders the existing wallet and transaction client.

## What already exists

### CelePay wallet ledger (internal namespace `celewallet`)

Authoritative money movement for this product is the isolated PostgreSQL 16 ledger in `prisma/celewallet-pg`, not the main application database.

- Tables: `cw_ledger_accounts`, `cw_journal_entries`, `cw_journal_lines`, `cw_financial_transactions`, `cw_payment_pins`, `cw_payment_auth_tokens`, `cw_risk_alerts`, `cw_admin_adjustments`, `cw_outbox_events`, `cw_outbox_consumer_receipts`, `cw_financial_audit_logs`.
- Services: `src/services/celewallet/ledger-engine.service.ts` (double-entry postings, reversals, maker-checker adjustments, reconciliation), `payment-auth.service.ts` (PIN and single-use auth tokens), `transfer.service.ts` (idempotent internal transfers, receipts, outbox), `risk-engine.service.ts`, `recipient-resolver.service.ts`.
- Invariants that stay in force: integer minor units, balanced journals, append-only journal rows, idempotency payload hashes, single reversal, transactional outbox, tenant-scoped account ownership, and fail-closed live-money checks (`LIVE_FINANCIAL_DISABLED` unless regulatory clearance is approved).
- APIs: `/api/v2/celewallet/summary`, `transfer`, `transactions`, `pin`, `recipient`, and `/api/admin/celewallet`. Responses now name the product CelePay and the feature `wallet`. They still return ledger figures only when the isolated database answers. They do not synthesize a balance.
- Dashboard: one client, `src/components/celewallet/celewallet-client.tsx`, mounted at `/dashboard/celepay`. Sandbox top-up, send, receive, history, and PIN stay on that client. External deposit and withdrawal controls stay disabled in the UI.
- Admin: `/admin/celewallet` remains the ledger command centre (reconciliation, risk alerts, maker-checker). The nav label is CelePay wallet. `/admin/payments` remains the existing event and order payment log. It is not a second wallet.

### Event and commerce payments (separate books)

These are not the CelePay wallet and were not merged into it.

- `Payment`, `PaymentLog`, and `PaymentCurrencyLog` in `prisma/schema.prisma` record ticket, invitation, contribution, and related charges. Providers include the existing Paystack and Stripe wallet helpers. Webhook verification and idempotency on those flows were not modified.
- `Wallet` and `WalletTransaction` are event organiser books (revenue, expenses, gifts). Gift withdrawal settlement is an event-campaign policy, not customer stored value.
- Phase 10.2 ADR states EventOS funds must not be commingled with the customer ledger. That separation stands.

### What CelePay did not yet implement

`docs/architecture/PHASE_10_3_CELEPAY_TECHNICAL_SPEC.md` is still a specification. There is no `/api/v2/celepay` router and no live merchant-collection product. QR namespaces in `src/lib/ecosystem/qr-namespaces.ts` are policies: a profile or personal receive code must not authorize a debit. Dynamic pay codes are specified as short-lived and single-use after step-up. This release does not turn those policies into a live rail.

## Gates that stay closed

KYC, KYB, AML, cards, cross-border, savings, investments, insurance, credit, POS, Mobile Money, and bank rails are documented as gated in `src/lib/fintech/celepay-wallet.ts`. None of them is a live capability.

Live-money flags stay default off and still require `ECOSYSTEM_REGULATORY_LIVE_CLEARANCE=APPROVED` before they can return true:

- `ECOSYSTEM_LIVE_WALLET_ENABLED`
- `ECOSYSTEM_LIVE_INTERNAL_TRANSFERS_ENABLED`
- `ECOSYSTEM_LIVE_EXTERNAL_RAILS_ENABLED`
- `ECOSYSTEM_LIVE_MERCHANT_COLLECTIONS_ENABLED`

Sandbox flags also default off: `NEXT_PUBLIC_ECOSYSTEM_SANDBOX_WALLET`, `NEXT_PUBLIC_ECOSYSTEM_SANDBOX_P2P`, `NEXT_PUBLIC_ECOSYSTEM_SANDBOX_PAY_QR`. This change does not edit `.env` and does not enable them.

## Integration points (truthful)

| System | Relationship to CelePay | Money movement |
| --- | --- | --- |
| CeleYou | Recipient resolver can bind a handle, CeleID, verified phone, or receive QR to an immutable user id. Copying those details does not complete a payment. | No |
| CelePalm | Eligible gated biometric inside CeleYou. Camera preview and enrollment flags default off. A scan is not debit authority. | No |
| CelePocket | Intelligence layer. Read-only financial summaries are specified. CelePocket does not post journals. CeleAI is not a separate product; another workstream owns that rename. | No |
| CeleBusiness | A vendor can mark a booking they already own as in progress through `marketplaceBookingService.markInProgress`. Payroll and live collections stay gated. | No |
| CeleRewards | Non-cash points account, program, ledger, and redemption request. Opening balance is zero. Points do not post to this journal, and redemption does not move GHS. | No |
| EventOS | Ticketing and invitations keep their own payment and gift records. | Separate books, unchanged |
| Marketplace | Settlement account types and fee contracts exist on the ledger. No live marketplace settlement rail in this release. | No |

## Public entry

`resolveCelePayDashboardPath("/dashboard/celewallet")` returns `/dashboard/celepay` and keeps query parameters such as `action=receive`. API and admin paths are not rewritten, so existing clients and the ledger command centre keep their URLs.

Brand registry, feature-flag descriptions, landing catalog, shell navigation, and shared i18n catalogs were already being edited by other workstreams. Those files still show CeleWallet as its own registry row until that work lands. The compatibility module is the source for new CelePay wallet copy in English, French, and Chinese.

## Surfaces left untouched

Landing visual refinement owns the landing components, shared header and footer, locale catalogs (`default-translations.ts`, `extra-translations.ts`, `zh-messages.ts`), auth helpers, and `docs/engineering-tracker.md`. CelePocket consolidation owns CeleAI-to-CelePocket branding, including `brand-registry.ts`, `feature-flags.ts`, `shell-catalog.ts`, `app-launcher.ts`, and `packages/contracts/src/navigation.ts`, all of which were already modified. `src/components/landing/service-catalog.ts` was dirty, so the public directory was not reclassified here. No other worktree was edited. No server was started, no migration was run, and nothing was pushed.

## Sandbox internal transfer preview

`runDocumentedSandboxInternalTransferPreview` in `src/lib/fintech/sandbox-internal-transfer-preview.ts` is the only new CelePay write added here.

It documents the sender, recipient, amount, and the existing internal-transfer fee quote. It posts by calling the existing `executeInternalWalletTransfer` on the CeleWallet ledger only when all of the following are true:

- the environment is `SANDBOX`
- `sandboxWallet` is enabled
- `sandboxInternalTransfers` is enabled

If either sandbox flag is off, or the environment is not `SANDBOX`, the function returns a gated refusal and does not call the journal writer. Live-money flags do not enable it. The response does not confirm settlement and does not call a payment provider. Sandbox flag defaults stay off. The pre-existing `/api/v2/celewallet/transfer` route is unchanged.

The HTTP entry is `POST /api/v2/celewallet/transfer/preview`. The signed-in user is the sender. A client cannot choose a live environment on that route.
