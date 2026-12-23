# Ecosystem architecture

Integration HEAD `f16ad02c`, 11 December 2026. This describes the code that exists. It is not approval to merge financial books.

## Account

One `User` row. `User.role` is a single enum and is a poor fit for someone who both buys and sells. Shop orders and merchant registration key off the user id. Vendor signup can overwrite `role` to `VENDOR` and hide the organizer navigation. That is a known boundary, not a second login.

## Three commercial books

These stay separate.

| Book | Models | Money |
|---|---|---|
| Marketplace goods | `CommerceMerchant`, `CommerceProduct`, `CommerceUnpaidOrder`, `CommerceSandboxCheckout` | Unpaid row never records payment. Sandbox settlement is refused when `NODE_ENV` is production. `movesGhs` stays false |
| Event services | `Vendor`, `VendorQuote`, `VendorBooking`, `EscrowHold` | A booking pay route can initialize Paystack, Flutterwave, Hubtel, or Stripe when keys exist. That is not the shop ledger |
| CeleYou hardware | `ProductSku`, `PurchaseOrder`, `ProductionOrder` | Manufacturing procurement. Not a merchant wholesale order |

CelePay payment intents in schema are drafts (`DRAFT` or `CANCELLED`). They are not a second wallet journal.

## Identity

CeleYou cards, QR, and NFC are the public identity. CelePalm is a gated camera and consent UI inside that identity. Flags `celepalmCameraPreview` and `celepalmEnrollmentUi` default off and do not persist biometric templates. Palm recognition is not a payment factor.

CelePocket is the only assistant name. The legacy flag key remains `celeaiPreview` and defaults off.

## Invitations and tickets

Catalogue publication is bound to a revision fingerprint. Motion previews are not published. Ticket inventory and venue holds have their own services. Buyer cancel of an unpaid ticket does not call a payment provider.

## What is intentionally absent

Group-buy campaigns, wholesale price tiers, digital download entitlements, freelance contracts, and a Celeventic-owned store flag are not in `prisma/schema.prisma`. Do not fold them into `VendorBooking` or `CommerceUnpaidOrder`.
