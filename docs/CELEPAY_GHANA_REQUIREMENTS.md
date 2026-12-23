# CelePay and CeleWallet — Ghana requirements

This is an engineering assessment for counsel and the owner. It is not a licence and it does not enable live money.

Production flags `liveWallet`, `liveInternalTransfers`, `liveExternalRails`, and `liveMerchantCollections` stay default off.

## Holding customer funds

A product that stores a spendable balance, or pays that balance out, is electronic money. In Ghana that activity sits under the Bank of Ghana and the Payment Systems and Services Act, 2019 (Act 987). Celeventic does not have a dedicated electronic-money-issuer licence recorded in this repository. Until one exists, CeleWallet must not hold customer funds and must not pay withdrawals.

Collection can be done by an already licensed payment service provider. Paystack, Hubtel, and Flutterwave are the providers already named in the payment adapters. Using one of them does not make Celeventic the issuer. The contract has to say who holds the funds, who settles the merchant, and who handles refunds.

## Controls required before any live flag

- Know-your-customer and ongoing monitoring under the Anti-Money Laundering Act, 2020 (Act 1044), using the provider’s checks or a licensed partner. Do not store card numbers.
- Provider secret keys only in the production secret store. Webhooks must check the provider signature before a payment is marked successful. That check already exists for Paystack and Stripe in the payment service. It was not re-executed against a live event in this batch.
- Idempotency keys on checkout so a repeated request does not open a second charge.
- Transaction limits, an admin review queue, and a reconciliation export that matches the provider’s settlement file.
- A double-entry journal for any stored value. The sandbox shop ledger is not that journal.
- Counsel to confirm whether the planned product is “collection only” or “stored value”. Stored value stays off.

## Sandbox

Sandbox settlement of shop orders does not call a provider and does not move cedis. That behaviour stays. The new live-charge guard refuses provider initialization from automated tests, from the integration SQLite database, and from the preview on port 3025. A public production host is not refused by that guard.
