# Marketplace schema proposal

Status: not approved and not migrated. Do not copy these models into `schema.prisma` until the owner accepts them.

Existing books stay separate:

- `Commerce*` — goods already implemented, including minimum quantity and sandbox settlement.
- `VendorBooking` — event-service bookings already implemented. Their payment path stays on the payment service.
- `PurchaseOrder` — CeleYou manufacturing. It does not become a shop order.

A person may sell goods, offer a service, or take a freelance project. Celeventic may also own an official storefront. Those are roles on one account, not three products with mixed ledgers.

## Proposed models

Goods extend the current commerce variant. They do not replace it.

- `CommerceOffer` — seller user, kind `RETAIL`, `WHOLESALE`, `DIGITAL`, or `OFFICIAL`. Points at a `CommerceProductVariant` for physical and digital goods.
- `CommercePriceTier` — offer, minimum quantity, unit price. A saved order copies the tier it used.
- `CommerceGroupBuy` — offer, target quantity, deadline, price. Status `OPEN`, `FILLED`, `EXPIRED`, `CANCELLED`.
- `CommerceGroupPledge` — buyer, group, quantity, status `PLEDGED`, `CONFIRMED`, `RELEASED`.
- `CommerceEntitlement` — buyer, digital offer, granted at settlement, revoked on refund.
- `MerchantProfile` — user, display name, official flag. One official profile is reserved for Celeventic.
- `ServiceOffer` — seller, title, kind `PROFESSIONAL` or `SKILLED_TRADE`. Not a `VendorBooking` and not a stock row.
- `ServiceAvailability` — offer, weekday, start, end.
- `FreelanceProject` — buyer, status `DRAFT`, `QUOTED`, `ACCEPTED`, `IN_PROGRESS`, `DELIVERED`, `DISPUTED`, `CLOSED`.
- `ProjectQuote` — project, seller, amount, status `SENT`, `ACCEPTED`, `DECLINED`, `EXPIRED`.
- `ProjectMilestone` — project, title, amount, status `PENDING`, `FUNDED`, `RELEASED`, `REFUNDED`.
- `ProcurementRequest` — buyer, text, status `OPEN`, `QUOTED`, `AWARDED`, `CLOSED`.
- `Shipment` — commerce order, carrier reference, status `PENDING`, `HANDED_OFF`, `DELIVERED`, `FAILED`. Sandbox shipments store no live carrier call.
- `CommissionEntry` — source type `COMMERCE_ORDER`, `SERVICE`, or `PROJECT`, gross, platform share, seller share, status `ACCRUED`, `PAYABLE`, `PAID`, `FROZEN`.
- `SellerSettlement` — seller, period, sum of payable commission entries. Payout stays off until CelePay is licensed.
- `MarketplaceDispute` — source type and id, opener, status `OPEN`, `SELLER_RESPONSE`, `PLATFORM_REVIEW`, `REFUNDED`, `RELEASED`.
- `MarketplaceReview` — author, source type and id, rating, body. Allowed only after the source is completed.
- `MarketplaceFavorite` — user, target type and id.

## Relationships

```mermaid
erDiagram
  MerchantProfile ||--o{ CommerceOffer : sells
  CommerceOffer ||--o{ CommercePriceTier : prices
  CommerceOffer ||--o{ CommerceGroupBuy : may_group
  CommerceGroupBuy ||--o{ CommerceGroupPledge : collects
  CommerceOffer ||--o{ CommerceEntitlement : grants
  MerchantProfile ||--o{ ServiceOffer : offers
  ServiceOffer ||--o{ ServiceAvailability : hours
  FreelanceProject ||--o{ ProjectQuote : quotes
  FreelanceProject ||--o{ ProjectMilestone : milestones
  CommissionEntry }o--|| SellerSettlement : settles
  MarketplaceDispute }o--o| CommissionEntry : freezes
```

## State and money

A group pledge does not decrement stock until the group fills. Filling confirms each pledge once. Expiry releases each pledge once. A milestone is funded once and released once. A dispute freezes that commission entry. It does not create a second charge.

Commission entries are a record of what is owed. They are not a wallet balance and they do not move cedis.

## Authorization

| Action | Buyer | Seller | Other seller | Platform admin |
| --- | --- | --- | --- | --- |
| Create an offer | No | Own profile | No | Official store |
| Pledge a group | Own pledge | No | No | Read |
| Accept a quote | Project owner | Quoted seller | No | Read |
| Release a milestone | Project owner | No | No | Dispute review |
| Fulfil goods | No | Offer owner | No | Official store only |
| Review | After completion | No | No | Remove abuse |

## API shape, after approval

- `POST /api/commerce/offers` creates an offer for the signed-in seller.
- `POST /api/commerce/group-buys/:id/pledges` creates one pledge.
- `POST /api/services/projects/:id/quotes` sends a quote.
- `POST /api/services/milestones/:id/release` releases one funded milestone.
- `POST /api/marketplace/disputes` opens a dispute against a completed source.

Each write requires the signed-in user, checks the row owner, and uses an idempotency key. None of these routes exist yet.

## Migration impact

Additive tables only. No change to `CommerceUnpaidOrder`, `VendorBooking`, or `PurchaseOrder`. A later migration runs on a backup, with sandbox settlement still refused in production.

## Acceptance tests to write before migrate

Below-minimum retail quantity still rejected. A wholesale tier is copied onto the order. Two pledges cannot consume the same unit. An expired group restores every pledge. A digital entitlement is granted once. A seller cannot fulfil another seller’s offer. A review before completion is rejected. A dispute freezes one commission entry. No test calls a live payment provider.
