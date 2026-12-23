# Ticket waitlist and versioned fee rules

This is a schema proposal for owner review. It does not add a Prisma model, a migration, or a payout. No fee amount is chosen here.

## What already exists

These stay separate:

| Concept | Where it lives now |
|---|---|
| Event issuance allowance | `EventPackage.ticketLimit` |
| Offer price and inventory | `Ticket.price`, `Ticket.soldCount`, `Ticket.maxQuantity`, `Ticket.inventoryState` |
| Customer payment | `TicketOrder` plus `Payment` |
| Template purchase | `TemplatePurchase` |
| Promoter code on a sale | `TicketOrder.promoCode`, matched to `TicketPromo` for a discount cap. The command center counts that code as a channel and does not attach a commission rate. |
| Collected commission | Ledger rows already written at settlement (`TICKET_COMMISSION_DEBIT` and `TICKET_COMMISSION_REVERSAL`). `Payment` has no commission column. |

There is no waitlist table. There is no versioned fee-rule table. `fees`, merchant balance, and pending settlement stay null until a reviewed rule says otherwise.

## Proposed waitlist

A new `ticket_waitlist_entries` table, not a reuse of `TicketOrder`.

- `id`, `eventId`, `ticketId`, `buyerName`, `buyerEmail`, `quantity`, `status`, `createdAt`, `updatedAt`
- `status` is `WAITING`, `OFFERED`, `CONVERTED`, `CANCELLED`, or `EXPIRED`
- `convertedOrderId` is null until a later checkout creates a real `TicketOrder`
- Joining the list does not increment `Ticket.soldCount` and does not create a `Payment`
- An offer does not reserve inventory. Reservation stays on the existing checkout hold
- List reads are paginated. The command center shows a count, not the full list

## Proposed fee rules

A new `ticket_fee_rules` table. A rule is immutable once an order has cited it.

- `id`, `eventId` nullable for an organizer-wide rule, `version`, `effectiveFrom`, `effectiveUntil`
- `basis` names the kind of rule (`PERCENT_OF_COLLECTED` or `FIXED_MINOR`) without storing a product price
- `rateBps` or `fixedMinor` is null until an owner sets it. The application must not treat a missing rule as zero
- `payoutsEnabled` defaults to false and is not turned on by this proposal
- `TicketOrder` would gain a nullable `feeRuleId` pointing at the rule version in force at checkout. Existing orders stay null
- Settlement copies that version onto the ledger entry. Later edits create a new version. They do not rewrite the collected row

## Comparison

| Need | Current schema | Proposed change |
|---|---|---|
| Waitlist | No table. A pending `TicketOrder` is a reservation, not a waitlist | Add `ticket_waitlist_entries`. Do not overload `TicketOrder.status` |
| Promoter attribution | `TicketOrder.promoCode` and `TicketPromo` | Keep. Do not infer a person or a commission from the code |
| Fee version | No rule row. Ledger commission is written only when a setting is already present | Add `ticket_fee_rules` and nullable `TicketOrder.feeRuleId` |
| Payout | Not enabled | Leave disabled |

## Not in this proposal

No migration file, no `prisma db push`, and no change to sandbox checkout, admission, or the premium catalog. Commission payouts stay off until the financial and provider requirements are approved separately.
