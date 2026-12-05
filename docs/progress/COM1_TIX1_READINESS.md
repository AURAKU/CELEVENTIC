# COM-1 / TIX-1 implementation readiness

**Source audit:** `docs/architecture/CELEVENTIC_2_COM0_TIX0_EXPANSION_ASSESSMENT.md` (`9374134f`)  
**Status:** Ready after owner approval — coding not started.

## COM-1 (smallest safe increment)

Merchant/storefront shell linked to existing Vendor + CeleBusiness identity.

- Reuse: Vendor profiles, verification, media uploads, CeleID, CeleMe inbox hooks  
- Do **not**: overload `production_skus`, rename routes to CeleMarket, invent escrow marketing  
- Deliverable: create/edit storefront metadata + public storefront page stub wired to real merchant record  

## TIX-1 (smallest safe increment)

Typed ticket inventory offers on the **existing** ticket ledger.

- Reuse: Ticket / TicketOrder / ticket-ledger / capacity concurrency tests / QR admission  
- Do **not**: replace guest SeatingPlan with stadium engine yet; no wallet-pass claims  
- Deliverable: explicit offer type + state transitions (GA / VIP / early-bird flags) without breaking sold tickets  

## Shared foundations (mandatory)

CeleID · CeleWallet/ticket books · CelePay orchestration (gated) · CeleMe · media · Studio · audit — no shadow balances.
