# Marketplace architecture — owner approval required

Status: proposal. No new marketplace tables are added by this document.

The sandbox shop already in the schema stays as it is:

- A new unpaid order must meet the variant’s current minimum quantity.
- A saved unpaid order keeps the quantity and price that were agreed.
- Settlement checks that the saved quantity is a positive whole number and that stock can cover it. It does not reapply a later minimum.
- A second settlement does not deduct stock again.
- A paid historical order is not rewritten when the minimum changes.
- A merchant cannot fulfil another merchant’s sale.
- Production refuses sandbox settlement.
- Sandbox settlement does not call a live payment provider and does not move cedis.

Commerce goods, vendor event bookings, and CeleYou manufacturing purchase orders stay separate. This proposal does not merge them.

## What would be built only after approval

| Area | Boundary |
| --- | --- |
| Multi-vendor retail | A merchant owns a listing. A buyer’s order names that merchant. Fulfilment stays on that merchant. |
| Official store | Celeventic-owned listings use the same order rules, with the platform as the merchant of record. |
| Wholesale tiers | A variant may publish a price for a quantity band. The band is stored on the order line when the order is saved. A later price change does not rewrite a saved unpaid order. |
| Group buying | A group price applies only when the declared group size is reached before the deadline. Stock is reserved once. A failed group releases the reservation once. A buyer is not charged twice and is not refunded twice. |
| Digital goods | Delivery is a file or access grant after a settled order. No carrier. |
| Professional services | Event services stay on vendor booking. They are not commerce product rows. |
| Local skilled workers and freelance projects | A separate engagement: brief, quote, acceptance, delivery, dispute. Not a stock-keeping unit. |
| Procurement | A buyer requests a quantity from one or more merchants. It becomes an order only when a quote is accepted. |
| Logistics | A shipment record points at a settled goods order. Sandbox mode must not call a live carrier. |
| Commissions and settlements | A ledger entry names the order, the merchant share, and the platform share. It is not a second wallet. CelePay remains the only payment product. Live payout stays off until a licensed provider, credentials, and regulatory approval exist. |
| Reviews, favourites, messaging | Tied to a completed order or an accepted engagement. A review cannot be filed against an unpaid order. |
| Disputes and customer protection | A dispute freezes the merchant settlement for that order. It does not create a second charge. |

## Explicitly out of scope until a later approval

New Prisma models for carts, group buys, shipments, commissions, reviews, or freelance projects. Live payment capture. Production sandbox settlement.

## Owner decision

Approve this boundary, or name the first slice (wholesale tiers, group buying, or services) before any schema is added.
