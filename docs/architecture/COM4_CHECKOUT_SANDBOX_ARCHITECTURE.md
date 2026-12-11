# COM-4 — Cart, checkout & orders (sandbox architecture)

**Status:** Architecture + contracts for **sandbox-only** implementation.  
**Gate:** Proceed only after COM-1–3 functional/security/migration/accounting prerequisites pass.  
**Forbidden:** Live payments, uncontrolled merchant wallets, “regulated escrow” claims, Phase 10.3 bypass.

## Goals

Enable multi-seller checkout that reuses CelePay / ledger / payment provider integrations already authorized for **sandbox**, with server-authoritative prices and inventory.

## Domain objects

| Object | Responsibility |
|---|---|
| `CommerceCart` | Per-user (or guest-session) cart; may span merchants |
| `CommerceCartItem` | Variant ref + qty; validates availability on mutate |
| `CommerceCheckoutSession` | Short-lived session; price snapshot; reservation handle; idempotency key |
| `CommerceOrder` | Buyer-facing parent order |
| `CommerceMerchantOrder` | Split child per merchant (fulfillment boundary) |
| `CommerceOrderLine` | Variant, qty, **priceMinor snapshot**, currency, tax/shipping alloc |
| `CommerceInventoryReservation` | Holds stock until pay confirm / expiry |
| `CommercePaymentReference` | Links to existing Payment / Paystack refs — no parallel wallet |

## Lifecycle

```
CART → VALIDATE → RESERVE_INVENTORY → CHECKOUT_SESSION → PAY_SANDBOX
  → CONFIRM → MERCHANT_ORDERS(PAID) → FULFILL… → COMPLETE
                 ↘ EXPIRE/CANCEL → RELEASE_RESERVATION
                 ↘ FAIL_PAY → RELEASE
```

Refunds/chargebacks post through **existing** accounting books (platform commission + merchant obligation) — never invent balances.

## Rules

1. Price on line = server snapshot at checkout; client amounts ignored.  
2. Multi-seller cart → N merchant orders under one buyer checkout.  
3. Inventory: reserve ≤ available; refuse negative; expire holds.  
4. Idempotency keys on checkout create + payment confirm.  
5. Feature flag: `NEXT_PUBLIC_ECOSYSTEM_COM4_SANDBOX` default **off**.  
6. Retail SKUs remain `commerce_*` — never `production_skus`.

## Out of scope (later COM-5+)

Shipping carriers, returns portal, wholesale MOQ enforcement UI, social commerce.

## Implementation entry (when gated open)

- Services under `src/services/commerce/checkout*.ts`  
- Tables `commerce_carts`, `commerce_checkout_sessions`, `commerce_orders`, …  
- Reuse `Payment` + ticket/gift ledger patterns for commission posting  
- No main merge / prod flags without owner acceptance
