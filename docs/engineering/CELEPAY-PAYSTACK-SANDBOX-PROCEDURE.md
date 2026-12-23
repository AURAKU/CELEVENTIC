# CelePay / Paystack sandbox configuration procedure

Status: procedure only. Live financial flags stay disabled. Production must never use the isolated sandbox database.

## Required environment variable names

- `CELEVENTIC_PAYMENT_ENV=sandbox`
- `CELEVENTIC_ALLOW_LIVE_PAYMENTS` unset or not `true`
- `PAYSTACK_SECRET_KEY` — Paystack **test** secret (`sk_test_…`)
- `PAYSTACK_PUBLIC_KEY` — Paystack **test** public key
- `NEXT_PUBLIC_PAYSTACK_PUBLIC_KEY` — same test public key if the checkout UI needs it
- `PAYSTACK_WEBHOOK_SECRET` if a dedicated webhook secret is issued; otherwise HMAC uses `PAYSTACK_SECRET_KEY`
- `NEXTAUTH_URL=https://www.celeventic.com` on public hosts
- `CELEWALLET_DATABASE_URL` — isolated sandbox ledger only, never production customer data

## Secure credential placement

Place secrets in the integration host `.env` with mode `0600`. Do not commit them. Do not put production keys on integration. Do not expose secrets to GitHub Actions.

## Callback and webhook URLs

- Browser callback: `https://www.celeventic.com/tickets/checkout/{reference}` or the integration preview callback used for sandbox only
- Webhook: `POST /api/payments/webhook`

Paystack dashboard must use HTTPS. Localhost callbacks are lab-only.

## Signature verification

The webhook route verifies `x-paystack-signature` as HMAC SHA-512 of the raw body. Invalid signatures return 401 and must not mint tickets or post wallet journals.

## Provider transaction verification

After `charge.success`, the server must call Paystack `transaction/verify` and match amount, currency, and reference before settlement.

## Duplicate webhook handling

Replaying the same successful event must remain idempotent: one payment success, one ticket issue or one journal, no second credit.

## Refund testing

Use Paystack test refunds only. Confirm local payment, ticket, and ledger state. Do not treat a provider refund as complete until local reversal reconciles.

## Reconciliation

Reconcile each provider reference to one local payment and, when wallet settlement is in scope, one balanced journal. Aggregate debit/credit totals alone are not sufficient.

## Explicit prohibitions

- Do not enable `liveWallet`, `liveInternalTransfers`, `liveExternalRails`, or `liveMerchantCollections`
- Do not point production `DATABASE_URL` or production wallet config at `127.0.0.1:55432`
- Do not process live cards
