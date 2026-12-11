# Marketplace schema proposal

Status: not approved and not migrated. Do not copy these models into `schema.prisma` until the owner accepts them.

Existing books stay separate:

- `Commerce*` — goods already implemented, including minimum quantity and sandbox settlement.
- `VendorBooking` — event-service bookings already implemented. Their payment path stays on the payment service.
- `PurchaseOrder` — supplier inventory purchase (`production_purchase_orders`). It is not a shop checkout. Customer card manufacturing is `ProductionOrder`, and that table stays as it is.

A person may sell goods, offer a service, or take a freelance project. Celeventic may also own an official storefront. Those are roles on one account, not three products with mixed ledgers.

| Owner request | Where it lives | Ledger |
| --- | --- | --- |
| Physical products | `CommerceOffer` kind `RETAIL` on an existing `CommerceProductVariant` | Current commerce order. MOQ stays on that book. |
| Digital products | kind `DIGITAL`, granted once as `CommerceEntitlement` | Same commerce order. Refund revokes the entitlement. |
| Wholesale | kind `WHOLESALE` plus `CommercePriceTier` copied onto the order | Same commerce order. Below-minimum quantity stays rejected. |
| Group buying | `CommerceGroupBuy` and `CommerceGroupPledge` | Stock moves only when the group fills. Expiry releases every pledge. |
| Services | `ServiceOffer` and `ServiceAvailability` | Not a `VendorBooking` and not a stock row. |
| Freelance work | `FreelanceProject`, `ProjectQuote`, `ProjectMilestone` | Milestone funded once and released once. Not a product variant. |
| Official storefronts | `MerchantProfile.officialStore` and offer kind `OFFICIAL` | One official profile is reserved for Celeventic. |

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

Additive tables only. No change to `CommerceUnpaidOrder`, `VendorBooking`, `PurchaseOrder`, or `ProductionOrder`. A later migration runs on a backup, with sandbox settlement still refused in production.

## Acceptance tests to write before migrate

Below-minimum retail quantity still rejected. A wholesale tier is copied onto the order. Two pledges cannot consume the same unit. An expired group restores every pledge. A digital entitlement is granted once. A seller cannot fulfil another seller’s offer. A review before completion is rejected. A dispute freezes one commission entry. No test calls a live payment provider.

## Proposed Prisma models — not applied

These models are the review package. No migration has been applied. `MarketplaceDispute` already exists in `schema.prisma` for a vendor booking (`bookingId`, `openedById`, table `marketplace_disputes`). The block below reuses that model name and that table name, so it cannot be copied in as written. The other names in this block are not models in `schema.prisma`. Every new table would be additive. `onDelete: Restrict` keeps a paid order from disappearing with a product. Soft deletion uses `deletedAt`. Money columns are integer minor units. A saved order copies price and quantity. It does not point at a live tier for the amount that was agreed.

```prisma
model MerchantProfile {
  id            String    @id @default(cuid())
  userId        String
  displayName   String
  slug          String    @unique
  officialStore Boolean   @default(false)
  status        String    @default("PENDING")
  deletedAt     DateTime?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt
  user          User      @relation(fields: [userId], references: [id], onDelete: Restrict)
  offers        CommerceOffer[]
  services      ServiceOffer[]
  @@index([userId])
  @@map("merchant_profiles")
}

model CommerceOffer {
  id          String   @id @default(cuid())
  merchantId  String
  variantId   String?
  kind        String
  title       String
  currency    String   @default("GHS")
  status      String   @default("DRAFT")
  deletedAt   DateTime?
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  merchant    MerchantProfile @relation(fields: [merchantId], references: [id], onDelete: Restrict)
  variant     CommerceProductVariant? @relation(fields: [variantId], references: [id], onDelete: Restrict)
  tiers       CommercePriceTier[]
  groups      CommerceGroupBuy[]
  entitlements CommerceEntitlement[]
  @@index([merchantId, status])
  @@index([variantId])
  @@map("commerce_offers")
}

model CommercePriceTier {
  id            String   @id @default(cuid())
  offerId       String
  minQuantity   Int
  unitPriceMinor Int
  offer         CommerceOffer @relation(fields: [offerId], references: [id], onDelete: Cascade)
  @@unique([offerId, minQuantity])
  @@map("commerce_price_tiers")
}

model CommerceGroupBuy {
  id              String   @id @default(cuid())
  offerId         String
  targetQuantity  Int
  priceMinor      Int
  deadline        DateTime
  status          String   @default("OPEN")
  offer           CommerceOffer @relation(fields: [offerId], references: [id], onDelete: Restrict)
  pledges         CommerceGroupPledge[]
  @@index([offerId, status])
  @@map("commerce_group_buys")
}

model CommerceGroupPledge {
  id         String   @id @default(cuid())
  groupId    String
  buyerId    String
  quantity   Int
  status     String   @default("PLEDGED")
  group      CommerceGroupBuy @relation(fields: [groupId], references: [id], onDelete: Restrict)
  buyer      User @relation(fields: [buyerId], references: [id], onDelete: Restrict)
  @@unique([groupId, buyerId])
  @@map("commerce_group_pledges")
}

model CommerceEntitlement {
  id          String    @id @default(cuid())
  offerId     String
  buyerId     String
  orderRef    String    @unique
  grantedAt   DateTime  @default(now())
  revokedAt   DateTime?
  offer       CommerceOffer @relation(fields: [offerId], references: [id], onDelete: Restrict)
  buyer       User @relation(fields: [buyerId], references: [id], onDelete: Restrict)
  @@index([buyerId])
  @@map("commerce_entitlements")
}

model ServiceOffer {
  id          String   @id @default(cuid())
  merchantId  String
  title       String
  kind        String
  status      String   @default("DRAFT")
  deletedAt   DateTime?
  merchant    MerchantProfile @relation(fields: [merchantId], references: [id], onDelete: Restrict)
  hours       ServiceAvailability[]
  @@index([merchantId, kind])
  @@map("service_offers")
}

model ServiceAvailability {
  id        String @id @default(cuid())
  offerId   String
  weekday   Int
  startMin  Int
  endMin    Int
  offer     ServiceOffer @relation(fields: [offerId], references: [id], onDelete: Cascade)
  @@index([offerId, weekday])
  @@map("service_availability")
}

model FreelanceProject {
  id        String   @id @default(cuid())
  buyerId   String
  status    String   @default("DRAFT")
  brief     String
  buyer     User @relation(fields: [buyerId], references: [id], onDelete: Restrict)
  quotes    ProjectQuote[]
  milestones ProjectMilestone[]
  @@index([buyerId, status])
  @@map("freelance_projects")
}

model ProjectQuote {
  id         String   @id @default(cuid())
  projectId  String
  sellerId   String
  amountMinor Int
  status     String   @default("SENT")
  project    FreelanceProject @relation(fields: [projectId], references: [id], onDelete: Restrict)
  seller     User @relation(fields: [sellerId], references: [id], onDelete: Restrict)
  @@index([projectId, status])
  @@map("project_quotes")
}

model ProjectMilestone {
  id          String   @id @default(cuid())
  projectId   String
  title       String
  amountMinor Int
  status      String   @default("PENDING")
  project     FreelanceProject @relation(fields: [projectId], references: [id], onDelete: Restrict)
  @@index([projectId, status])
  @@map("project_milestones")
}

model ProcurementRequest {
  id        String   @id @default(cuid())
  buyerId   String
  body      String
  status    String   @default("OPEN")
  buyer     User @relation(fields: [buyerId], references: [id], onDelete: Restrict)
  @@index([buyerId, status])
  @@map("procurement_requests")
}

model Shipment {
  id           String   @id @default(cuid())
  orderRef     String
  merchantId   String
  status       String   @default("PENDING")
  carrierRef   String?
  liveCarrier  Boolean  @default(false)
  @@index([orderRef])
  @@map("shipments")
}

model CommissionEntry {
  id            String   @id @default(cuid())
  sourceType    String
  sourceId      String
  merchantId    String
  grossMinor    Int
  platformMinor Int
  sellerMinor   Int
  status        String   @default("ACCRUED")
  @@unique([sourceType, sourceId])
  @@index([merchantId, status])
  @@map("commission_entries")
}

model SellerSettlement {
  id          String   @id @default(cuid())
  merchantId  String
  periodStart DateTime
  periodEnd   DateTime
  amountMinor Int
  status      String   @default("PAYABLE")
  @@index([merchantId, status])
  @@map("seller_settlements")
}

model MarketplaceDispute {
  id         String   @id @default(cuid())
  openerId   String
  sourceType String
  sourceId   String
  status     String   @default("OPEN")
  opener     User @relation(fields: [openerId], references: [id], onDelete: Restrict)
  @@index([sourceType, sourceId])
  @@map("marketplace_disputes")
}

model MarketplaceReview {
  id         String   @id @default(cuid())
  authorId   String
  sourceType String
  sourceId   String
  rating     Int
  body       String
  author     User @relation(fields: [authorId], references: [id], onDelete: Restrict)
  @@unique([authorId, sourceType, sourceId])
  @@map("marketplace_reviews")
}

model MarketplaceFavorite {
  id         String   @id @default(cuid())
  userId     String
  targetType String
  targetId   String
  user       User @relation(fields: [userId], references: [id], onDelete: Cascade)
  @@unique([userId, targetType, targetId])
  @@map("marketplace_favorites")
}
```

Tenant ownership is `merchantId` or `buyerId` / `userId`. A seller query always filters on the signed-in user's merchant profile. Commission rows are not a wallet. `liveCarrier` stays false in sandbox. Rollback of a future migration is dropping only these new tables. Existing `Commerce*`, `VendorBooking`, `PurchaseOrder`, and `ProductionOrder` rows are not rewritten. The proposed `MarketplaceDispute` block is not that rollback: its table name is already taken.
