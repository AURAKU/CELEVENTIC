# Partial ticket refund design

This is a design only. It does not add a migration, a live provider call, or a new refund path.

## Current boundary

`ac42e699` records a collected payment for review when a reservation can no longer be fulfilled. A successful Paystack webhook creates one review even if the webhook is delivered again. Order status stays distinct from fulfillment: `PAID` is collection, `USED` is admission, `REFUNDED` is a later money movement. Complimentary orders never call a payment provider.

## Ticket-level outcome

A partial refund selects specific admission units on one paid order.

- Each selected unit moves to a refund-required admission state. A unit that already has a `VALID` scan cannot be refunded.
- Unselected units keep their credentials and remain admissible.
- Inventory returns only for the refunded units, and only when the offer is still a counted sale. A complimentary unit does not restore a sold count.
- The order stays `PAID` until every paid unit is refunded. It becomes `REFUNDED` only then.
- Discounts stay on the order. The refundable amount is the unit price after the order discount, not a second price stored on the ticket.
- Commission already recorded against the collected payment is reversed for the refunded amount in the same ledger entry group. The original collection entry is not deleted.
- A failed provider refund leaves the review recoverable and does not revoke the remaining credentials.
- Repeating an authorized refund for the same units returns the existing reversal. It does not call the provider again.

## What stays unchanged until this design is approved

No new table, column, or live refund. Administrators continue to see refund-required cases from the collected-payment review. Provider calls stay mocked in isolated acceptance.
