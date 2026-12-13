# Ticket credential ownership proposal

Do not apply this migration until it is reviewed. Existing customer QR tokens stay unchanged.

## Why the current records are not enough

Each paid admission is a `qr_codes` row. The order link, the CV serial, and the issuance history live in `event_activity_logs` (`ticket.credential` and `ticket.issued`). That log has no unique constraint on the credential, and `qr_codes.ticketId` points at the ticket class, not the order. A shared class token on `tickets.qrToken` is a sales identifier. It is not an admission secret and must not be rewritten for existing buyers.

Refund and revocation today follow the whole order. One admitted credential cannot be refunded apart from its siblings.

## Proposed table, not yet migrated

`ticket_admissions`

- `id` unique internal identity
- `orderId` required foreign key to `ticket_orders`
- `eventId` and `ticketId` (the class)
- `qrCodeId` unique foreign key to the existing admission QR
- `serial` unique human-readable CV serial, not accepted at the gate
- `admissionState` ISSUED, ADMITTED, or REVOKED
- `refundState` NONE, REQUIRED, or REFUNDED
- `issuedAt`

Backfill only rows that already have a `ticket.credential` log. Do not create new QR tokens for historical orders that still use a class token. Those orders keep their current QR. New sales write both the QR and this row in the same transaction as inventory and payment settlement.

Rollback drops `ticket_admissions` only. `qr_codes` and customer tokens stay.
