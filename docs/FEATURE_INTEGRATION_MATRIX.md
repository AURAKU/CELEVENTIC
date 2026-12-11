# Feature integration matrix

A shared user id does not share private data. Each cell is what the code does today, at HEAD `f16ad02c`.

| From | To | Connection | Status |
|---|---|---|---|
| Shop product | CeleMe | "Contact seller" links to `/dashboard/messages` | Navigation only |
| Commerce merchant | Vendor profile | Optional `CommerceMerchant.vendorId`, unique | Linked identities, separate orders |
| Vendor booking | Payment | `Payment.purpose` includes `VENDOR_BOOKING` | Provider call only when configured |
| Shop settlement | Payment | No `Payment` row | Sandbox ledger only |
| CeleRewards | Vendor booking completion | Credit runs only if an earning rule is approved | Rule is provisional, so no credit |
| CelePalm | CeleYou | Scan route is inside the CeleYou identity story | Matching not implemented |
| CelePalm | CelePay | None | Must stay none |
| Invitation preview | Catalogue identity | Paged preview reads `CATALOG_DEMO_IDENTITIES` | Sample names, not a published guest URL |
| Ticket order | CelePay | Organizer refund does not call Paystack | Status change only |
| CelePocket | Calendar providers | External calendars disconnected | No Google or Microsoft OAuth in the product path |
| CeleFind | Phone find networks | Passive card records | Not a live tracker |

Cross-account isolation that has isolated-database evidence: sandbox merchant list and fulfill (`956c77ad`), shop MOQ (`f16ad02c`), ticket buyer cancel (`e295681f`), venue hold release (`3e01fbe8`). Other products are not claimed isolated by this session.
